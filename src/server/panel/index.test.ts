import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { createDatabase } from "../db/client";
import * as schema from "../db/schema";
import { readPanelData } from ".";

const {
  categories,
  invoices,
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
}: {
  issuedAt: Date;
  method?: "CASH" | "CARD" | "TRANSFER";
  totalCents: number;
  voidAt?: Date;
}) {
  const orderId = randomUUID();
  const paymentId = randomUUID();
  await db.insert(orders).values({
    id: orderId,
    cashierId: 1,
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
  await db.insert(orderItems).values({
    orderId,
    productId: 1,
    qty: 1,
    nameSnapshot: "Producto de prueba",
    priceCentsSnapshot: totalCents,
    discountCents: 0,
    isReward: false,
  });
  await db.insert(invoices).values({
    number: ++invoiceNumber,
    orderId,
    paymentId,
    issuedAt,
    issuerName: "Local de prueba",
    issuerDemoRuc: "0000000000000",
    buyerName: "Consumidor final",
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

test("el promedio del ticket es cero sin ventas", async () => {
  const report = await readPanelData(
    "hoy",
    new Date("2026-02-02T16:00:00.000Z"),
    db,
  );
  expect(report.averageTicketCents).toBe(0);
});
