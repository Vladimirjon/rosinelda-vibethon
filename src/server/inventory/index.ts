import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { ProductKind } from "../catalog/meta";
import { getDatabase } from "../db/client";
import {
  categories,
  products,
  recipeItems,
  stockMovements,
  supplies,
  users,
} from "../db/schema";
import {
  MAX_STOCK_QTY,
  MAX_SUPPLY_NAME_LENGTH,
  MOVEMENT_HISTORY_LIMIT,
  type MovementKind,
  type ReceiptFieldErrors,
  type RecipeField,
  type RecipeFieldErrors,
  SUPPLY_UNITS,
  type SupplyField,
  type SupplyFieldErrors,
  type SupplyFormValues,
  type SupplyUnit,
} from "./meta";

type Database = Awaited<ReturnType<typeof getDatabase>>;

const nonNegativeIntString = z
  .string()
  .trim()
  .regex(/^\d+$/, "Escribe un número entero igual o mayor a cero.")
  .transform((value, ctx) => {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isSafeInteger(parsed) || parsed > MAX_STOCK_QTY) {
      ctx.addIssue({
        code: "custom",
        message: "Escribe una cantidad menor o igual a 10 000 000.",
      });
      return z.NEVER;
    }
    return parsed;
  });

const positiveIntString = z
  .string()
  .trim()
  .regex(/^\d+$/, "Escribe una cantidad entera mayor que cero.")
  .transform((value, ctx) => {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      ctx.addIssue({
        code: "custom",
        message: "Escribe una cantidad entera mayor que cero.",
      });
      return z.NEVER;
    }
    if (parsed > MAX_STOCK_QTY) {
      ctx.addIssue({
        code: "custom",
        message: "Escribe una cantidad menor o igual a 10 000 000.",
      });
      return z.NEVER;
    }
    return parsed;
  });

const supplyInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del insumo.")
    .max(
      MAX_SUPPLY_NAME_LENGTH,
      `El nombre puede tener hasta ${MAX_SUPPLY_NAME_LENGTH} caracteres.`,
    ),
  unit: z.enum(SUPPLY_UNITS, {
    error: "Elige una unidad de la lista.",
  }),
  minQty: nonNegativeIntString,
});

const receiptInputSchema = z.object({
  qty: positiveIntString,
});

const recipeAddSchema = z.object({
  productId: z.number().int().positive(),
  supplyId: z
    .string()
    .trim()
    .regex(/^[1-9]\d*$/, "Elige un insumo de la lista.")
    .transform((value) => Number.parseInt(value, 10)),
  qty: positiveIntString,
});

const recipeUpdateSchema = z.object({
  productId: z.number().int().positive(),
  supplyId: z.number().int().positive(),
  qty: positiveIntString,
});

const recipeRemoveSchema = z.object({
  productId: z.number().int().positive(),
  supplyId: z.number().int().positive(),
});

export type ValidatedSupplyInput = {
  name: string;
  unit: SupplyUnit;
  minQty: number;
};

export type SupplyListItem = {
  id: number;
  name: string;
  unit: SupplyUnit;
  stockQty: number;
  minQty: number;
};

export type StockMovementRow = {
  id: number;
  kind: MovementKind;
  deltaQty: number;
  orderId: string | null;
  actorUsername: string;
  createdAt: Date;
};

export type ProductRecipeIngredient = {
  supplyId: number;
  supplyName: string;
  unit: SupplyUnit;
  qty: number;
};

export type ProductWithRecipe = {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  kind: ProductKind;
  active: boolean;
  items: ProductRecipeIngredient[];
};

export type SupplyOption = {
  id: number;
  name: string;
  unit: SupplyUnit;
};

function errorMessages(error: unknown) {
  const parts: string[] = [];
  if (error instanceof Error) {
    parts.push(error.message);
    if (error.cause instanceof Error) parts.push(error.cause.message);
  }
  return parts.join(" ");
}

function isUniqueConstraintError(error: unknown, fragment: string) {
  const text = errorMessages(error);
  return text.includes("UNIQUE constraint failed") && text.includes(fragment);
}

function isPrimaryKeyError(error: unknown) {
  const text = errorMessages(error);
  return (
    text.includes("UNIQUE constraint failed: recipe_items") ||
    text.includes("PRIMARY KEY constraint failed")
  );
}

export function readSupplyFormValues(formData: FormData): SupplyFormValues {
  const rawUnit = String(formData.get("unit") ?? "G");
  const unit = (SUPPLY_UNITS as readonly string[]).includes(rawUnit)
    ? (rawUnit as SupplyUnit)
    : "G";

  return {
    name: String(formData.get("name") ?? ""),
    unit,
    minQty: String(formData.get("minQty") ?? ""),
  };
}

export function validateSupplyFields(raw: {
  name: string;
  unit: string;
  minQty: string;
}):
  | { ok: true; data: ValidatedSupplyInput }
  | { ok: false; fieldErrors: SupplyFieldErrors } {
  const parsed = supplyInputSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: SupplyFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !(key in fieldErrors)) {
        fieldErrors[key as SupplyField] = issue.message;
      }
    }
    return { ok: false, fieldErrors };
  }

  return { ok: true, data: parsed.data };
}

export function validateReceiptQty(
  rawQty: string,
): { ok: true; qty: number } | { ok: false; fieldErrors: ReceiptFieldErrors } {
  const parsed = receiptInputSchema.safeParse({ qty: rawQty });
  if (!parsed.success) {
    return {
      ok: false,
      fieldErrors: {
        qty:
          parsed.error.issues[0]?.message ??
          "Escribe una cantidad entera mayor que cero.",
      },
    };
  }
  return { ok: true, qty: parsed.data.qty };
}

export function validateRecipeAdd(raw: {
  productId: number;
  supplyId: string;
  qty: string;
}):
  | { ok: true; data: { productId: number; supplyId: number; qty: number } }
  | { ok: false; fieldErrors: RecipeFieldErrors; message?: string } {
  const parsed = recipeAddSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: RecipeFieldErrors = {};
    let message: string | undefined;
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "supplyId" || key === "qty") {
        if (!(key in fieldErrors)) {
          fieldErrors[key as RecipeField] = issue.message;
        }
      } else {
        message = "No se encontró el producto seleccionado.";
      }
    }
    return { ok: false, fieldErrors, message };
  }
  return { ok: true, data: parsed.data };
}

export function validateRecipeUpdate(raw: {
  productId: number;
  supplyId: number;
  qty: string;
}):
  | { ok: true; data: { productId: number; supplyId: number; qty: number } }
  | { ok: false; fieldErrors: RecipeFieldErrors; message?: string } {
  const parsed = recipeUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: RecipeFieldErrors = {};
    let message: string | undefined;
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "qty") {
        fieldErrors.qty = issue.message;
      } else {
        message = "No se pudo actualizar el insumo de la receta.";
      }
    }
    return { ok: false, fieldErrors, message };
  }
  return { ok: true, data: parsed.data };
}

export function validateRecipeRemove(raw: {
  productId: number;
  supplyId: number;
}) {
  return recipeRemoveSchema.safeParse(raw);
}

export async function listSuppliesForAdmin(
  db?: Database,
): Promise<SupplyListItem[]> {
  const database = db ?? (await getDatabase());
  const lowOrder = sql<number>`case when ${supplies.stockQty} <= ${supplies.minQty} then 0 else 1 end`;
  return database
    .select({
      id: supplies.id,
      name: supplies.name,
      unit: supplies.unit,
      stockQty: supplies.stockQty,
      minQty: supplies.minQty,
    })
    .from(supplies)
    .orderBy(lowOrder, asc(supplies.name), asc(supplies.id));
}

export async function getSupplyDetail(supplyId: number, db?: Database) {
  const database = db ?? (await getDatabase());
  const [supply] = await database
    .select({
      id: supplies.id,
      name: supplies.name,
      unit: supplies.unit,
      stockQty: supplies.stockQty,
      minQty: supplies.minQty,
    })
    .from(supplies)
    .where(eq(supplies.id, supplyId))
    .limit(1);

  if (!supply) return null;

  const movements = await database
    .select({
      id: stockMovements.id,
      kind: stockMovements.kind,
      deltaQty: stockMovements.deltaQty,
      orderId: stockMovements.orderId,
      actorUsername: users.username,
      createdAt: stockMovements.createdAt,
    })
    .from(stockMovements)
    .innerJoin(users, eq(stockMovements.actorId, users.id))
    .where(eq(stockMovements.supplyId, supplyId))
    .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
    .limit(MOVEMENT_HISTORY_LIMIT);

  return {
    supply,
    hasMovements: movements.length > 0,
    movements,
  };
}

export async function createSupplyRecord(
  input: ValidatedSupplyInput,
  db?: Database,
): Promise<{ ok: true; id: number } | { ok: false; reason: "duplicate-name" }> {
  const database = db ?? (await getDatabase());
  try {
    const [created] = await database
      .insert(supplies)
      .values({
        name: input.name,
        unit: input.unit,
        stockQty: 0,
        minQty: input.minQty,
      })
      .returning({ id: supplies.id });
    return { ok: true, id: created.id };
  } catch (error) {
    if (isUniqueConstraintError(error, "supplies.name")) {
      return { ok: false, reason: "duplicate-name" };
    }
    throw error;
  }
}

export async function updateSupplyRecord(
  supplyId: number,
  input: ValidatedSupplyInput,
  db?: Database,
): Promise<
  | { ok: true; id: number }
  | { ok: false; reason: "not-found" | "duplicate-name" }
  | { ok: false; reason: "unit-locked"; currentUnit: SupplyUnit }
> {
  const database = db ?? (await getDatabase());
  try {
    return await database.transaction(async (tx) => {
      const [current] = await tx
        .select({ id: supplies.id, unit: supplies.unit })
        .from(supplies)
        .where(eq(supplies.id, supplyId))
        .limit(1);

      if (!current) {
        return { ok: false as const, reason: "not-found" as const };
      }

      if (input.unit !== current.unit) {
        const [movement] = await tx
          .select({ id: stockMovements.id })
          .from(stockMovements)
          .where(eq(stockMovements.supplyId, supplyId))
          .limit(1);
        if (movement) {
          return {
            ok: false as const,
            reason: "unit-locked" as const,
            currentUnit: current.unit,
          };
        }
      }

      await tx
        .update(supplies)
        .set({
          name: input.name,
          unit: input.unit,
          minQty: input.minQty,
        })
        .where(eq(supplies.id, supplyId));

      return { ok: true as const, id: supplyId };
    });
  } catch (error) {
    if (isUniqueConstraintError(error, "supplies.name")) {
      return { ok: false, reason: "duplicate-name" };
    }
    throw error;
  }
}

export async function registerSupplyReceipt(
  input: {
    supplyId: number;
    qty: number;
    actorId: number;
  },
  db?: Database,
): Promise<
  | { ok: true; supplyId: number; stockQty: number; movementId: number }
  | { ok: false; reason: "not-found" | "over-limit" }
> {
  const database = db ?? (await getDatabase());
  return database.transaction(async (tx) => {
    const [updated] = await tx
      .update(supplies)
      .set({ stockQty: sql`${supplies.stockQty} + ${input.qty}` })
      // El tope va en el mismo UPDATE: dos ingresos simultáneos no lo superan.
      .where(
        and(
          eq(supplies.id, input.supplyId),
          lte(supplies.stockQty, MAX_STOCK_QTY - input.qty),
        ),
      )
      .returning({ id: supplies.id, stockQty: supplies.stockQty });

    if (!updated) {
      const [existing] = await tx
        .select({ id: supplies.id })
        .from(supplies)
        .where(eq(supplies.id, input.supplyId));
      return {
        ok: false as const,
        reason: existing ? ("over-limit" as const) : ("not-found" as const),
      };
    }

    const [movement] = await tx
      .insert(stockMovements)
      .values({
        supplyId: input.supplyId,
        orderId: null,
        actorId: input.actorId,
        kind: "RECEIPT",
        deltaQty: input.qty,
        createdAt: new Date(),
      })
      .returning({ id: stockMovements.id });

    return {
      ok: true as const,
      supplyId: updated.id,
      stockQty: updated.stockQty,
      movementId: movement.id,
    };
  });
}

export async function listProductsWithRecipes(db?: Database): Promise<{
  products: ProductWithRecipe[];
  supplies: SupplyOption[];
}> {
  const database = db ?? (await getDatabase());
  const [productRows, recipeRows, supplyRows] = await Promise.all([
    database
      .select({
        id: products.id,
        categoryId: products.categoryId,
        categoryName: categories.name,
        name: products.name,
        kind: products.kind,
        active: products.active,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .orderBy(asc(categories.name), asc(products.name), asc(products.id)),
    database
      .select({
        productId: recipeItems.productId,
        supplyId: recipeItems.supplyId,
        supplyName: supplies.name,
        unit: supplies.unit,
        qty: recipeItems.qty,
      })
      .from(recipeItems)
      .innerJoin(supplies, eq(recipeItems.supplyId, supplies.id))
      .orderBy(asc(supplies.name), asc(supplies.id)),
    database
      .select({
        id: supplies.id,
        name: supplies.name,
        unit: supplies.unit,
      })
      .from(supplies)
      .orderBy(asc(supplies.name), asc(supplies.id)),
  ]);

  const byProduct = new Map<number, ProductRecipeIngredient[]>();
  for (const row of recipeRows) {
    const list = byProduct.get(row.productId);
    const ingredient: ProductRecipeIngredient = {
      supplyId: row.supplyId,
      supplyName: row.supplyName,
      unit: row.unit,
      qty: row.qty,
    };
    if (list) {
      list.push(ingredient);
    } else {
      byProduct.set(row.productId, [ingredient]);
    }
  }

  return {
    products: productRows.map((product) => ({
      ...product,
      items: byProduct.get(product.id) ?? [],
    })),
    supplies: supplyRows,
  };
}

export async function addRecipeItemRecord(
  input: { productId: number; supplyId: number; qty: number },
  db?: Database,
): Promise<
  | { ok: true }
  | {
      ok: false;
      reason: "not-found-product" | "not-found-supply" | "duplicate";
    }
> {
  const database = db ?? (await getDatabase());
  const [[product], [supply]] = await Promise.all([
    database
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1),
    database
      .select({ id: supplies.id })
      .from(supplies)
      .where(eq(supplies.id, input.supplyId))
      .limit(1),
  ]);

  if (!product) return { ok: false, reason: "not-found-product" };
  if (!supply) return { ok: false, reason: "not-found-supply" };

  try {
    await database.insert(recipeItems).values({
      productId: input.productId,
      supplyId: input.supplyId,
      qty: input.qty,
    });
    return { ok: true };
  } catch (error) {
    if (isPrimaryKeyError(error)) {
      return { ok: false, reason: "duplicate" };
    }
    throw error;
  }
}

export async function updateRecipeItemRecord(
  input: { productId: number; supplyId: number; qty: number },
  db?: Database,
): Promise<{ ok: true } | { ok: false; reason: "not-found" }> {
  const database = db ?? (await getDatabase());
  const [updated] = await database
    .update(recipeItems)
    .set({ qty: input.qty })
    .where(
      and(
        eq(recipeItems.productId, input.productId),
        eq(recipeItems.supplyId, input.supplyId),
      ),
    )
    .returning({ productId: recipeItems.productId });

  return updated ? { ok: true } : { ok: false, reason: "not-found" };
}

export async function removeRecipeItemRecord(
  input: { productId: number; supplyId: number },
  db?: Database,
): Promise<{ ok: true } | { ok: false; reason: "not-found" }> {
  const database = db ?? (await getDatabase());
  const [deleted] = await database
    .delete(recipeItems)
    .where(
      and(
        eq(recipeItems.productId, input.productId),
        eq(recipeItems.supplyId, input.supplyId),
      ),
    )
    .returning({ productId: recipeItems.productId });

  return deleted ? { ok: true } : { ok: false, reason: "not-found" };
}
