import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { signIn } from "../../server/auth";
import { hashPassword } from "../../server/auth/password";
import { getDatabase } from "../../server/db/client";
import {
  categories,
  invoiceCounter,
  invoices,
  orderItemOptions,
  orderItems,
  orders,
  payments,
  products,
  recipeItems,
  sessions,
  settings,
  stockMovements,
  supplies,
  users,
} from "../../server/db/schema";
import { closeSaleAction, quoteCartAction } from "./actions";

const { jar, revalidatePathMock } = vi.hoisted(() => ({
  jar: { get: vi.fn(), set: vi.fn() },
  revalidatePathMock: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));
vi.mock("next/navigation", () => ({
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && /^(Redirección|404)/.test(error.message)) {
      throw error;
    }
  },
  notFound: () => {
    throw new Error("404");
  },
  redirect: (path: string) => {
    throw new Error(`Redirección a ${path}`);
  },
}));

let db: Awaited<ReturnType<typeof getDatabase>>;
let adminId: number;
let cashierId: number;
let aguaId: number;
let builderId: number;
let coneId: number;
let flavorId: number;
let toppingId: number;
const password = "clave-caja-prueba";

async function loginAs(username: "admin" | "cajero") {
  jar.set.mockClear();
  await expect(signIn(username, password)).resolves.toBe("ok");
  const [, token] = jar.set.mock.calls[0];
  jar.get.mockReturnValue({ value: token });
}

beforeAll(async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
  vi.stubEnv("NODE_ENV", "production");
  db = await getDatabase();
  await migrate(db, { migrationsFolder: "drizzle" });

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        username: "admin",
        passwordHash: await hashPassword(password),
        role: "ADMIN",
        active: true,
      },
      {
        username: "cajero",
        passwordHash: await hashPassword(password),
        role: "CASHIER",
        active: true,
      },
    ])
    .returning({ id: users.id, role: users.role });

  const admin = insertedUsers.find((u) => u.role === "ADMIN");
  const cashier = insertedUsers.find((u) => u.role === "CASHIER");
  if (!admin || !cashier) throw new Error("Faltan usuarios de prueba.");
  adminId = admin.id;
  cashierId = cashier.id;

  const [cat] = await db
    .insert(categories)
    .values({ name: "Copas" })
    .returning({ id: categories.id });

  const insertedProducts = await db
    .insert(products)
    .values([
      {
        categoryId: cat.id,
        name: "Agua",
        kind: "SIMPLE",
        priceCents: 4,
        imageUrl: "",
        active: true,
        needsKitchen: false,
      },
      {
        categoryId: cat.id,
        name: "Arma tu helado",
        kind: "BUILDER",
        priceCents: 25,
        imageUrl: "",
        active: true,
        needsKitchen: true,
      },
      {
        categoryId: cat.id,
        name: "Cono",
        kind: "CONE",
        priceCents: 50,
        imageUrl: "",
        active: true,
        needsKitchen: true,
      },
      {
        categoryId: cat.id,
        name: "Mora",
        kind: "FLAVOR",
        priceCents: 100,
        imageUrl: "",
        active: true,
        needsKitchen: true,
      },
      {
        categoryId: cat.id,
        name: "Granola",
        kind: "TOPPING",
        priceCents: 35,
        imageUrl: "",
        active: true,
        needsKitchen: true,
      },
    ])
    .returning({ id: products.id, name: products.name });

  const findProduct = (name: string) => {
    const found = insertedProducts.find((item) => item.name === name);
    if (!found) throw new Error(`Falta producto ${name}`);
    return found.id;
  };
  aguaId = findProduct("Agua");
  builderId = findProduct("Arma tu helado");
  coneId = findProduct("Cono");
  flavorId = findProduct("Mora");
  toppingId = findProduct("Granola");

  const [envases, mezcla] = await db
    .insert(supplies)
    .values([
      { name: "Envases", unit: "UNIT", stockQty: 20, minQty: 2 },
      { name: "Mezcla", unit: "G", stockQty: 20, minQty: 2 },
    ])
    .returning({ id: supplies.id });

  await db.insert(recipeItems).values([
    { productId: aguaId, supplyId: envases.id, qty: 1 },
    { productId: builderId, supplyId: envases.id, qty: 1 },
    { productId: coneId, supplyId: envases.id, qty: 1 },
    { productId: flavorId, supplyId: mezcla.id, qty: 2 },
    { productId: toppingId, supplyId: mezcla.id, qty: 1 },
  ]);
});

beforeEach(async () => {
  vi.resetAllMocks();
  await db.delete(invoices);
  await db.delete(payments);
  await db.delete(stockMovements);
  await db.delete(orderItemOptions);
  await db.delete(orderItems);
  await db.delete(orders);
  await db.delete(sessions);
  await db.update(invoiceCounter).set({ lastNumber: 0 });
  await db
    .update(products)
    .set({ priceCents: 4 })
    .where(eq(products.id, aguaId));
  await db.update(supplies).set({ stockQty: 20 });
  await db
    .update(settings)
    .set({ vatBps: 1500, maxFlavorScoops: 3, maxToppings: 2 });
});

afterAll(() => {
  db?.$client.close();
  vi.unstubAllEnvs();
});

test("sin sesión no se puede cotizar ni vender", async () => {
  jar.get.mockReturnValue(undefined);

  await expect(
    quoteCartAction([{ productId: aguaId, qty: 1 }]),
  ).rejects.toThrow("Redirección a /ingresar");

  await expect(
    closeSaleAction({
      orderId: randomUUID(),
      revision: 0,
      attemptId: randomUUID(),
      lines: [{ productId: aguaId, qty: 1 }],
      quoteHash: "a".repeat(64),
      payment: { method: "CASH", receivedCents: 100 },
    }),
  ).rejects.toThrow("Redirección a /ingresar");

  expect(await db.$count(orders)).toBe(0);
  expect(await db.$count(payments)).toBe(0);
  expect(await db.$count(invoices)).toBe(0);
});

test("ignora precios y cashierId enviados por el navegador y cobra con el usuario de la sesión", async () => {
  await loginAs("cajero");

  const tamperedLines = [
    {
      productId: aguaId,
      qty: 2,
      name: "Gratis",
      priceCents: 0,
      unitPriceCents: 0,
      amountCents: 0,
    },
  ];
  const quoted = await quoteCartAction(tamperedLines);
  expect(quoted.ok).toBe(true);
  if (!quoted.ok) throw new Error("Cotización fallida");
  expect(quoted.quote).toMatchObject({
    subtotalCents: 7,
    vatCents: 1,
    totalCents: 8,
    vatBps: 1500,
  });

  const orderId = randomUUID();
  const result = await closeSaleAction({
    cashierId: adminId,
    orderId,
    revision: 0,
    attemptId: randomUUID(),
    lines: tamperedLines,
    quoteHash: quoted.quote.quoteHash,
    totalCents: 1,
    payment: { method: "CASH", receivedCents: 10 },
  });

  expect(result).toEqual({
    status: "approved",
    folio: 1,
    totalCents: 8,
    changeCents: 2,
  });

  const [savedOrder] = await db.select().from(orders);
  const [savedPayment] = await db.select().from(payments);
  const [savedInvoice] = await db.select().from(invoices);
  expect(savedOrder.cashierId).toBe(cashierId);
  expect(savedPayment.actorId).toBe(cashierId);
  expect(savedInvoice.totalCents).toBe(8);
  expect(savedInvoice.subtotalCents).toBe(7);
  expect(savedInvoice.vatCents).toBe(1);
});

test("un rechazo seguido de una aprobación deja una sola factura y un solo descuento de stock", async () => {
  await loginAs("admin");

  const lines = [
    {
      productId: builderId,
      qty: 1,
      options: [
        { productId: coneId, qty: 1 },
        { productId: flavorId, qty: 2 },
        { productId: toppingId, qty: 1 },
      ],
    },
  ];
  const quoted = await quoteCartAction(lines);
  expect(quoted.ok).toBe(true);
  if (!quoted.ok) throw new Error("Cotización fallida");
  expect(quoted.quote.totalCents).toBe(310);

  const orderId = randomUUID();
  const rejected = await closeSaleAction({
    orderId,
    revision: 0,
    attemptId: randomUUID(),
    lines,
    quoteHash: quoted.quote.quoteHash,
    payment: { method: "CARD", testCard: "REJECT" },
  });
  expect(rejected).toEqual({
    status: "rejected",
    reason: "La tarjeta de prueba fue rechazada.",
  });
  expect(await db.$count(invoices)).toBe(0);

  const approvedAttemptId = randomUUID();
  const approved = await closeSaleAction({
    orderId,
    revision: 0,
    attemptId: approvedAttemptId,
    lines,
    quoteHash: quoted.quote.quoteHash,
    payment: { method: "CARD", testCard: "APPROVE" },
  });
  expect(approved).toEqual({
    status: "approved",
    folio: 1,
    totalCents: 310,
    changeCents: 0,
  });

  // Reintentar con el mismo attemptId devuelve la misma factura sin duplicar.
  await expect(
    closeSaleAction({
      orderId,
      revision: 0,
      attemptId: approvedAttemptId,
      lines,
      quoteHash: quoted.quote.quoteHash,
      payment: { method: "CARD", testCard: "APPROVE" },
    }),
  ).resolves.toEqual(approved);

  const allInvoices = await db.select().from(invoices);
  const allPayments = await db.select().from(payments);
  const allOrders = await db.select().from(orders);
  const allSupplies = await db.select().from(supplies).orderBy(supplies.id);

  expect(allInvoices).toHaveLength(1);
  expect(allInvoices[0]).toMatchObject({ number: 1, totalCents: 310 });
  expect(allOrders).toHaveLength(1);
  expect(allOrders[0].cashierId).toBe(adminId);
  expect(allPayments.map((p) => p.status)).toEqual(["REJECTED", "APPROVED"]);
  // Envases: 20 - (1 base + 1 cono) = 18; Mezcla: 20 - (2*2 sabor + 1 topping) = 15.
  expect(allSupplies.map((s) => s.stockQty)).toEqual([18, 15]);
});

test("devuelve conflictos, stock insuficiente, confirmación pendiente y errores de validación claros", async () => {
  await loginAs("cajero");

  const lines = [{ productId: aguaId, qty: 1 }];
  const quoted = await quoteCartAction(lines);
  if (!quoted.ok) throw new Error("Cotización fallida");

  // Efectivo insuficiente.
  const lowCash = await closeSaleAction({
    orderId: randomUUID(),
    revision: 0,
    attemptId: randomUUID(),
    lines,
    quoteHash: quoted.quote.quoteHash,
    payment: { method: "CASH", receivedCents: 3 },
  });
  expect(lowCash).toMatchObject({
    status: "validation_error",
    field: "receivedCents",
  });

  // Transferencia sin referencia.
  const missingRef = await closeSaleAction({
    orderId: randomUUID(),
    revision: 0,
    attemptId: randomUUID(),
    lines,
    quoteHash: quoted.quote.quoteHash,
    payment: { method: "TRANSFER", reference: "   " },
  });
  expect(missingRef).toMatchObject({
    status: "validation_error",
    field: "reference",
  });

  // Cambio de precio.
  await db
    .update(products)
    .set({ priceCents: 10 })
    .where(eq(products.id, aguaId));
  const changed = await closeSaleAction({
    orderId: randomUUID(),
    revision: 0,
    attemptId: randomUUID(),
    lines,
    quoteHash: quoted.quote.quoteHash,
    payment: { method: "CASH", receivedCents: 10 },
  });
  expect(changed).toEqual({ status: "conflict", reason: "price_changed" });
  expect(revalidatePathMock).toHaveBeenCalledWith("/caja");

  // Stock insuficiente tras recotizar.
  const requoted = await quoteCartAction(lines);
  if (!requoted.ok) throw new Error("Recotización fallida");
  expect(requoted.insufficientSupplies).toEqual([]);
  const overStock = await quoteCartAction([{ productId: aguaId, qty: 21 }]);
  expect(overStock.ok).toBe(true);
  if (overStock.ok) {
    expect(overStock.insufficientSupplies).toEqual(["Envases"]);
  }
  await db.update(supplies).set({ stockQty: 0 });
  const noStock = await closeSaleAction({
    orderId: randomUUID(),
    revision: 0,
    attemptId: randomUUID(),
    lines,
    quoteHash: requoted.quote.quoteHash,
    payment: { method: "CASH", receivedCents: 10 },
  });
  expect(noStock).toEqual({
    status: "insufficient_stock",
    supplies: ["Envases"],
  });

  // Confirmación pendiente conserva el attemptId.
  await db.update(supplies).set({ stockQty: 10 });
  const attemptId = randomUUID();
  const transaction = db.$client.transaction.bind(db.$client);
  vi.spyOn(db.$client, "transaction")
    .mockImplementationOnce(async () => {
      const tx = await transaction();
      vi.spyOn(tx, "commit").mockRejectedValueOnce(
        new Error("Corte en commit"),
      );
      return tx;
    })
    .mockRejectedValueOnce(new Error("Sin conexión al verificar"));

  const pending = await closeSaleAction({
    orderId: randomUUID(),
    revision: 0,
    attemptId,
    lines,
    quoteHash: requoted.quote.quoteHash,
    payment: { method: "TRANSFER", reference: "TRF-001" },
  });
  expect(pending).toMatchObject({
    status: "pending_confirmation",
    attemptId,
  });
});
