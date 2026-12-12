import { and, count, countDistinct, eq, isNull, lte } from "drizzle-orm";
import { getDatabase } from "./client";
import {
  categories,
  invoices,
  orders,
  products,
  settings,
  supplies,
} from "./schema";

export async function readPublicSite() {
  const db = await getDatabase();
  const [shop, menu] = await Promise.all([
    db
      .select({
        shopName: settings.shopName,
        about: settings.about,
        contactText: settings.contactText,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .get(),
    db
      .select({
        id: categories.id,
        name: categories.name,
        activeProducts: count(products.id),
      })
      .from(categories)
      .leftJoin(
        products,
        and(eq(products.categoryId, categories.id), eq(products.active, true)),
      )
      .groupBy(categories.id)
      .orderBy(categories.name),
  ]);

  if (!shop) throw new Error("Falta la configuración del local.");
  return { shop, menu };
}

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
