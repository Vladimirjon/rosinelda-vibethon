import { and, asc, desc, eq, gt, isNull, lte, or } from "drizzle-orm";
import { cache } from "react";
import { productPhoto } from "../catalog/meta";
import { getDatabase } from "../db/client";
import { categories, products, promotions, settings } from "../db/schema";

export type SiteProduct = {
  id: number;
  name: string;
  priceCents: number;
  imageUrl: string | null;
};

const FEATURED = 3;

/** Todo lo que muestra el sitio público sale de aquí. */
export const readSite = cache(async () => {
  const db = await getDatabase();
  const now = new Date();
  const [shop, rows, promos] = await Promise.all([
    db
      .select({
        name: settings.shopName,
        about: settings.about,
        contactText: settings.contactText,
        rewardProductId: settings.rewardProductId,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .get(),
    db
      .select({
        id: products.id,
        name: products.name,
        kind: products.kind,
        priceCents: products.priceCents,
        imageUrl: products.imageUrl,
        category: categories.name,
      })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(eq(products.active, true))
      .orderBy(asc(categories.name), asc(products.name)),
    db
      .select({
        id: promotions.id,
        title: promotions.title,
        body: promotions.body,
      })
      .from(promotions)
      .where(
        and(
          eq(promotions.active, true),
          or(isNull(promotions.startsAt), lte(promotions.startsAt, now)),
          or(isNull(promotions.endsAt), gt(promotions.endsAt, now)),
        ),
      )
      .orderBy(desc(promotions.id)),
  ]);
  if (!shop) throw new Error("Falta la configuración del local.");

  // El marcador de demostración no es una foto: se trata como "sin foto".
  const all = rows.map((row) => ({
    ...row,
    imageUrl: /^(https:\/\/|\/productos\/)/.test(
      productPhoto(row.name, row.imageUrl),
    )
      ? productPhoto(row.name, row.imageUrl)
      : null,
  }));
  const simple = all.filter((row) => row.kind === "SIMPLE");
  // La portada abre con la categoría del helado de premio (las copas),
  // no con lo más caro de la carta.
  const house = all.find((row) => row.id === shop.rewardProductId)?.category;
  const rank = (row: (typeof all)[number]) => Number(row.category === house);
  const menu = new Map<string, SiteProduct[]>();
  for (const row of simple) {
    menu.set(row.category, [...(menu.get(row.category) ?? []), row]);
  }
  return {
    shop,
    promos,
    featured: simple
      .filter((row) => row.imageUrl)
      .sort(
        (a, b) =>
          rank(b) - rank(a) || b.priceCents - a.priceCents || a.id - b.id,
      )
      .slice(0, FEATURED),
    menu: [...menu].map(([name, items]) => ({ name, items })),
    flavors: all.filter((row) => row.kind === "FLAVOR"),
    extras: all.filter((row) =>
      ["BUILDER", "CONE", "CUP", "TOPPING"].includes(row.kind),
    ),
  };
});
