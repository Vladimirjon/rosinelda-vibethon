import { and, eq, gte, inArray, sql } from "drizzle-orm";
import {
  orderItemOptions,
  orderItems,
  orders,
  recipeItems,
  stockMovements,
  supplies,
} from "../db/schema";
import type { quoteCart, SalesTx } from "./quote";

type QuotedLine = Awaited<ReturnType<typeof quoteCart>>["lines"][number];
type Order = typeof orders.$inferSelect;

async function sameDetail(tx: SalesTx, orderId: string, lines: QuotedLine[]) {
  const current = await tx
    .select({
      productId: orderItems.productId,
      qty: orderItems.qty,
      optionId: orderItemOptions.productId,
      optionQty: orderItemOptions.qtyPerUnit,
    })
    .from(orderItems)
    .leftJoin(orderItemOptions, eq(orderItemOptions.orderItemId, orderItems.id))
    .where(eq(orderItems.orderId, orderId))
    .orderBy(orderItems.id, orderItemOptions.productId);
  const expected = lines.flatMap<(typeof current)[number]>(
    ({ productId, qty, options }) =>
      options.length
        ? options.map((option) => ({
            productId,
            qty,
            optionId: option.productId,
            optionQty: option.qty,
          }))
        : [{ productId, qty, optionId: null, optionQty: null }],
  );
  return JSON.stringify(current) === JSON.stringify(expected);
}

export async function saveOrder(
  tx: SalesTx,
  current: Order | undefined,
  order: Pick<
    Order,
    | "id"
    | "cashierId"
    | "customerId"
    | "revision"
    | "createdAt"
    | "kitchenState"
  >,
  lines: QuotedLine[],
  approved: boolean,
) {
  if (current) {
    const edited =
      current.customerId !== order.customerId ||
      !(await sameDetail(tx, order.id, lines));
    if (!edited && !approved) return;
    const revision = order.revision + Number(edited);
    if (!Number.isSafeInteger(revision))
      throw new RangeError("Revisión fuera de rango.");
    await tx
      .update(orders)
      .set({
        customerId: order.customerId,
        revision,
        kitchenState: order.kitchenState,
      })
      .where(eq(orders.id, order.id));
    await tx
      .delete(orderItemOptions)
      .where(
        inArray(
          orderItemOptions.orderItemId,
          tx
            .select({ id: orderItems.id })
            .from(orderItems)
            .where(eq(orderItems.orderId, order.id)),
        ),
      );
    await tx.delete(orderItems).where(eq(orderItems.orderId, order.id));
  } else {
    await tx.insert(orders).values(order);
  }

  for (const line of lines) {
    const [item] = await tx
      .insert(orderItems)
      .values({
        orderId: order.id,
        productId: line.productId,
        qty: line.qty,
        nameSnapshot: approved ? line.name : null,
        priceCentsSnapshot: approved ? line.unitPriceCents : null,
        discountCents: 0,
        isReward: false,
      })
      .returning({ id: orderItems.id });
    if (line.options.length) {
      await tx.insert(orderItemOptions).values(
        line.options.map((option) => ({
          orderItemId: item.id,
          productId: option.productId,
          qtyPerUnit: option.qty,
          nameSnapshot: approved ? option.name : null,
          priceCentsSnapshot: approved ? option.unitPriceCents : null,
        })),
      );
    }
  }
}

export async function readDemand(tx: SalesTx, lines: QuotedLine[]) {
  const productUnits = new Map<number, bigint>();
  function addUnits(id: number, units: bigint) {
    productUnits.set(id, (productUnits.get(id) ?? BigInt(0)) + units);
  }
  for (const line of lines) {
    const units = BigInt(line.qty);
    addUnits(line.productId, units);
    for (const option of line.options) {
      addUnits(option.productId, units * BigInt(option.qty));
    }
  }

  const recipes = await tx
    .select({
      productId: recipeItems.productId,
      qty: recipeItems.qty,
      supply: supplies,
    })
    .from(recipeItems)
    .innerJoin(supplies, eq(supplies.id, recipeItems.supplyId))
    .where(inArray(recipeItems.productId, [...productUnits.keys()]))
    .orderBy(supplies.id);
  const demand = new Map<
    number,
    { supply: typeof supplies.$inferSelect; units: bigint }
  >();
  for (const { productId, qty, supply } of recipes) {
    const units = (productUnits.get(productId) ?? BigInt(0)) * BigInt(qty);
    demand.set(supply.id, {
      supply,
      units: (demand.get(supply.id)?.units ?? BigInt(0)) + units,
    });
  }
  return [...demand.values()];
}

export class InsufficientStockError extends Error {
  constructor(readonly supplyName: string) {
    super(`Falta stock de ${supplyName}.`);
  }
}

export async function consumeStock(
  tx: SalesTx,
  demand: Awaited<ReturnType<typeof readDemand>>,
  orderId: string,
  actorId: number,
  createdAt: Date,
) {
  const movements: (typeof stockMovements.$inferInsert)[] = [];
  for (const { supply, units } of demand) {
    const qty = Number(units);
    const result = await tx
      .update(supplies)
      .set({ stockQty: sql`${supplies.stockQty} - ${qty}` })
      .where(and(eq(supplies.id, supply.id), gte(supplies.stockQty, qty)))
      .run();
    if (result.rowsAffected !== 1)
      throw new InsufficientStockError(supply.name);
    movements.push({
      supplyId: supply.id,
      orderId,
      actorId,
      kind: "SALE",
      deltaQty: -qty,
      createdAt,
    });
  }
  if (movements.length) await tx.insert(stockMovements).values(movements);
}
