import { and, eq, gte, inArray, sql } from "drizzle-orm";
import {
  orderItemOptions,
  orderItems,
  orders,
  recipeItems,
  stockMovements,
  supplies,
} from "../db/schema";
import type { quoteCart, SalesDb, SalesTx } from "./quote";

type QuotedLine = Awaited<ReturnType<typeof quoteCart>>["lines"][number];
type Order = typeof orders.$inferSelect;

async function sameDetail(tx: SalesTx, orderId: string, lines: QuotedLine[]) {
  const rows = await tx
    .select({
      itemId: orderItems.id,
      productId: orderItems.productId,
      qty: orderItems.qty,
      isReward: orderItems.isReward,
      optionId: orderItemOptions.productId,
      optionQty: orderItemOptions.qtyPerUnit,
    })
    .from(orderItems)
    .leftJoin(orderItemOptions, eq(orderItemOptions.orderItemId, orderItems.id))
    .where(eq(orderItems.orderId, orderId))
    .orderBy(orderItems.id, orderItemOptions.productId);
  const current: {
    productId: number;
    qty: number;
    isReward: boolean;
    options: { productId: number; qty: number }[];
  }[] = [];
  let lastItemId: number | undefined;
  let item: (typeof current)[number] | undefined;
  for (const row of rows) {
    if (row.itemId !== lastItemId) {
      item = {
        productId: row.productId,
        qty: row.qty,
        isReward: row.isReward,
        options: [],
      };
      current.push(item);
      lastItemId = row.itemId;
    }
    if (item && row.optionId !== null && row.optionQty !== null) {
      item.options.push({ productId: row.optionId, qty: row.optionQty });
    }
  }
  const expected = lines.map((line) => ({
    productId: line.productId,
    qty: line.qty,
    isReward: "isReward" in line,
    options: line.options.map(({ productId, qty }) => ({ productId, qty })),
  }));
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

  const insertedItems = await tx
    .insert(orderItems)
    .values(
      lines.map((line) => ({
        orderId: order.id,
        productId: line.productId,
        qty: line.qty,
        nameSnapshot: approved ? line.name : null,
        priceCentsSnapshot: approved ? line.unitPriceCents : null,
        discountCents: line.discountCents,
        isReward: "isReward" in line,
      })),
    )
    .returning({ id: orderItems.id });

  const optionRows = lines.flatMap((line, index) => {
    const orderItemId = insertedItems[index]?.id;
    if (orderItemId === undefined) {
      throw new Error("No se pudieron guardar todas las líneas del pedido.");
    }
    return line.options.map((option) => ({
      orderItemId,
      productId: option.productId,
      qtyPerUnit: option.qty,
      nameSnapshot: approved ? option.name : null,
      priceCentsSnapshot: approved ? option.unitPriceCents : null,
    }));
  });
  if (optionRows.length) {
    await tx.insert(orderItemOptions).values(optionRows);
  }
}

export async function readDemand(
  tx: Pick<SalesDb, "select">,
  lines: QuotedLine[],
) {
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
  constructor(readonly supplies: string[]) {
    super(`Falta stock de ${supplies.join(", ")}.`);
  }
}

export async function consumeStock(
  tx: SalesTx,
  demand: Awaited<ReturnType<typeof readDemand>>,
  orderId: string,
  actorId: number,
  createdAt: Date,
) {
  if (!demand.length) return;

  const ids = demand.map(({ supply }) => supply.id);
  const demandCase = () =>
    sql`case ${supplies.id} ${sql.join(
      demand.map(
        ({ supply, units }) => sql`when ${supply.id} then ${Number(units)}`,
      ),
      sql` `,
    )} end`;
  const updated = await tx
    .update(supplies)
    .set({ stockQty: sql`${supplies.stockQty} - ${demandCase()}` })
    .where(and(inArray(supplies.id, ids), gte(supplies.stockQty, demandCase())))
    .returning({ id: supplies.id });

  if (updated.length !== demand.length) {
    const updatedIds = new Set(updated.map((row) => row.id));
    throw new InsufficientStockError(
      demand
        .filter(({ supply }) => !updatedIds.has(supply.id))
        .map(({ supply }) => supply.name),
    );
  }

  await tx.insert(stockMovements).values(
    demand.map(({ supply, units }) => ({
      supplyId: supply.id,
      orderId,
      actorId,
      kind: "SALE" as const,
      deltaQty: -Number(units),
      createdAt,
    })),
  );
}
