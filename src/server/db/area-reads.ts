import { count, countDistinct, eq, isNull, lte } from "drizzle-orm";
import { getDatabase } from "./client";
import { invoices, products, supplies } from "./schema";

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

export async function countValidSales() {
  const db = await getDatabase();
  return db.$count(invoices, isNull(invoices.voidAt));
}

export async function countProducts() {
  const db = await getDatabase();
  return db.$count(products);
}

export async function countLowSupplies() {
  const db = await getDatabase();
  return db.$count(supplies, lte(supplies.stockQty, supplies.minQty));
}
