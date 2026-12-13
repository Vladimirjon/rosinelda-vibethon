import { and, eq, isNull, sql } from "drizzle-orm";
import { customers, invoices, orders } from "../db/schema";
import type { SalesDb } from "./quote";

export const REWARD_POINTS = 10;

// Al anular se excluye el movimiento original, sea una compra o un canje.
export function customerBalances(db: Pick<SalesDb, "select">, id?: number) {
  return db
    .select({
      id: customers.id,
      name: customers.displayName,
      points: sql<number>`coalesce(sum(${invoices.pointsDelta}), 0)`.mapWith(
        Number,
      ),
    })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .leftJoin(
      invoices,
      and(eq(invoices.orderId, orders.id), isNull(invoices.voidAt)),
    )
    .where(id === undefined ? undefined : eq(customers.id, id))
    .groupBy(customers.id, customers.displayName)
    .orderBy(customers.displayName);
}
