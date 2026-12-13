import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { createDatabase } from "../db/client";
import * as schema from "../db/schema";
import { formatRestockLabel } from "../inventory/meta";
import { invoiceFilters, listInvoices, readCashierToday } from "../invoices";
import { readFlavorOfDay, readPanelData } from ".";

const {
  categories,
  invoices,
  orderItemOptions,
  orderItems,
  orders,
  payments,
  products,
  supplies,
  users,
} = schema;

let folder: string;
let db: Awaited<ReturnType<typeof createDatabase>>;
let invoiceNumber: number;

async function addInvoice({
  issuedAt,
  method = "CASH",
  totalCents,
  voidAt,
  buyerName = "Consumidor final",
  cashierId = 1,
  productId = 1,
  qty = 1,
}: {
  issuedAt: Date;
  method?: "CASH" | "CARD" | "TRANSFER";
  totalCents: number;
  voidAt?: Date;
  buyerName?: string;
  cashierId?: number;
  productId?: number;
  qty?: number;
}) {
  const orderId = randomUUID();
  const paymentId = randomUUID();
  await db.insert(orders).values({
    id: orderId,
    cashierId,
    revision: 0,
    createdAt: issuedAt,
  });
  await db.insert(payments).values({
    id: paymentId,
    orderId,
    actorId: 1,
    requestHash: randomUUID(),
    method,
    status: "APPROVED",
    amountCents: totalCents,
    cashReceivedCents: method === "CASH" ? totalCents : null,
    transferDemoRef: method === "TRANSFER" ? "DEMO" : null,
    createdAt: issuedAt,
  });
  const [item] = await db
    .insert(orderItems)
    .values({
      orderId,
      productId,
      qty,
      nameSnapshot: "Producto de prueba",
      priceCentsSnapshot: totalCents,
      discountCents: 0,
      isReward: false,
    })
    .returning({ id: orderItems.id });
  await db.insert(invoices).values({
    number: ++invoiceNumber,
    orderId,
    paymentId,
    issuedAt,
    issuerName: "Local de prueba",
    issuerDemoRuc: "0000000000000",
    buyerName,
    vatBps: 0,
    discountCents: 0,
    subtotalCents: totalCents,
    vatCents: 0,
    totalCents,
    pointsDelta: 0,
    qrToken: randomUUID(),
    voidAt: voidAt ?? null,
    voidBy: voidAt ? 1 : null,
    voidReason: voidAt ? "Prueba anulada" : null,
  });
  return item.id;
}

beforeEach(async () => {
  invoiceNumber = 0;
  folder = await mkdtemp("node_modules/.panel-test-");
  const client = createClient({ url: `file:./${folder}/panel.db` });
  await client.execute("PRAGMA foreign_keys = ON");
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  await db.insert(users).values({
    id: 1,
    username: "admin",
    passwordHash: "prueba",
    role: "ADMIN",
    active: true,
  });
  await db.insert(categories).values({ id: 1, name: "Prueba" });
  await db.insert(products).values({
    id: 1,
    categoryId: 1,
    name: "Producto de prueba",
    kind: "SIMPLE",
    priceCents: 100,
    imageUrl: "/prueba.webp",
    active: true,
    needsKitchen: false,
  });
  await db.insert(supplies).values({
    name: "Leche",
    unit: "ML",
    stockQty: 2,
    minQty: 3,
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

test("excluye las facturas anuladas de las cifras", async () => {
  const now = new Date("2026-02-02T16:00:00.000Z");
  await addInvoice({ issuedAt: now, totalCents: 500 });
  await addInvoice({
    issuedAt: now,
    totalCents: 900,
    voidAt: new Date("2026-02-02T17:00:00.000Z"),
  });

  const report = await readPanelData("hoy", now, db);
  expect(report).toMatchObject({
    totalCents: 500,
    invoiceCount: 1,
    averageTicketCents: 500,
  });
});

test("incluye una venta de las 23:30 de Guayaquil en su día", async () => {
  const now = new Date("2026-02-02T04:45:00.000Z");
  await addInvoice({
    issuedAt: new Date("2026-02-02T04:30:00.000Z"),
    totalCents: 250,
  });
  await addInvoice({
    issuedAt: new Date("2026-02-01T04:30:00.000Z"),
    totalCents: 400,
  });

  const report = await readPanelData("hoy", now, db);
  expect(report.totalCents).toBe(250);
  expect(report.invoiceCount).toBe(1);
});

test("los importes por forma de pago suman el total", async () => {
  const now = new Date("2026-02-02T16:00:00.000Z");
  await addInvoice({ issuedAt: now, method: "CASH", totalCents: 100 });
  await addInvoice({ issuedAt: now, method: "CARD", totalCents: 200 });
  await addInvoice({ issuedAt: now, method: "TRANSFER", totalCents: 300 });

  const report = await readPanelData("hoy", now, db);
  expect(report.totalCents).toBe(600);
  expect(
    report.payments.reduce((sum, payment) => sum + payment.amountCents, 0),
  ).toBe(report.totalCents);
});

test("las barras cuentan ventas vigentes por hora local y ambas formas de vender un sabor", async () => {
  const now = new Date("2026-02-02T05:25:00.000Z");
  await db.insert(products).values({
    id: 2,
    categoryId: 1,
    name: "Mora",
    kind: "FLAVOR",
    priceCents: 100,
    imageUrl: "/mora.webp",
    active: true,
    needsKitchen: true,
  });
  await addInvoice({ issuedAt: now, totalCents: 200, productId: 2, qty: 2 });
  const itemId = await addInvoice({ issuedAt: now, totalCents: 300, qty: 3 });
  await db.insert(orderItemOptions).values({
    orderItemId: itemId,
    productId: 2,
    qtyPerUnit: 2,
    nameSnapshot: "Mora",
    priceCentsSnapshot: 0,
  });
  await addInvoice({
    issuedAt: now,
    totalCents: 100,
    voidAt: now,
    productId: 2,
    qty: 50,
  });
  await addInvoice({
    issuedAt: new Date("2026-02-02T04:59:59.999Z"),
    totalCents: 100,
    productId: 2,
    qty: 50,
  });

  const report = await readPanelData("hoy", now, db);
  expect(report.hours[0]).toEqual({ hour: 0, count: 2 });
  expect(report.hours.reduce((total, { count }) => total + count, 0)).toBe(
    report.invoiceCount,
  );
  expect(report.flavors).toEqual([{ id: 2, name: "Mora", units: 8 }]);
  expect(
    report.lowSupplies.map(({ stockQty, minQty, unit }) =>
      formatRestockLabel(stockQty, minQty, unit),
    ),
  ).toEqual(["Reponer 1 ml"]);
});

test("el helado del día incluye el inicio exacto de la ventana de siete días", async () => {
  const now = new Date("2026-02-08T16:00:00.000Z");
  await db.update(products).set({ kind: "FLAVOR" }).where(eq(products.id, 1));
  await addInvoice({
    issuedAt: new Date("2026-02-01T15:59:59.999Z"),
    totalCents: 100,
    qty: 50,
  });
  await addInvoice({ issuedAt: now, totalCents: 100, voidAt: now });
  await addInvoice({
    issuedAt: new Date("2026-02-08T16:00:00.001Z"),
    totalCents: 100,
  });
  await expect(readFlavorOfDay(now, db)).resolves.toBeUndefined();
  await addInvoice({
    issuedAt: new Date("2026-02-01T16:00:00.000Z"),
    totalCents: 100,
    qty: 2,
  });
  await expect(readFlavorOfDay(now, db)).resolves.toMatchObject({
    id: 1,
    units: 2,
  });
  await db.update(products).set({ active: false }).where(eq(products.id, 1));
  await expect(readFlavorOfDay(now, db)).resolves.toBeUndefined();
});

test("el promedio del ticket es cero sin ventas", async () => {
  const report = await readPanelData(
    "hoy",
    new Date("2026-02-02T16:00:00.000Z"),
    db,
  );
  expect(report.averageTicketCents).toBe(0);
});

test("cuenta las opciones del helado armado y respeta el periodo de 7 días", async () => {
  const now = new Date("2026-02-08T16:00:00.000Z");
  await db.insert(products).values({
    id: 2,
    categoryId: 1,
    name: "Mora",
    kind: "FLAVOR",
    priceCents: 100,
    imageUrl: "/prueba.webp",
    active: true,
    needsKitchen: false,
  });
  await addInvoice({
    issuedAt: new Date("2026-02-02T16:00:00.000Z"),
    totalCents: 100,
  });
  const [item] = await db.select().from(orderItems);
  await db.insert(orderItemOptions).values({
    orderItemId: item.id,
    productId: 2,
    qtyPerUnit: 2,
    nameSnapshot: "Mora",
    priceCentsSnapshot: 100,
  });
  await addInvoice({
    issuedAt: new Date("2026-02-01T16:00:00.000Z"),
    totalCents: 900,
  });

  expect((await readPanelData("hoy", now, db)).totalCents).toBe(0);
  const week = await readPanelData("7d", now, db);
  expect(week.totalCents).toBe(100);
  expect(week.products).toEqual([
    expect.objectContaining({ name: "Mora", units: 2, amountCents: 200 }),
    expect.objectContaining({ name: "Producto de prueba", units: 1 }),
  ]);
  expect(week.lowSupplies).toHaveLength(1);
});

test("filtra facturas por día local, estado, medio y cliente", async () => {
  const now = new Date("2026-12-13T03:00:00Z");
  await addInvoice({
    issuedAt: new Date("2026-12-12T04:59:59Z"),
    totalCents: 100,
    method: "TRANSFER",
    buyerName: "Cliente Alba",
  });
  await addInvoice({
    issuedAt: new Date("2026-12-12T05:00:00Z"),
    totalCents: 200,
    method: "TRANSFER",
    buyerName: "Cliente Alba",
  });
  await addInvoice({
    issuedAt: now,
    totalCents: 300,
    method: "TRANSFER",
    voidAt: now,
    buyerName: "Cliente Alba",
  });
  await addInvoice({
    issuedAt: now,
    totalCents: 400,
    buyerName: "Cliente Alba",
  });
  await addInvoice({ issuedAt: now, totalCents: 500, method: "TRANSFER" });
  await addInvoice({
    issuedAt: new Date("2026-12-13T05:00:00Z"),
    totalCents: 600,
    method: "TRANSFER",
    buyerName: "Cliente Alba",
  });

  const search = { q: "Alba", estado: "vigentes", medio: "TRANSFER" };
  for (const dates of [
    { periodo: "hoy" },
    { desde: "2026-12-12", hasta: "2026-12-12" },
  ]) {
    const result = await listInvoices(
      invoiceFilters({ ...search, ...dates }, now),
      db,
    );
    expect(result.rows.map(({ number }) => number)).toEqual([2]);
    expect(result).toMatchObject({ count: 1, totalCents: 200 });
  }
  const yesterday = await listInvoices(
    invoiceFilters({ ...search, periodo: "ayer" }, now),
    db,
  );
  expect(yesterday.rows.map(({ number }) => number)).toEqual([1]);
  const week = await listInvoices(
    invoiceFilters({ ...search, periodo: "7d" }, now),
    db,
  );
  expect(week.rows.map(({ number }) => number)).toEqual([2, 1]);
  expect(week).toMatchObject({ count: 2, totalCents: 300 });
  const voided = await listInvoices(
    invoiceFilters({ q: "#000003", estado: "anuladas" }, now),
    db,
  );
  expect(voided.rows.map(({ number }) => number)).toEqual([3]);
  expect(await listInvoices(invoiceFilters({ q: "%" }, now), db)).toEqual({
    rows: [],
    count: 0,
    totalCents: 0,
  });
  expect(
    invoiceFilters(
      { desde: "2026-02-30", q: ["una", "otra"], medio: "invalid" },
      now,
    ),
  ).toMatchObject({ q: "", desde: "", start: undefined, medio: undefined });
});

test("resume solo las facturas vigentes del cajero en el día local", async () => {
  const now = new Date("2026-12-13T03:00:00Z");
  await db.insert(users).values({
    id: 2,
    username: "otro",
    passwordHash: "prueba",
    role: "CASHIER",
    active: true,
  });
  await addInvoice({ issuedAt: now, totalCents: 400 });
  await addInvoice({ issuedAt: now, totalCents: 500, cashierId: 2 });
  await addInvoice({ issuedAt: now, totalCents: 600, voidAt: now });
  await addInvoice({
    issuedAt: new Date("2026-12-12T04:59:59Z"),
    totalCents: 700,
  });
  expect(await readCashierToday(db, 1, now)).toEqual({
    count: 1,
    totalCents: 400,
  });
});
