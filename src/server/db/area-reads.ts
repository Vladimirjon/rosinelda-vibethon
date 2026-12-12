import { and, count, countDistinct, eq, isNull, lte } from "drizzle-orm";
import { getDatabase } from "./client";
import { invoices, orders, products, supplies } from "./schema";

export async function readCashierCounts() {
  const db = await getDatabase();
  const [totals] = await db
    .select({
      products: count(),
      categories: countDistinct(products.categoryId),
    })
    .from(products)
    .where(eq(products.active, true));
  return totals;
}

export async function countInvoices() {
  const db = await getDatabase();
  return db.$count(invoices);
}

export async function countValidSales() {
  const db = await getDatabase();
  return db.$count(invoices, isNull(invoices.voidAt));
}

export async function countPreparingOrders() {
  const db = await getDatabase();
  const [{ total }] = await db
    .select({ total: count() })
    .from(orders)
    .innerJoin(invoices, eq(orders.id, invoices.orderId))
    .where(and(eq(orders.kitchenState, "PREPARING"), isNull(invoices.voidAt)));
  return total;
}

export async function countProducts() {
  const db = await getDatabase();
  return db.$count(products);
}

export async function countLowSupplies() {
  const db = await getDatabase();
  return db.$count(supplies, lte(supplies.stockQty, supplies.minQty));
}
