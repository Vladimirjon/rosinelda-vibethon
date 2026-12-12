import { randomUUID } from "node:crypto";
import { access, mkdtemp, rm } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test, vi } from "vitest";
import { verifyPassword } from "../auth/password";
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
import { seedDemo } from "./seed";

test("carga una base migrada y conserva cantidades y stock al repetir", async () => {
  const folder = await mkdtemp("local.db-seed-");
  const cashierPassword = randomUUID();
  vi.stubEnv("TURSO_DATABASE_URL", `file:./${folder}/demo.db`);
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
  vi.stubEnv("SEED_ADMIN_PASSWORD", undefined);
  vi.stubEnv("SEED_CASHIER_PASSWORD", cashierPassword);

  try {
    const db = await database.createDatabase();
    try {
      await migrate(db, { migrationsFolder: "drizzle" });
      await seedDemo();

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
      expect(await counts()).toEqual([6, 15, 13, 21, 2, 2, 1, 2, 13]);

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
      expect(config.about).toContain("demostración");
      expect(catalog.map(({ name }) => name)).toEqual(
        expect.arrayContaining(["Copa Frisky", "Ensalada de frutas"]),
      );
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
      await seedDemo();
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
}, 30_000);

test("exige ambas contraseñas remotas antes de abrir una conexión", async () => {
  const connect = vi
    .spyOn(database, "createDatabase")
    .mockRejectedValue(
      new Error("La prueba solo verifica la validación previa."),
    );
  vi.stubEnv("TURSO_DATABASE_URL", "libsql://demo.invalid");
  vi.stubEnv("SEED_ADMIN_PASSWORD", undefined);
  vi.stubEnv("SEED_CASHIER_PASSWORD", randomUUID());
  try {
    await expect(seedDemo()).rejects.toThrow("SEED_ADMIN_PASSWORD");
    vi.stubEnv("SEED_ADMIN_PASSWORD", randomUUID());
    vi.stubEnv("SEED_CASHIER_PASSWORD", undefined);
    await expect(seedDemo()).rejects.toThrow("SEED_CASHIER_PASSWORD");
    expect(connect).not.toHaveBeenCalled();
  } finally {
    connect.mockRestore();
    vi.unstubAllEnvs();
  }
});
