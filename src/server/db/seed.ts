import { posix } from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { hashPassword } from "../auth/password";
import { createDatabase } from "./client";
import { getDatabaseCredentials } from "./config";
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

const imageUrl = "/demo/marcador.svg";
const rewardName = "Copa de mora";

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
  ],
  [
    "Favoritos",
    "Copa Frisky",
    "SIMPLE",
    375,
    true,
    { mora: 80, guanabana: 80, fruit: 60, cup: 1, chocolate: 15 },
  ],
] satisfies readonly [
  category: string,
  name: string,
  kind: (typeof products.$inferInsert)["kind"],
  priceCents: number,
  needsKitchen: boolean,
  recipe: Partial<Record<keyof typeof ingredients, number>>,
][];

const demoPromotions = [
  {
    title: "Sabores de demostración",
    body: "Prueba el catálogo de ejemplo con mora, naranjilla y guanábana.",
    imageUrl,
    active: true,
  },
  {
    title: "Favoritos de demostración",
    body: "Explora la Copa Frisky y la ensalada de frutas del catálogo de ejemplo.",
    imageUrl,
    active: true,
  },
];

function findId(ids: ReadonlyMap<string, number>, name: string) {
  const id = ids.get(name);
  if (id === undefined)
    throw new Error(`Falta el dato de demostración: ${name}.`);
  return id;
}

export async function seedDemo() {
  const url = new URL(getDatabaseCredentials().url);
  const path = url.protocol === "file:" ? decodeURIComponent(url.pathname) : "";
  const isLocalFile =
    url.protocol === "file:" &&
    !url.hostname &&
    !path.startsWith("//") &&
    !path.includes("\\") &&
    !path.endsWith("/:memory:") &&
    url.searchParams.get("mode") !== "memory";

  const accounts = [
    ["admin", "ADMIN", "SEED_ADMIN_PASSWORD"],
    ["cajero", "CASHIER", "SEED_CASHIER_PASSWORD"],
  ] as const;
  const passwords = accounts.map(([username, , variable]) => {
    const password =
      process.env[variable] ??
      (isLocalFile ? `${username}-${posix.basename(path)}` : undefined);
    if (!password?.trim() || password.length > 1024) {
      throw new SeedPasswordError(
        `Define ${variable} con una contraseña válida.`,
      );
    }
    return password;
  });
  const demoUsers = await Promise.all(
    accounts.map(async ([username, role], index) => ({
      username,
      role,
      active: true,
      passwordHash: await hashPassword(passwords[index]),
    })),
  );

  const database = await createDatabase();
  try {
    await database.transaction(async (tx) => {
      await tx.insert(users).values(demoUsers).onConflictDoNothing();
      const [admin] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, demoUsers[0].username));

      const categoryNames = [...new Set(catalog.map(([name]) => name))];
      await tx
        .insert(categories)
        .values(categoryNames.map((name) => ({ name })))
        .onConflictDoNothing();
      const categoryRows = await tx
        .select()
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
        .returning();
      if (newSupplies.length) {
        const createdAt = new Date();
        await tx.insert(stockMovements).values(
          newSupplies.map(({ id, stockQty }) => ({
            supplyId: id,
            actorId: admin.id,
            kind: "RECEIPT" as const,
            deltaQty: stockQty,
            createdAt,
          })),
        );
      }
      const supplyNames = supplyRows.map(({ name }) => name);
      const supplyIds = new Map(
        (
          await tx
            .select()
            .from(supplies)
            .where(inArray(supplies.name, supplyNames))
        ).map(({ name, id }) => [name, id]),
      );

      const currentProducts = await tx
        .select()
        .from(products)
        .where(inArray(products.categoryId, [...categoryIds.values()]));
      const missingProducts = catalog.filter(
        ([category, name]) =>
          !currentProducts.some(
            (row) =>
              row.categoryId === categoryIds.get(category) && row.name === name,
          ),
      );
      if (missingProducts.length) {
        const newProducts = await tx
          .insert(products)
          .values(
            missingProducts.map(
              ([category, name, kind, priceCents, needsKitchen]) => ({
                categoryId: findId(categoryIds, category),
                name,
                kind,
                priceCents,
                imageUrl,
                active: true,
                needsKitchen,
              }),
            ),
          )
          .returning();
        const productIds = new Map(
          newProducts.map(({ name, id }) => [name, id]),
        );
        const recipes = missingProducts.flatMap(([, name, , , , recipe]) =>
          Object.entries(recipe).map(([key, qty]) => ({
            productId: findId(productIds, name),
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

      await tx
        .insert(customers)
        .values([
          { demoCode: "DEMO-001", displayName: "Cliente de demostración 1" },
          { demoCode: "DEMO-002", displayName: "Cliente de demostración 2" },
        ])
        .onConflictDoNothing();

      const promotionTitles = demoPromotions.map(({ title }) => title);
      const promotionRows = await tx
        .select({ title: promotions.title })
        .from(promotions)
        .where(inArray(promotions.title, promotionTitles));
      const missingPromotions = demoPromotions.filter(
        ({ title }) => !promotionRows.some((row) => row.title === title),
      );
      if (missingPromotions.length) {
        await tx.insert(promotions).values(missingPromotions);
      }

      await tx
        .update(settings)
        .set({
          shopName: "La Rosinelda (demostración)",
          about: "Catálogo, precios e inventario de demostración.",
          contactText: "Contacto de demostración pendiente de configuración.",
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
