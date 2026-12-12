import { posix } from "node:path";
import { and, eq, inArray, sql } from "drizzle-orm";
import { hashPassword } from "../auth/password";
import { formatContact } from "../site/contact";
import { createDatabase } from "./client";
import { getDatabaseCredentials } from "./config";
import defaultProductImages from "./product-images.json";
import {
  categories,
  customers,
  products,
  promotions,
  recipeItems,
  settings,
  stockMovements,
  supplies,
  users,
} from "./schema";

const fallbackImageUrl = "/demo/marcador.svg";
const rewardName = "Copa de mora";

const accounts = [
  ["admin", "ADMIN", "SEED_ADMIN_PASSWORD"],
  ["cajero", "CASHIER", "SEED_CASHIER_PASSWORD"],
] as const;

export class SeedPasswordError extends Error {}

const ingredients = {
  mora: ["Helado de mora", "G", 4000, 500],
  naranjilla: ["Helado de naranjilla", "G", 4000, 500],
  guanabana: ["Helado de guanábana", "G", 4000, 500],
  tomate: ["Helado de tomate de árbol", "G", 4000, 500],
  vainilla: ["Helado de vainilla", "G", 4000, 500],
  cone: ["Barquillos", "UNIT", 60, 10],
  cup: ["Vasos para helado", "UNIT", 60, 10],
  fruit: ["Fruta picada", "G", 3000, 500],
  chocolate: ["Salsa de chocolate", "ML", 800, 150],
  granola: ["Granola", "G", 600, 100],
  juice: ["Jugo de mora", "ML", 4000, 500],
  water: ["Botellas de agua", "UNIT", 24, 6],
  napkin: ["Servilletas", "UNIT", 100, 20],
  cream: ["Crema chantilly", "ML", 2500, 400],
  strawberry: ["Fresas frescas", "G", 2500, 400],
  peach: ["Duraznos en almíbar", "G", 2500, 400],
  banana: ["Bananos", "UNIT", 40, 8],
  ice: ["Hielo triturado", "G", 6000, 1000],
  syrup: ["Jarabe de sabores", "ML", 2000, 300],
  popsicle: ["Helados de palo", "UNIT", 50, 10],
  bread: ["Pan de sánduche", "UNIT", 40, 8],
  cheese: ["Queso fresco", "G", 2000, 300],
  batter: ["Masa para crepes y waffles", "ML", 4000, 600],
  coffee: ["Café espresso", "ML", 2500, 400],
  milk: ["Leche entera", "ML", 4000, 600],
} as const;

const catalog = [
  ["Sabores", "Mora", "FLAVOR", 100, true, { mora: 80 }],
  ["Sabores", "Naranjilla", "FLAVOR", 100, true, { naranjilla: 80 }],
  ["Sabores", "Guanábana", "FLAVOR", 125, true, { guanabana: 80 }],
  ["Sabores", "Tomate de árbol", "FLAVOR", 125, true, { tomate: 80 }],
  ["Sabores", "Vainilla", "FLAVOR", 100, true, { vainilla: 80 }],
  ["Conos", "Cono de barquillo", "CONE", 50, true, { cone: 1 }],
  ["Copas", "Copa sencilla", "CUP", 50, true, { cup: 1 }],
  ["Copas", rewardName, "SIMPLE", 200, true, { mora: 80, cup: 1 }],
  ["Copas", "Arma tu helado", "BUILDER", 25, true, { napkin: 1 }],
  ["Toppings", "Chocolate", "TOPPING", 50, true, { chocolate: 15 }],
  ["Toppings", "Granola", "TOPPING", 50, true, { granola: 20 }],
  ["Bebidas", "Jugo de mora", "SIMPLE", 200, false, { juice: 250 }],
  ["Bebidas", "Agua embotellada", "SIMPLE", 100, false, { water: 1 }],
  [
    "Favoritos",
    "Ensalada de frutas",
    "SIMPLE",
    325,
    true,
    { fruit: 180, cup: 1 },
    "ensalada-de-frutas",
  ],
  [
    "Favoritos",
    "Copa Frisky",
    "SIMPLE",
    375,
    true,
    { mora: 80, guanabana: 80, fruit: 60, cup: 1, chocolate: 15 },
    "copa-frisky",
  ],
  [
    "Copas",
    "Copa Rosinelda",
    "SIMPLE",
    425,
    true,
    { mora: 80, vainilla: 80, fruit: 80, cream: 40, cup: 1 },
    "copa-rosinelda",
  ],
  [
    "Copas",
    "Copa tropical",
    "SIMPLE",
    375,
    true,
    { naranjilla: 80, guanabana: 80, fruit: 80, peach: 60, cup: 1 },
    "copa-tropical",
  ],
  [
    "Copas",
    "Copa amor",
    "SIMPLE",
    375,
    true,
    { mora: 80, vainilla: 80, strawberry: 80, cream: 40, cup: 1 },
    "copa-amor",
  ],
  [
    "Copas",
    "Copa mix",
    "SIMPLE",
    350,
    true,
    { mora: 80, naranjilla: 80, chocolate: 15, granola: 20, cup: 1 },
    "copa-mix",
  ],
  [
    "Copas",
    "Copa payaso",
    "SIMPLE",
    300,
    true,
    { vainilla: 80, cone: 1, chocolate: 15, cup: 1 },
    "copa-payaso",
  ],
  [
    "Copas",
    "Banana split",
    "SIMPLE",
    400,
    true,
    { banana: 1, vainilla: 80, mora: 80, cream: 40, chocolate: 20, cup: 1 },
    "banana-split",
  ],
  [
    "Postres",
    "Fresas con crema",
    "SIMPLE",
    350,
    true,
    { strawberry: 150, cream: 80, cup: 1 },
    "fresas-con-crema",
  ],
  [
    "Postres",
    "Duraznos con crema",
    "SIMPLE",
    350,
    true,
    { peach: 150, cream: 80, cup: 1 },
    "duraznos-con-crema",
  ],
  [
    "Bebidas",
    "Frozen de sabores",
    "SIMPLE",
    275,
    true,
    { ice: 150, syrup: 45, juice: 100, cup: 1 },
    "frozen",
  ],
  [
    "Bebidas",
    "Granizado de sabores",
    "SIMPLE",
    225,
    true,
    { ice: 180, syrup: 45, cup: 1 },
    "granizado",
  ],
  [
    "Bebidas",
    "Granizado natural",
    "SIMPLE",
    250,
    true,
    { ice: 180, juice: 120, cup: 1 },
    "granizado-natural",
  ],
  [
    "Helados",
    "Helados de palo",
    "SIMPLE",
    150,
    false,
    { popsicle: 1, napkin: 1 },
    "helados-de-palo",
  ],
  [
    "Cafetería",
    "Sánduche",
    "SIMPLE",
    275,
    true,
    { bread: 1, cheese: 60, napkin: 1 },
    "sanduche",
  ],
  [
    "Postres",
    "Crepe",
    "SIMPLE",
    425,
    true,
    { batter: 120, strawberry: 60, chocolate: 20, napkin: 1 },
    "crepe",
  ],
  [
    "Postres",
    "Waffle",
    "SIMPLE",
    425,
    true,
    { batter: 140, banana: 1, chocolate: 20, napkin: 1 },
    "waffle",
  ],
  [
    "Cafetería",
    "Desayuno",
    "SIMPLE",
    450,
    true,
    { bread: 1, cheese: 60, fruit: 100, coffee: 60, napkin: 1 },
    "desayuno",
  ],
  [
    "Cafetería",
    "Affogato",
    "SIMPLE",
    325,
    true,
    { vainilla: 80, coffee: 60, cup: 1 },
    "afogato",
  ],
  [
    "Cafetería",
    "Latte frío",
    "SIMPLE",
    300,
    true,
    { coffee: 60, milk: 180, ice: 80, cup: 1 },
    "late-frio",
  ],
] satisfies readonly [
  category: string,
  name: string,
  kind: (typeof products.$inferInsert)["kind"],
  priceCents: number,
  needsKitchen: boolean,
  recipe: Partial<Record<keyof typeof ingredients, number>>,
  slug?: string,
][];

const demoPromotions = [
  {
    title: "Sabores de demostración",
    body: "Prueba el catálogo de ejemplo con mora, naranjilla y guanábana.",
    imageUrl: fallbackImageUrl,
    active: true,
  },
  {
    title: "Favoritos de demostración",
    body: "Explora la Copa Frisky y la ensalada de frutas del catálogo de ejemplo.",
    imageUrl: fallbackImageUrl,
    active: true,
  },
];

function findId(ids: ReadonlyMap<string, number>, name: string) {
  const id = ids.get(name);
  if (id === undefined)
    throw new Error(`Falta el dato de demostración: ${name}.`);
  return id;
}

function productKey(categoryId: number, name: string) {
  return `${categoryId}\0${name}`;
}

function resolveImageUrl(
  imageMap: Readonly<Record<string, string>>,
  slug?: string,
) {
  const mapped = slug ? imageMap[slug]?.trim() : undefined;
  return mapped || fallbackImageUrl;
}

function getLocalFileName(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const path = url.protocol === "file:" ? decodeURIComponent(url.pathname) : "";
  const isLocalFile =
    url.protocol === "file:" &&
    !url.hostname &&
    !path.startsWith("//") &&
    !path.includes("\\") &&
    !path.endsWith("/:memory:") &&
    url.searchParams.get("mode") !== "memory";
  return isLocalFile ? posix.basename(path) : undefined;
}

async function prepareMissingUsers(
  existingUsernames: ReadonlySet<string>,
  localFileName: string | undefined,
) {
  const missing = accounts.filter(
    ([username]) => !existingUsernames.has(username),
  );
  if (!missing.length) return [];

  const passwords = missing.map(([username, , variable]) => {
    const password =
      process.env[variable] ??
      (localFileName ? `${username}-${localFileName}` : undefined);
    if (!password?.trim() || password.length > 1024) {
      throw new SeedPasswordError(
        `Define ${variable} con una contraseña válida.`,
      );
    }
    return password;
  });

  return Promise.all(
    missing.map(async ([username, role], index) => ({
      username,
      role,
      active: true,
      passwordHash: await hashPassword(passwords[index]),
    })),
  );
}

export async function seedDemo(
  imageMap: Readonly<Record<string, string>> = defaultProductImages,
) {
  const localFileName = getLocalFileName(getDatabaseCredentials().url);
  const database = await createDatabase();

  try {
    const existingUsers = await database
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(
        inArray(
          users.username,
          accounts.map(([username]) => username),
        ),
      );
    const newUsers = await prepareMissingUsers(
      new Set(existingUsers.map(({ username }) => username)),
      localFileName,
    );

    await database.transaction(async (tx) => {
      const insertedUsers = newUsers.length
        ? await tx
            .insert(users)
            .values(newUsers)
            .onConflictDoNothing()
            .returning({ id: users.id, username: users.username })
        : [];
      const adminId =
        existingUsers.find(({ username }) => username === "admin")?.id ??
        insertedUsers.find(({ username }) => username === "admin")?.id ??
        (
          await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.username, "admin"))
        )[0]?.id;
      if (adminId === undefined) {
        throw new Error("Falta el usuario administrador de demostración.");
      }

      const categoryNames = [...new Set(catalog.map(([name]) => name))];
      const newCategories = await tx
        .insert(categories)
        .values(categoryNames.map((name) => ({ name })))
        .onConflictDoNothing()
        .returning({ id: categories.id, name: categories.name });
      const categoryRows =
        newCategories.length === categoryNames.length
          ? newCategories
          : await tx
              .select({ id: categories.id, name: categories.name })
              .from(categories)
              .where(inArray(categories.name, categoryNames));
      const categoryIds = new Map(
        categoryRows.map(({ name, id }) => [name, id]),
      );

      const supplyRows = Object.values(ingredients).map(
        ([name, unit, stockQty, minQty]) => ({ name, unit, stockQty, minQty }),
      );
      const newSupplies = await tx
        .insert(supplies)
        .values(supplyRows)
        .onConflictDoNothing()
        .returning({
          id: supplies.id,
          name: supplies.name,
          stockQty: supplies.stockQty,
        });
      if (newSupplies.length) {
        const createdAt = new Date();
        await tx.insert(stockMovements).values(
          newSupplies.map(({ id, stockQty }) => ({
            supplyId: id,
            actorId: adminId,
            kind: "RECEIPT" as const,
            deltaQty: stockQty,
            createdAt,
          })),
        );
      }
      const allSupplies =
        newSupplies.length === supplyRows.length
          ? newSupplies
          : await tx
              .select({ id: supplies.id, name: supplies.name })
              .from(supplies)
              .where(
                inArray(
                  supplies.name,
                  supplyRows.map(({ name }) => name),
                ),
              );
      const supplyIds = new Map(allSupplies.map(({ name, id }) => [name, id]));

      const currentProducts = await tx
        .select({
          id: products.id,
          categoryId: products.categoryId,
          name: products.name,
          imageUrl: products.imageUrl,
        })
        .from(products)
        .where(inArray(products.categoryId, [...categoryIds.values()]));
      const existingByKey = new Map(
        currentProducts.map((row) => [
          productKey(row.categoryId, row.name),
          row,
        ]),
      );

      const missingProducts: (typeof catalog)[number][] = [];
      const imageUpdates: { id: number; imageUrl: string }[] = [];
      for (const item of catalog) {
        const [category, name, , , , , slug] = item;
        const targetImageUrl = resolveImageUrl(imageMap, slug);
        const existing = existingByKey.get(
          productKey(findId(categoryIds, category), name),
        );
        if (!existing) {
          missingProducts.push(item);
        } else if (existing.imageUrl !== targetImageUrl) {
          imageUpdates.push({ id: existing.id, imageUrl: targetImageUrl });
        }
      }

      if (missingProducts.length) {
        const newProducts = await tx
          .insert(products)
          .values(
            missingProducts.map(
              ([category, name, kind, priceCents, needsKitchen, , slug]) => ({
                categoryId: findId(categoryIds, category),
                name,
                kind,
                priceCents,
                imageUrl: resolveImageUrl(imageMap, slug),
                active: true,
                needsKitchen,
              }),
            ),
          )
          .returning({
            id: products.id,
            categoryId: products.categoryId,
            name: products.name,
            imageUrl: products.imageUrl,
          });
        const newProductIds = new Map(
          newProducts.map(({ categoryId, name, id }) => [
            productKey(categoryId, name),
            id,
          ]),
        );
        const recipes = missingProducts.flatMap(
          ([category, name, , , , recipe]) =>
            Object.entries(recipe).map(([key, qty]) => ({
              productId: findId(
                newProductIds,
                productKey(findId(categoryIds, category), name),
              ),
              supplyId: findId(
                supplyIds,
                ingredients[key as keyof typeof ingredients][0],
              ),
              qty,
            })),
        );
        await tx.insert(recipeItems).values(recipes);
        currentProducts.push(...newProducts);
      }

      if (imageUpdates.length) {
        const cases = sql.join(
          imageUpdates.map(
            ({ id, imageUrl }) => sql`when ${id} then ${imageUrl}`,
          ),
          sql` `,
        );
        await tx
          .update(products)
          .set({ imageUrl: sql`case ${products.id} ${cases} end` })
          .where(
            inArray(
              products.id,
              imageUpdates.map(({ id }) => id),
            ),
          );
      }

      await tx
        .insert(customers)
        .values([
          { demoCode: "DEMO-001", displayName: "Cliente de demostración 1" },
          { demoCode: "DEMO-002", displayName: "Cliente de demostración 2" },
        ])
        .onConflictDoNothing();

      const promotionRows = await tx
        .select({ title: promotions.title })
        .from(promotions)
        .where(
          inArray(
            promotions.title,
            demoPromotions.map(({ title }) => title),
          ),
        );
      const missingPromotions = demoPromotions.filter(
        ({ title }) => !promotionRows.some((row) => row.title === title),
      );
      if (missingPromotions.length) {
        await tx.insert(promotions).values(missingPromotions);
      }

      await tx
        .update(settings)
        .set({
          shopName: "La Rosinelda",
          about:
            "Helados de fruta natural y de paila en Ibarra. Desde 1988, el placer de saborear.",
          contactText: formatContact({
            phone: "(06) 264-0108",
            address: "Yacucalle, Ibarra",
            hours: "Todos los días, 9:00 a 19:00",
            note: "",
          }),
          maxFlavorScoops: 3,
          maxToppings: 2,
          rewardProductId: currentProducts.find(
            (row) =>
              row.categoryId === categoryIds.get("Copas") &&
              row.name === rewardName,
          )?.id,
        })
        .where(
          and(
            eq(settings.id, 1),
            eq(settings.about, ""),
            eq(settings.contactText, ""),
          ),
        );
    });
  } finally {
    database.$client.close();
  }
}
