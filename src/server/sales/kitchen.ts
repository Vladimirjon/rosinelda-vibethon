import { and, eq, exists, inArray, isNull, sql } from "drizzle-orm";
import type { getDatabase } from "../db/client";
import { invoices, orderItemOptions, orderItems, orders } from "../db/schema";
import { retryOnBusy } from "./close";

const nextState = { PREPARING: "READY", READY: "DELIVERED" } as const;
type Database = Awaited<ReturnType<typeof getDatabase>>;
export type KitchenState = keyof typeof nextState;

type KitchenItem = {
  id: number;
  name: string;
  qty: number;
  options: { id: number; name: string; qty: number }[];
};

export type KitchenOrder = {
  id: string;
  folio: number;
  issuedAt: number;
  state: KitchenState;
  items: KitchenItem[];
};

export async function listKitchenOrders(db: Database): Promise<KitchenOrder[]> {
  const rows = await db
    .select({
      id: orders.id,
      state: orders.kitchenState,
      folio: invoices.number,
      issuedAt: invoices.issuedAt,
      item: {
        id: orderItems.id,
        name: orderItems.nameSnapshot,
        qty: orderItems.qty,
      },
      option: {
        id: orderItemOptions.productId,
        name: orderItemOptions.nameSnapshot,
        qty: orderItemOptions.qtyPerUnit,
      },
    })
    .from(orders)
    .innerJoin(invoices, eq(invoices.orderId, orders.id))
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .leftJoin(orderItemOptions, eq(orderItemOptions.orderItemId, orderItems.id))
    .where(
      and(
        inArray(orders.kitchenState, ["PREPARING", "READY"]),
        isNull(invoices.voidAt),
      ),
    )
    .orderBy(
      // El + evita que SQLite recorra todas las facturas por el índice de
      // fecha: así entra por orders_kitchen_idx.
      sql`+${invoices.issuedAt}`,
      invoices.number,
      orderItems.id,
      orderItemOptions.productId,
    );

  const queue: KitchenOrder[] = [];
  for (const { id, state, folio, issuedAt, item, option } of rows) {
    if (state !== "PREPARING" && state !== "READY") continue;
    let order = queue.at(-1);
    if (order?.id !== id) {
      order = { id, folio, issuedAt: issuedAt.getTime(), state, items: [] };
      queue.push(order);
    }
    let line = order.items.at(-1);
    if (line?.id !== item.id) {
      line = { ...item, name: item.name ?? "Producto", options: [] };
      order.items.push(line);
    }
    if (option) {
      line.options.push({ ...option, name: option.name ?? "Opción" });
    }
  }
  return queue;
}

export async function advanceKitchenOrder(
  db: Database,
  id: string,
  expected: KitchenState,
) {
  const result = await retryOnBusy(() =>
    db
      .update(orders)
      .set({ kitchenState: nextState[expected] })
      .where(
        and(
          eq(orders.id, id),
          eq(orders.kitchenState, expected),
          exists(
            db
              .select({ folio: invoices.number })
              .from(invoices)
              .where(
                and(eq(invoices.orderId, orders.id), isNull(invoices.voidAt)),
              ),
          ),
        ),
      ),
  );
  return result.rowsAffected === 1;
}
