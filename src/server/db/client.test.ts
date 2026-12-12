import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { getDatabase } from "./client";
import {
  categories,
  invoiceCounter,
  invoices,
  orderItems,
  orders,
  payments,
  products,
  settings,
  stockMovements,
  supplies,
  users,
} from "./schema";

let database: Awaited<ReturnType<typeof getDatabase>>;
const orderId = randomUUID();
const otherOrderId = randomUUID();
const paymentId = randomUUID();
const otherPaymentId = randomUUID();
const rejectedPaymentId = randomUUID();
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
const otherInvoice = {
  ...invoice,
  number: 2,
  orderId: otherOrderId,
  paymentId: otherPaymentId,
  qrToken: "otra",
};

async function applySql(file: string | URL) {
  const contents = await readFile(file, "utf8");
  for (const statement of contents.split("--> statement-breakpoint")) {
    if (statement.trim()) {
      await database.$client.execute(statement);
    }
  }
}

beforeAll(async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");

  database = await getDatabase();
  const migrations = (await readdir("drizzle"))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of migrations) {
    await applySql(`drizzle/${file}`);
  }
  const trigger = await database.get(sql`
    select name from sqlite_schema
    where type = 'trigger' and name = 'invoices_validate_payment'
  `);
  if (!trigger) {
    await applySql(new URL("./factura-pago.sql", import.meta.url));
  }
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
  await database.insert(payments).values({
    ...payment,
    id: rejectedPaymentId,
    orderId: otherOrderId,
    status: "REJECTED",
    rejectionCode: "prueba",
  });
  await database
    .insert(payments)
    .values([
      payment,
      { ...payment, id: otherPaymentId, orderId: otherOrderId },
    ]);
  await database.insert(invoices).values(invoice);
});

afterAll(() => {
  database?.$client.close();
  vi.unstubAllEnvs();
});

test("activa las claves foráneas y carga los datos iniciales", async () => {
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

test("permite reintentar un pago rechazado con otro intento aprobado", async () => {
  await expect(
    database
      .select({ id: payments.id, status: payments.status })
      .from(payments)
      .where(eq(payments.orderId, otherOrderId)),
  ).resolves.toEqual(
    expect.arrayContaining([
      { id: rejectedPaymentId, status: "REJECTED" },
      { id: otherPaymentId, status: "APPROVED" },
    ]),
  );
});

test("rechaza el mismo folio en pedidos distintos", async () => {
  await expect(
    database
      .insert(invoices)
      .values({ ...otherInvoice, number: invoice.number }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("UNIQUE constraint failed: invoices.number"),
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

test.each([
  { description: "de otro pedido", values: { paymentId } },
  { description: "rechazado", values: { paymentId: rejectedPaymentId } },
  {
    description: "por otro importe",
    values: { subtotalCents: 99, totalCents: 114 },
  },
])("rechaza una factura con un pago $description", async ({ values }) => {
  await expect(
    database.insert(invoices).values({ ...otherInvoice, ...values }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining(
      "La factura requiere un pago aprobado del pedido por el total",
    ),
  );
});

test.each([
  { status: "REJECTED", rejectionCode: "prueba" },
  { amountCents: 114 },
] satisfies Partial<typeof payments.$inferInsert>[])(
  "protege un pago facturado contra el cambio %j",
  async (values) => {
    await expect(
      database.update(payments).set(values).where(eq(payments.id, paymentId)),
    ).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining(
        "No se puede cambiar el estado ni el importe de un pago facturado",
      ),
    );
  },
);

test("rechaza un total distinto de subtotal más IVA", async () => {
  await expect(
    database.insert(invoices).values({
      ...otherInvoice,
      subtotalCents: 99,
    }),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("CHECK constraint failed: invoices_total"),
  );
});

test("registra SALE y VOID una sola vez por pedido e insumo", async () => {
  const [supply] = await database
    .insert(supplies)
    .values({ name: "Harina de prueba", unit: "G", stockQty: 10, minQty: 0 })
    .returning({ id: supplies.id });
  const movement = {
    orderId,
    supplyId: supply.id,
    actorId: 1,
    createdAt: now,
  };

  for (const [kind, deltaQty] of [
    ["SALE", -1],
    ["VOID", 1],
  ] as const) {
    await expect(
      database
        .insert(stockMovements)
        .values({ ...movement, kind, deltaQty: -deltaQty }),
    ).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining(
        "CHECK constraint failed: stock_movements_delta_order",
      ),
    );
    const values = { ...movement, kind, deltaQty };
    await expect(
      database.insert(stockMovements).values(values).returning(),
    ).resolves.toEqual([expect.objectContaining(values)]);
    await expect(
      database.insert(stockMovements).values(values),
    ).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining(
        "UNIQUE constraint failed: stock_movements.order_id",
      ),
    );
  }
});

test("restringe el borrado de un producto usado en un pedido", async () => {
  const [category] = await database
    .insert(categories)
    .values({ name: "Categoría de prueba" })
    .returning({ id: categories.id });
  const [product] = await database
    .insert(products)
    .values({
      categoryId: category.id,
      name: "Producto de prueba",
      kind: "SIMPLE",
      priceCents: 115,
      imageUrl: "/prueba.webp",
      active: true,
      needsKitchen: false,
    })
    .returning({ id: products.id });
  await database.insert(orderItems).values({
    orderId,
    productId: product.id,
    qty: 1,
    discountCents: 0,
    isReward: false,
  });
  await expect(
    database.delete(products).where(eq(products.id, product.id)),
  ).rejects.toHaveProperty(
    "cause.message",
    expect.stringContaining("FOREIGN KEY constraint failed"),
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
