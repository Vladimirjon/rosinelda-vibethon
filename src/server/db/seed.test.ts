import { randomUUID } from "node:crypto";
import { access, mkdtemp, rm } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test, vi } from "vitest";
import { verifyPassword } from "../auth/password";
import { parseContact } from "../site/contact";
import * as database from "./client";
import {
  categories,
  customers,
  orders,
  products,
  promotions,
  recipeItems,
  settings,
  stockMovements,
  supplies,
  users,
} from "./schema";
import { SeedPasswordError, seedDemo } from "./seed";

const realProductNames = [
  "Ensalada de frutas",
  "Copa Frisky",
  "Copa Rosinelda",
  "Copa tropical",
  "Copa amor",
  "Copa mix",
  "Copa payaso",
  "Banana split",
  "Fresas con crema",
  "Duraznos con crema",
  "Frozen de sabores",
  "Granizado de sabores",
  "Granizado natural",
  "Helados de palo",
  "Sánduche",
  "Crepe",
  "Waffle",
  "Desayuno",
  "Affogato",
  "Latte frío",
];

async function withTempDatabase(
  run: (
    db: Awaited<ReturnType<typeof database.createDatabase>>,
    dbUrl: string,
  ) => Promise<void>,
) {
  const folder = await mkdtemp("local.db-seed-");
  const dbUrl = `file:./${folder}/demo.db`;
  vi.stubEnv("TURSO_DATABASE_URL", dbUrl);
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
  try {
    const db = await database.createDatabase();
    try {
      await migrate(db, { migrationsFolder: "drizzle" });
      await run(db, dbUrl);
    } finally {
      db.$client.close();
    }
  } finally {
    vi.unstubAllEnvs();
    // Windows puede retener el archivo unos instantes después de cerrar la base.
    await rm(folder, { recursive: true, force: true, maxRetries: 3 }).catch(
      () => {},
    );
  }
}

test("carga una base vacía y conserva cantidades y stock al repetir", async () => {
  const cashierPassword = randomUUID();
  vi.stubEnv("SEED_ADMIN_PASSWORD", undefined);
  vi.stubEnv("SEED_CASHIER_PASSWORD", cashierPassword);

  await withTempDatabase(async (db) => {
    await seedDemo({});

    const counts = () =>
      Promise.all(
        [
          categories,
          products,
          supplies,
          recipeItems,
          customers,
          promotions,
          settings,
          users,
          stockMovements,
        ].map((table) => db.$count(table)),
      );
    expect(await counts()).toEqual([9, 33, 25, 92, 2, 2, 1, 2, 25]);

    const catalog = await db.select().from(products);
    const recipes = await db.select().from(recipeItems);
    for (const product of catalog.filter(({ active }) => active)) {
      expect(recipes.some(({ productId }) => productId === product.id)).toBe(
        true,
      );
      expect(product.priceCents).toBeGreaterThan(0);
    }
    const [config] = await db.select().from(settings);
    expect(config).toMatchObject({
      vatBps: 1500,
      rewardProductId: expect.any(Number),
    });
    expect(config.about).toContain("1988");
    expect(parseContact(config.contactText).hours).toContain("9:00 a 19:00");
    expect(catalog.map(({ name }) => name)).toEqual(
      expect.arrayContaining(realProductNames),
    );
    expect(
      catalog.find(({ name }) => name === "Helados de palo")?.needsKitchen,
    ).toBe(false);
    expect(
      catalog.find(({ name }) => name === "Copa Rosinelda")?.needsKitchen,
    ).toBe(true);

    const promo = await db.select().from(promotions);
    const imageUrls = new Set(
      [...catalog, ...promo].map(({ imageUrl }) => imageUrl),
    );
    for (const imageUrl of imageUrls) {
      expect(imageUrl).toMatch(/^\/demo\//);
      await expect(access(`public${imageUrl}`)).resolves.toBeUndefined();
    }

    const [admin, cashier] = await db
      .select()
      .from(users)
      .orderBy(users.username);
    expect(admin).toMatchObject({
      username: "admin",
      role: "ADMIN",
      active: true,
    });
    expect(cashier).toMatchObject({
      username: "cajero",
      role: "CASHIER",
      active: true,
    });
    await expect(
      verifyPassword(`${admin.username}-demo.db`, admin.passwordHash),
    ).resolves.toBe(true);
    await expect(
      verifyPassword(cashierPassword, cashier.passwordHash),
    ).resolves.toBe(true);

    const [supply] = await db.select().from(supplies).orderBy(supplies.id);
    const orderId = randomUUID();
    const createdAt = new Date();
    await db.transaction(async (tx) => {
      await tx.insert(orders).values({
        id: orderId,
        cashierId: cashier.id,
        revision: 0,
        createdAt,
      });
      await tx
        .update(supplies)
        .set({ stockQty: sql`${supplies.stockQty} - 80` })
        .where(eq(supplies.id, supply.id));
      await tx.insert(stockMovements).values({
        supplyId: supply.id,
        orderId,
        actorId: cashier.id,
        kind: "SALE",
        deltaQty: -80,
        createdAt,
      });
    });

    const before = await counts();
    await seedDemo({});
    expect(await counts()).toEqual(before);
    const [remaining] = await db
      .select()
      .from(supplies)
      .where(eq(supplies.id, supply.id));
    expect(remaining.stockQty).toBe(supply.stockQty - 80);
    expect(await db.select().from(users).orderBy(users.username)).toEqual([
      admin,
      cashier,
    ]);
  });
}, 30_000);

test("actualiza image_url en filas existentes sin duplicar ni tocar stock", async () => {
  await withTempDatabase(async (db) => {
    await seedDemo({});

    const [supplyBefore] = await db
      .select()
      .from(supplies)
      .orderBy(supplies.id);
    await db
      .update(supplies)
      .set({ stockQty: supplyBefore.stockQty - 100 })
      .where(eq(supplies.id, supplyBefore.id));

    const [latte] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.name, "Latte frío"));
    await db.delete(recipeItems).where(eq(recipeItems.productId, latte.id));
    await db.delete(products).where(eq(products.id, latte.id));

    const updatedImages = {
      "copa-frisky":
        "https://demo.public.blob.vercel-storage.com/productos/copa-frisky.webp",
      "copa-rosinelda":
        "https://demo.public.blob.vercel-storage.com/productos/copa-rosinelda.webp",
      "late-frio":
        "https://demo.public.blob.vercel-storage.com/productos/late-frio.webp",
    };

    await seedDemo(updatedImages);

    expect(await db.$count(products)).toBe(33);
    expect(await db.$count(stockMovements)).toBe(25);

    const rows = await db.select().from(products);
    const byName = new Map(rows.map((row) => [row.name, row.imageUrl]));
    expect(byName.get("Copa Frisky")).toBe(updatedImages["copa-frisky"]);
    expect(byName.get("Copa Rosinelda")).toBe(updatedImages["copa-rosinelda"]);
    expect(byName.get("Latte frío")).toBe(updatedImages["late-frio"]);
    expect(byName.get("Ensalada de frutas")).toBe("/demo/marcador.svg");

    const [supplyAfter] = await db
      .select()
      .from(supplies)
      .where(eq(supplies.id, supplyBefore.id));
    expect(supplyAfter.stockQty).toBe(supplyBefore.stockQty - 100);
  });
}, 30_000);

test("exige contraseñas remotas solo al crear cuentas y corre sin ellas si ya existen", async () => {
  await withTempDatabase(async (db, dbUrl) => {
    const openLocal = database.createDatabase;
    const connect = vi
      .spyOn(database, "createDatabase")
      .mockImplementation(async () => {
        const previous = process.env.TURSO_DATABASE_URL;
        process.env.TURSO_DATABASE_URL = dbUrl;
        try {
          return await openLocal();
        } finally {
          process.env.TURSO_DATABASE_URL = previous;
        }
      });

    try {
      vi.stubEnv("TURSO_DATABASE_URL", "libsql://demo.invalid");
      vi.stubEnv("SEED_ADMIN_PASSWORD", undefined);
      vi.stubEnv("SEED_CASHIER_PASSWORD", randomUUID());
      await expect(seedDemo()).rejects.toThrow(SeedPasswordError);
      await expect(seedDemo()).rejects.toThrow("SEED_ADMIN_PASSWORD");

      vi.stubEnv("SEED_ADMIN_PASSWORD", randomUUID());
      vi.stubEnv("SEED_CASHIER_PASSWORD", undefined);
      await expect(seedDemo()).rejects.toThrow("SEED_CASHIER_PASSWORD");

      vi.stubEnv("SEED_CASHIER_PASSWORD", randomUUID());
      await seedDemo();
      expect(await db.$count(users)).toBe(2);

      vi.stubEnv("SEED_ADMIN_PASSWORD", undefined);
      vi.stubEnv("SEED_CASHIER_PASSWORD", undefined);
      await expect(seedDemo()).resolves.toBeUndefined();
      expect(await db.$count(products)).toBe(33);
    } finally {
      connect.mockRestore();
    }
  });
}, 30_000);
