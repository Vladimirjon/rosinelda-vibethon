import { and, asc, eq } from "drizzle-orm";
import { getDatabase } from "../db/client";
import { products, settings } from "../db/schema";
import { type CartLine, quoteCart } from "../sales/quote";

export async function readSiteBuilder() {
  const db = await getDatabase();
  return db
    .select({
      id: products.id,
      basePriceCents: products.priceCents,
      maxFlavorScoops: settings.maxFlavorScoops,
      maxToppings: settings.maxToppings,
    })
    .from(settings)
    .innerJoin(
      products,
      and(eq(products.kind, "BUILDER"), eq(products.active, true)),
    )
    .where(eq(settings.id, 1))
    .orderBy(asc(products.id))
    .limit(1)
    .get();
}

export async function quoteSiteBuilder(
  productId: number,
  options: NonNullable<CartLine["options"]>,
) {
  try {
    const db = await getDatabase();
    const { totalCents } = await quoteCart(db, [
      { productId, qty: 1, options },
    ]);
    return totalCents;
  } catch {
    return null;
  }
}
