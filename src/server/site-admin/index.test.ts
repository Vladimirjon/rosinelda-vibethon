import { mkdtemp, rm } from "node:fs/promises";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { createDatabase } from "../db/client";
import * as schema from "../db/schema";
import {
  createPromotionRecord,
  readSiteAdminData,
  saveSiteSettingsRecord,
  setPromotionActiveRecord,
  updatePromotionRecord,
  validatePromotion,
  validateSiteSettings,
} from ".";

let folder: string;
let db: Awaited<ReturnType<typeof createDatabase>>;

beforeEach(async () => {
  folder = await mkdtemp("node_modules/.site-admin-test-");
  const client = createClient({ url: `file:./${folder}/site-admin.db` });
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  // La migración ya crea la fila de configuración.
  await db.update(schema.settings).set({
    vatBps: 1500,
    shopName: "Local de prueba",
    about: "Presentación inicial",
  });
});

afterEach(async () => {
  db?.$client.close();
  if (folder) {
    await rm(folder, { recursive: true, force: true }).catch((error) => {
      if (error.code !== "EBUSY" && error.code !== "EPERM") throw error;
    });
  }
});

test("valida el rango de IVA y el horario", () => {
  const values = {
    shopName: "Local",
    about: "",
    phone: "",
    address: "",
    hours: "Por las tardes",
    note: "",
    vatRate: "100,01",
  };
  const validation = validateSiteSettings(values);
  expect(validation.ok).toBe(false);
  if (!validation.ok) {
    expect(validation.fieldErrors).toMatchObject({
      hours: expect.any(String),
      vatRate: expect.any(String),
    });
  }
  expect(
    validateSiteSettings({ ...values, hours: "", vatRate: "15,25" }),
  ).toMatchObject({
    ok: true,
    data: { vatBps: 1525 },
  });
});

test("rechaza el título vacío de una promoción", () => {
  expect(validatePromotion({ title: " ", body: "Texto" })).toMatchObject({
    ok: false,
    fieldErrors: { title: expect.any(String) },
  });
});

test("guarda los datos y las promociones sin alterar la imagen", async () => {
  const settings = validateSiteSettings({
    shopName: "La Rosinelda",
    about: "Helados artesanales",
    phone: "062640108",
    address: "Ibarra",
    hours: "Todos los días, 9:00 a 19:00",
    note: "Entrega a domicilio",
    vatRate: "15",
  });
  expect(settings.ok).toBe(true);
  if (!settings.ok) return;

  expect(await saveSiteSettingsRecord(settings.data, db)).toBe(true);
  const promotionId = await createPromotionRecord(
    { title: "Oferta", body: "Dos por uno" },
    db,
  );
  const created = await db
    .select()
    .from(schema.promotions)
    .where(eq(schema.promotions.id, promotionId))
    .get();
  expect(created).toMatchObject({
    imageUrl: null,
    active: true,
    startsAt: null,
    endsAt: null,
  });

  const imageUrl = "https://example.test/promo.webp";
  await db
    .update(schema.promotions)
    .set({ imageUrl, startsAt: new Date("2026-01-01T00:00:00.000Z") })
    .where(eq(schema.promotions.id, promotionId));
  expect(
    await updatePromotionRecord(
      promotionId,
      { title: "Oferta actualizada", body: "Texto nuevo" },
      db,
    ),
  ).toBe(true);
  expect(await setPromotionActiveRecord(promotionId, false, db)).toBe(true);

  const saved = await readSiteAdminData(db);
  expect(saved.settings).toMatchObject({
    shopName: "La Rosinelda",
    about: "Helados artesanales",
    phone: "062640108",
    address: "Ibarra",
    hours: "Todos los días, 9:00 a 19:00",
    note: "Entrega a domicilio",
    vatRate: "15",
  });
  expect(saved.promotions).toEqual([
    {
      id: promotionId,
      title: "Oferta actualizada",
      body: "Texto nuevo",
      active: false,
    },
  ]);
  const edited = await db
    .select()
    .from(schema.promotions)
    .where(eq(schema.promotions.id, promotionId))
    .get();
  expect(edited?.imageUrl).toBe(imageUrl);
  expect(edited?.startsAt).toEqual(new Date("2026-01-01T00:00:00.000Z"));
});

test("rechaza un teléfono sin números", () => {
  const validation = validateSiteSettings({
    shopName: "Local",
    about: "",
    phone: "sin número",
    address: "",
    hours: "",
    note: "",
    vatRate: "15",
  });
  expect(validation).toMatchObject({
    ok: false,
    fieldErrors: { phone: expect.any(String) },
  });
});
