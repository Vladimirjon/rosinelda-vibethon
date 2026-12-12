import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { getDatabase } from "./client";
import {
  invoiceCounter,
  invoices,
  orders,
  payments,
  settings,
  users,
} from "./schema";

let database: Awaited<ReturnType<typeof getDatabase>>;
const orderId = randomUUID();
const otherOrderId = randomUUID();
const paymentId = randomUUID();
const otherPaymentId = randomUUID();
const now = new Date();
const payment = {
  id: paymentId,
  orderId,
  actorId: 1,
  requestHash: "prueba",
  method: "CASH",
  status: "APPROVED",
  amountCents: 115,
  cashReceivedCents: 115,
  createdAt: now,
} satisfies typeof payments.$inferInsert;
const invoice = {
  number: 1,
  orderId,
  paymentId,
  issuedAt: now,
  issuerName: "Local de prueba",
  issuerDemoRuc: "0000000000000",
  buyerName: "Consumidor final",
  vatBps: 1500,
  discountCents: 0,
  subtotalCents: 100,
  vatCents: 15,
  totalCents: 115,
  pointsDelta: 0,
  qrToken: "prueba",
} satisfies typeof invoices.$inferInsert;

beforeAll(async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");

  database = await getDatabase();
  await migrate(database, { migrationsFolder: "drizzle" });
  await migrate(database, { migrationsFolder: "drizzle" });
  await database.insert(users).values({
    id: 1,
    username: "cajero",
    passwordHash: "prueba",
    role: "CASHIER",
    active: true,
  });
  await database.insert(orders).values([
    { id: orderId, cashierId: 1, revision: 0, createdAt: now },
    { id: otherOrderId, cashierId: 1, revision: 0, createdAt: now },
  ]);
  await database.insert(payments).values([
    payment,
    {
      ...payment,
      id: randomUUID(),
      status: "REJECTED",
      rejectionCode: "prueba",
    },
    { ...payment, id: otherPaymentId, orderId: otherOrderId },
  ]);
  await database.insert(invoices).values(invoice);
});

afterAll(() => {
  database?.$client.close();
  vi.unstubAllEnvs();
});

test("activa las claves foráneas y aplica los datos iniciales una vez", async () => {
  await expect(database.get(sql`pragma foreign_keys`)).resolves.toEqual({
    foreign_keys: 1,
  });
  await expect(database.select().from(invoiceCounter)).resolves.toEqual([
    { id: 1, lastNumber: 0 },
  ]);
  await expect(database.select().from(settings)).resolves.toEqual([
    expect.objectContaining({ id: 1, vatBps: 1500 }),
  ]);
});

test.each([-1, 0.5])("rechaza el stock inválido %s", async (stock) => {
  await expect(
    database.$client.execute({
      sql: "insert into supplies (name, unit, stock_qty, min_qty) values ('Prueba', 'G', ?, 0)",
      args: [stock],
    }),
  ).rejects.toThrow(/CHECK constraint failed: supplies_stock_qty/);
});

test("rechaza un segundo pago aprobado del mismo pedido", async () => {
  await expect(
    database.insert(payments).values({ ...payment, id: randomUUID() }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("UNIQUE constraint failed: payments.order_id"),
  );
});

test("rechaza una segunda factura del mismo pedido", async () => {
  await expect(
    database
      .insert(invoices)
      .values({ ...invoice, number: 2, qrToken: "otra" }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("UNIQUE constraint failed: invoices.order_id"),
  );
});

test("rechaza una factura que enlaza un pago de otro pedido", async () => {
  await expect(
    database.insert(invoices).values({
      ...invoice,
      number: 2,
      orderId: otherOrderId,
      qrToken: "otra",
    }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("FOREIGN KEY constraint failed"),
  );
});

test("rechaza un total distinto de subtotal más IVA", async () => {
  await expect(
    database.insert(invoices).values({
      ...invoice,
      number: 2,
      orderId: otherOrderId,
      paymentId: otherPaymentId,
      qrToken: "otra",
      totalCents: 114,
    }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("CHECK constraint failed: invoices_total"),
  );
});

test("rechaza una clave foránea inexistente", async () => {
  await expect(
    database.insert(orders).values({
      id: randomUUID(),
      cashierId: 999,
      revision: 0,
      createdAt: now,
    }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("FOREIGN KEY constraint failed"),
  );
});

test.each([{ voidAt: now }, { voidAt: now, voidBy: 1, voidReason: " \t" }])(
  "rechaza una anulación incompleta o sin motivo",
  async (values) => {
    await expect(database.update(invoices).set(values)).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining("CHECK constraint failed: invoices_void"),
    );
  },
);
