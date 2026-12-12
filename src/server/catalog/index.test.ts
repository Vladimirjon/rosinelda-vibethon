import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import {
  createProductAction,
  toggleProductActiveAction,
  updateProductAction,
} from "../../app/admin/catalogo/actions";
import { signIn } from "../auth";
import { hashPassword } from "../auth/password";
import { getDatabase } from "../db/client";
import {
  categories,
  orderItemOptions,
  orderItems,
  orders,
  products,
  sessions,
  users,
} from "../db/schema";
import { listActiveCatalogProducts, listCatalogForAdmin } from ".";
import { MAX_PRODUCT_IMAGE_BYTES, type ProductFormState } from "./meta";

const { jar, revalidatePathMock, putMock } = vi.hoisted(() => ({
  jar: { get: vi.fn(), set: vi.fn() },
  revalidatePathMock: vi.fn(),
  putMock: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));
vi.mock("next/navigation", () => ({
  // Como en Next: las redirecciones y el 404 siguen su camino.
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && /^(Redirección|404)/.test(error.message)) {
      throw error;
    }
  },
  notFound: () => {
    throw new Error("404");
  },
  redirect: (path: string) => {
    throw new Error(`Redirección a ${path}`);
  },
}));
vi.mock("@vercel/blob", () => ({
  put: putMock,
}));

let db: Awaited<ReturnType<typeof getDatabase>>;
let adminId: number;
let cashierId: number;
let copasCategoryId: number;
let saboresCategoryId: number;
const password = "clave-catalogo-prueba";

const idleState: ProductFormState = {
  status: "idle",
  fieldErrors: {},
  values: {
    name: "",
    categoryId: "",
    kind: "SIMPLE",
    price: "",
    needsKitchen: true,
    active: true,
    removeImage: false,
  },
};

function makePngFile(name = "foto.png", size = 16) {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return new File([bytes], name, { type: "image/png" });
}

function makeFormData(overrides: Record<string, string | File | undefined>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) formData.set(key, value);
  }
  return formData;
}

async function loginAs(username: "admin" | "cajero") {
  jar.set.mockClear();
  await expect(signIn(username, password)).resolves.toBe("ok");
  const [, token] = jar.set.mock.calls[0];
  jar.get.mockReturnValue({ value: token });
}

beforeAll(async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
  vi.stubEnv("NODE_ENV", "production");
  db = await getDatabase();
  await migrate(db, { migrationsFolder: "drizzle" });

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        username: "admin",
        passwordHash: await hashPassword(password),
        role: "ADMIN",
        active: true,
      },
      {
        username: "cajero",
        passwordHash: await hashPassword(password),
        role: "CASHIER",
        active: true,
      },
    ])
    .returning({ id: users.id, role: users.role });

  const admin = insertedUsers.find((u) => u.role === "ADMIN");
  const cashier = insertedUsers.find((u) => u.role === "CASHIER");
  if (!admin || !cashier) throw new Error("Faltan usuarios de prueba.");
  adminId = admin.id;
  cashierId = cashier.id;

  const insertedCategories = await db
    .insert(categories)
    .values([{ name: "Copas" }, { name: "Sabores" }])
    .returning({ id: categories.id, name: categories.name });

  const copas = insertedCategories.find((c) => c.name === "Copas");
  const sabores = insertedCategories.find((c) => c.name === "Sabores");
  if (!copas || !sabores) throw new Error("Faltan categorías de prueba.");
  copasCategoryId = copas.id;
  saboresCategoryId = sabores.id;
});

beforeEach(async () => {
  vi.resetAllMocks();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  await db.delete(orderItemOptions);
  await db.delete(orderItems);
  await db.delete(orders);
  await db.delete(products);
  await db.delete(sessions);
});

afterAll(() => {
  db?.$client.close();
  vi.unstubAllEnvs();
});

test("valida los campos con zod, conserva lo escrito y rechaza fotos fuera de regla", async () => {
  await loginAs("admin");

  const badTypeFile = new File(["texto"], "nota.txt", { type: "text/plain" });
  const result = await createProductAction(
    idleState,
    makeFormData({
      name: "   ",
      categoryId: "9999",
      kind: "INVALIDO",
      price: "3.255",
      needsKitchen: "on",
      active: "on",
      image: badTypeFile,
    }),
  );

  expect(result.status).toBe("error");
  expect(result.fieldErrors.name).toBeTruthy();
  expect(result.fieldErrors.kind).toBeTruthy();
  expect(result.fieldErrors.price).toBeTruthy();
  expect(result.fieldErrors.image).toContain("JPG, PNG o WebP");
  expect(result.values.price).toBe("3.255");
  expect(await db.$count(products)).toBe(0);

  const oversized = makePngFile("grande.png", MAX_PRODUCT_IMAGE_BYTES + 1);
  const sizeResult = await createProductAction(
    idleState,
    makeFormData({
      name: "Copa grande",
      categoryId: String(copasCategoryId),
      kind: "SIMPLE",
      price: "4,50",
      needsKitchen: "on",
      active: "on",
      image: oversized,
    }),
  );

  expect(sizeResult.status).toBe("error");
  expect(sizeResult.fieldErrors.image).toContain("3 MB");
  expect(sizeResult.values.name).toBe("Copa grande");
  expect(sizeResult.values.price).toBe("4,50");
  expect(await db.$count(products)).toBe(0);
});

test("crea un producto con coma decimal, sube foto a Blob y tolera falta de token", async () => {
  await loginAs("admin");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "blob-token-demo");
  putMock.mockResolvedValueOnce({
    url: "https://demo.public.blob.vercel-storage.com/productos/copa-mora-abc.png",
  });

  await expect(
    createProductAction(
      idleState,
      makeFormData({
        name: "Copa de mora",
        categoryId: String(copasCategoryId),
        kind: "SIMPLE",
        price: "3,25",
        needsKitchen: "on",
        active: "on",
        image: makePngFile("copa.png"),
      }),
    ),
  ).rejects.toThrow("Redirección a /admin/catalogo?guardado=1");

  expect(putMock).toHaveBeenCalledWith(
    "productos/copa-de-mora.png",
    expect.any(Buffer),
    expect.objectContaining({
      access: "public",
      addRandomSuffix: true,
      contentType: "image/png",
      token: "blob-token-demo",
    }),
  );
  expect(revalidatePathMock).toHaveBeenCalledWith("/admin/catalogo");
  expect(revalidatePathMock).toHaveBeenCalledWith("/caja");

  const [created] = await db.select().from(products);
  expect(created).toMatchObject({
    name: "Copa de mora",
    categoryId: copasCategoryId,
    kind: "SIMPLE",
    priceCents: 325,
    imageUrl:
      "https://demo.public.blob.vercel-storage.com/productos/copa-mora-abc.png",
    active: true,
    needsKitchen: true,
  });

  // Sin BLOB_READ_WRITE_TOKEN guarda igual el producto sin foto y avisa.
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  await expect(
    createProductAction(
      idleState,
      makeFormData({
        name: "Mora",
        categoryId: String(saboresCategoryId),
        kind: "FLAVOR",
        price: "1.25",
        needsKitchen: "on",
        active: "on",
        image: makePngFile("mora.png"),
      }),
    ),
  ).rejects.toThrow(
    /Redirección a \/admin\/catalogo\/\d+\?guardado=1&foto=missing-token/,
  );

  const all = await listCatalogForAdmin(db);
  const mora = all.find((item) => item.name === "Mora");
  expect(mora).toMatchObject({
    priceCents: 125,
    imageUrl: "",
    active: true,
  });
});

test("edita precio visible para caja y bloquea cambio de tipo si el producto ya está en una venta", async () => {
  await loginAs("admin");

  const [copa, sabor] = await db
    .insert(products)
    .values([
      {
        categoryId: copasCategoryId,
        name: "Copa Rosinelda",
        kind: "SIMPLE",
        priceCents: 425,
        imageUrl: "",
        active: true,
        needsKitchen: true,
      },
      {
        categoryId: saboresCategoryId,
        name: "Guanábana",
        kind: "FLAVOR",
        priceCents: 125,
        imageUrl: "",
        active: true,
        needsKitchen: true,
      },
    ])
    .returning();

  // Edita precio y verifica que caja lee el nuevo precio de la base.
  await expect(
    updateProductAction(
      copa.id,
      idleState,
      makeFormData({
        name: "Copa Rosinelda",
        categoryId: String(copasCategoryId),
        kind: "SIMPLE",
        price: "4,75",
        needsKitchen: "on",
        active: "on",
      }),
    ),
  ).rejects.toThrow("Redirección a /admin/catalogo?guardado=1");

  const cashierProducts = await listActiveCatalogProducts(db);
  expect(cashierProducts.find((item) => item.id === copa.id)?.priceCents).toBe(
    475,
  );

  // Registra una venta con copa (order_items) y sabor (order_item_options).
  const orderId = randomUUID();
  await db.insert(orders).values({
    id: orderId,
    cashierId,
    revision: 1,
    createdAt: new Date(),
  });
  const [line] = await db
    .insert(orderItems)
    .values({
      orderId,
      productId: copa.id,
      qty: 1,
      discountCents: 0,
      isReward: false,
    })
    .returning({ id: orderItems.id });
  await db.insert(orderItemOptions).values({
    orderItemId: line.id,
    productId: sabor.id,
    qtyPerUnit: 1,
  });

  // Intentar cambiar el tipo en cualquiera de los dos falla con error claro.
  const lockedItemResult = await updateProductAction(
    copa.id,
    idleState,
    makeFormData({
      name: "Copa Rosinelda",
      categoryId: String(copasCategoryId),
      kind: "BUILDER",
      price: "4.75",
      needsKitchen: "on",
      active: "on",
    }),
  );
  expect(lockedItemResult.status).toBe("error");
  expect(lockedItemResult.fieldErrors.kind).toContain("ventas registradas");

  const lockedOptionResult = await updateProductAction(
    sabor.id,
    idleState,
    makeFormData({
      name: "Guanábana",
      categoryId: String(saboresCategoryId),
      kind: "TOPPING",
      price: "1.25",
      needsKitchen: "on",
      active: "on",
    }),
  );
  expect(lockedOptionResult.status).toBe("error");
  expect(lockedOptionResult.fieldErrors.kind).toContain("ventas registradas");

  const [storedSabor] = await db
    .select()
    .from(products)
    .where(eq(products.id, sabor.id));
  expect(storedSabor.kind).toBe("FLAVOR");
});

test("desactiva y reactiva sin borrar el producto de la base", async () => {
  await loginAs("admin");

  const [created] = await db
    .insert(products)
    .values({
      categoryId: copasCategoryId,
      name: "Copa mix",
      kind: "SIMPLE",
      priceCents: 350,
      imageUrl: "",
      active: true,
      needsKitchen: true,
    })
    .returning();

  await expect(toggleProductActiveAction(created.id, false)).resolves.toEqual({
    ok: true,
    active: false,
  });
  expect(await db.$count(products)).toBe(1);
  expect(await listActiveCatalogProducts(db)).toEqual([]);

  await expect(toggleProductActiveAction(created.id, true)).resolves.toEqual({
    ok: true,
    active: true,
  });
  expect(await listActiveCatalogProducts(db)).toHaveLength(1);
});

test("un cajero no puede crear, editar ni desactivar productos", async () => {
  const [existing] = await db
    .insert(products)
    .values({
      categoryId: copasCategoryId,
      name: "Copa tropical",
      kind: "SIMPLE",
      priceCents: 375,
      imageUrl: "",
      active: true,
      needsKitchen: true,
    })
    .returning();

  await loginAs("cajero");
  expect(adminId).not.toBe(cashierId);

  const validForm = makeFormData({
    name: "Intento de cajero",
    categoryId: String(copasCategoryId),
    kind: "SIMPLE",
    price: "2.00",
    needsKitchen: "on",
    active: "on",
  });

  await expect(createProductAction(idleState, validForm)).rejects.toThrow(
    "404",
  );
  await expect(
    updateProductAction(existing.id, idleState, validForm),
  ).rejects.toThrow("404");
  await expect(toggleProductActiveAction(existing.id, false)).rejects.toThrow(
    "404",
  );

  const rows = await db.select().from(products);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    id: existing.id,
    name: "Copa tropical",
    priceCents: 375,
    active: true,
  });
});
