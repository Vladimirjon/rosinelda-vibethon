import { put } from "@vercel/blob";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "../db/client";
import {
  categories,
  orderItemOptions,
  orderItems,
  products,
} from "../db/schema";
import { parseUsdToCents } from "../money";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_NAME_LENGTH,
  MAX_PRODUCT_PRICE_CENTS,
  type PhotoUploadFailure,
  PRODUCT_KINDS,
  type ProductField,
  type ProductFieldErrors,
  type ProductFormValues,
  type ProductKind,
  withProductPhoto,
} from "./meta";

type Database = Awaited<ReturnType<typeof getDatabase>>;

const allowedImageTypes = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

const productInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del producto.")
    .max(
      MAX_PRODUCT_NAME_LENGTH,
      `El nombre puede tener hasta ${MAX_PRODUCT_NAME_LENGTH} caracteres.`,
    ),
  categoryId: z
    .string()
    .trim()
    .regex(/^[1-9]\d*$/, "Elige una categoría de la lista.")
    .transform((value) => Number.parseInt(value, 10)),
  kind: z.enum(PRODUCT_KINDS, {
    error: "Elige un tipo de producto de la lista.",
  }),
  price: z
    .string()
    .trim()
    .min(1, "Escribe el precio en dólares.")
    .transform((value, ctx) => {
      const cents = parseUsdToCents(value);
      if (cents === null || cents > MAX_PRODUCT_PRICE_CENTS) {
        ctx.addIssue({
          code: "custom",
          message:
            "Escribe un precio en dólares con hasta dos decimales, por ejemplo 3.25 o 3,25.",
        });
        return z.NEVER;
      }
      return cents;
    }),
  needsKitchen: z.boolean(),
  active: z.boolean(),
  removeImage: z.boolean(),
});

export type ValidatedProductInput = {
  name: string;
  categoryId: number;
  kind: ProductKind;
  priceCents: number;
  needsKitchen: boolean;
  active: boolean;
  removeImage: boolean;
};

export function readFormValues(formData: FormData): ProductFormValues {
  const rawKind = String(formData.get("kind") ?? "SIMPLE");
  const kind = (PRODUCT_KINDS as readonly string[]).includes(rawKind)
    ? (rawKind as ProductKind)
    : "SIMPLE";

  return {
    name: String(formData.get("name") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    kind,
    price: String(formData.get("price") ?? ""),
    needsKitchen: formData.get("needsKitchen") === "on",
    active: formData.get("active") === "on",
    removeImage: formData.get("removeImage") === "on",
  };
}

export function validateProductFields(raw: {
  name: string;
  categoryId: string;
  kind: string;
  price: string;
  needsKitchen: boolean;
  active: boolean;
  removeImage: boolean;
}):
  | { ok: true; data: ValidatedProductInput }
  | { ok: false; fieldErrors: ProductFieldErrors } {
  const parsed = productInputSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: ProductFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !(key in fieldErrors)) {
        fieldErrors[key as ProductField] = issue.message;
      }
    }
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    data: {
      name: parsed.data.name,
      categoryId: parsed.data.categoryId,
      kind: parsed.data.kind,
      priceCents: parsed.data.price,
      needsKitchen: parsed.data.needsKitchen,
      active: parsed.data.active,
      removeImage: parsed.data.removeImage,
    },
  };
}

function matchesImageSignature(type: string, bytes: Uint8Array) {
  if (type === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (type === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (type === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export type PreparedImage = {
  file: File;
  bytes: Uint8Array;
  extension: string;
};

export async function validateOptionalImage(
  entry: FormDataEntryValue | null,
): Promise<
  { ok: true; image: PreparedImage | null } | { ok: false; error: string }
> {
  if (!(entry instanceof File) || entry.size === 0) {
    return { ok: true, image: null };
  }

  const extension = allowedImageTypes.get(entry.type);
  if (!extension) {
    return {
      ok: false,
      error: "Usa una foto en formato JPG, PNG o WebP.",
    };
  }

  if (entry.size > MAX_PRODUCT_IMAGE_BYTES) {
    return {
      ok: false,
      error: "La foto supera el máximo de 3 MB. Elige un archivo más liviano.",
    };
  }

  const bytes = new Uint8Array(await entry.arrayBuffer());
  if (!matchesImageSignature(entry.type, bytes)) {
    return {
      ok: false,
      error: "El archivo no coincide con una foto JPG, PNG o WebP.",
    };
  }

  return { ok: true, image: { file: entry, bytes, extension } };
}

function slugifyProductName(name: string) {
  const clean = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return clean || "producto";
}

export function isImageUploadConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export async function uploadProductImage(
  name: string,
  image: PreparedImage,
): Promise<
  { ok: true; url: string } | { ok: false; reason: PhotoUploadFailure }
> {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) return { ok: false, reason: "missing-token" };

  try {
    const blob = await put(
      `productos/${slugifyProductName(name)}.${image.extension}`,
      Buffer.from(image.bytes),
      {
        access: "public",
        addRandomSuffix: true,
        contentType: image.file.type,
        token,
      },
    );
    return { ok: true, url: blob.url };
  } catch {
    // El mensaje del SDK no se expone para evitar filtrar detalles del acceso.
    return { ok: false, reason: "upload-failed" };
  }
}

export async function listCategories(db?: Database) {
  const database = db ?? (await getDatabase());
  return database
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .orderBy(asc(categories.name));
}

export async function listCatalogForAdmin(db?: Database) {
  const database = db ?? (await getDatabase());
  const rows = await database
    .select({
      id: products.id,
      categoryId: products.categoryId,
      categoryName: categories.name,
      name: products.name,
      kind: products.kind,
      priceCents: products.priceCents,
      imageUrl: products.imageUrl,
      active: products.active,
      needsKitchen: products.needsKitchen,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .orderBy(asc(categories.name), asc(products.name), asc(products.id));
  return rows.map(withProductPhoto);
}

export async function listActiveCatalogProducts(db?: Database) {
  const database = db ?? (await getDatabase());
  const rows = await database
    .select({
      id: products.id,
      categoryId: products.categoryId,
      categoryName: categories.name,
      name: products.name,
      kind: products.kind,
      priceCents: products.priceCents,
      imageUrl: products.imageUrl,
      needsKitchen: products.needsKitchen,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.active, true))
    .orderBy(asc(categories.name), asc(products.name), asc(products.id));
  return rows.map(withProductPhoto);
}

export async function isProductUsedInSales(db: Database, productId: number) {
  const [inItems, inOptions] = await Promise.all([
    db
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.productId, productId))
      .limit(1),
    db
      .select({ id: orderItemOptions.orderItemId })
      .from(orderItemOptions)
      .where(eq(orderItemOptions.productId, productId))
      .limit(1),
  ]);

  return inItems.length > 0 || inOptions.length > 0;
}

export async function getProductForEdit(productId: number, db?: Database) {
  const database = db ?? (await getDatabase());
  const [product] = await database
    .select({
      id: products.id,
      categoryId: products.categoryId,
      name: products.name,
      kind: products.kind,
      priceCents: products.priceCents,
      imageUrl: products.imageUrl,
      active: products.active,
      needsKitchen: products.needsKitchen,
    })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) return null;

  const usedInSales = await isProductUsedInSales(database, productId);
  return { product, usedInSales };
}

export async function categoryExists(db: Database, categoryId: number) {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);
  return Boolean(row);
}

export async function createProductRecord(
  input: {
    categoryId: number;
    name: string;
    kind: ProductKind;
    priceCents: number;
    imageUrl: string;
    active: boolean;
    needsKitchen: boolean;
  },
  db?: Database,
) {
  const database = db ?? (await getDatabase());
  const [created] = await database
    .insert(products)
    .values(input)
    .returning({ id: products.id });
  return created;
}

export async function updateProductRecord(
  productId: number,
  input: {
    categoryId: number;
    name: string;
    kind: ProductKind;
    priceCents: number;
    imageUrl: string;
    active: boolean;
    needsKitchen: boolean;
  },
  db?: Database,
) {
  const database = db ?? (await getDatabase());
  const [updated] = await database
    .update(products)
    .set(input)
    .where(eq(products.id, productId))
    .returning({ id: products.id });
  return updated ?? null;
}

export async function setProductActiveRecord(
  productId: number,
  active: boolean,
  db?: Database,
) {
  const database = db ?? (await getDatabase());
  const [updated] = await database
    .update(products)
    .set({ active })
    .where(eq(products.id, productId))
    .returning({ id: products.id, active: products.active });
  return updated ?? null;
}
