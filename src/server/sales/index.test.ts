import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ZodError } from "zod";
import * as schema from "../db/schema";
import { type CartLine, type CloseSaleInput, closeSale, quoteCart } from ".";

const {
  categories,
  customers,
  invoiceCounter,
  invoices,
  orderItems,
  orderItemOptions,
  orders,
  payments,
  products,
  recipeItems,
  settings,
  stockMovements,
  supplies,
  users,
} = schema;

async function connect(folder: string) {
  const client = createClient({ url: `file:./${folder}/sales.db` });
  await client.execute("PRAGMA foreign_keys = ON");
  return drizzle(client, { schema });
}

let folder: string;
let db: Awaited<ReturnType<typeof connect>>;
let observer: typeof db;

beforeEach(async () => {
  folder = await mkdtemp("node_modules/.sales-test-");
  db = await connect(folder);
  await migrate(db, { migrationsFolder: "drizzle" });
  observer = await connect(folder);
  await db.insert(users).values([
    {
      id: 1,
      username: "cajero",
      passwordHash: "prueba",
      role: "CASHIER",
      active: true,
    },
    {
      id: 2,
      username: "otro",
      passwordHash: "prueba",
      role: "CASHIER",
      active: true,
    },
  ]);
  await db.insert(customers).values({
    id: 1,
    demoCode: "DEMO-001",
    displayName: "Cliente de prueba",
    demoDocument: "FICTICIO",
  });
  await db.insert(categories).values({ id: 1, name: "Prueba" });
  const catalog = [
    [1, "Agua", "SIMPLE", 4, false, true],
    [2, "Helado armado", "BUILDER", 25, false, true],
    [3, "Cono", "CONE", 50, false, true],
    [4, "Mora", "FLAVOR", 100, true, true],
    [5, "Granola", "TOPPING", 35, false, true],
    [6, "Copa", "CUP", 50, false, true],
    [7, "Jugo", "SIMPLE", 100, false, false],
  ] as const;
  await db.insert(products).values(
    catalog.map(([id, name, kind, priceCents, needsKitchen, active]) => ({
      id,
      categoryId: 1,
      name,
      kind,
      priceCents,
      imageUrl: "/prueba.webp",
      needsKitchen,
      active,
    })),
  );
  await db.insert(supplies).values([
    { id: 1, name: "Envases", unit: "UNIT", stockQty: 20, minQty: 0 },
    { id: 2, name: "Mezcla", unit: "G", stockQty: 20, minQty: 0 },
  ]);
  await db.insert(recipeItems).values([
    { productId: 1, supplyId: 1, qty: 1 },
    { productId: 1, supplyId: 2, qty: 1 },
    { productId: 2, supplyId: 1, qty: 1 },
    { productId: 3, supplyId: 1, qty: 2 },
    { productId: 4, supplyId: 2, qty: 3 },
    { productId: 5, supplyId: 2, qty: 1 },
  ]);
  await db.update(settings).set({ maxFlavorScoops: 2, maxToppings: 1 });
});

afterEach(async () => {
  observer?.$client.close();
  db?.$client.close();
  // En Windows libSQL puede retener el archivo hasta liberar las sentencias nativas.
  if (folder)
    await rm(folder, { recursive: true, force: true }).catch((error) => {
      if (error.code !== "EBUSY" && error.code !== "EPERM") throw error;
    });
});

const basic = [{ productId: 1, qty: 1 }];
const builder = [
  {
    productId: 2,
    qty: 2,
    options: [
      { productId: 4, qty: 1 },
      { productId: 5, qty: 1 },
      { productId: 3, qty: 1 },
      { productId: 4, qty: 1 },
    ],
  },
];

async function request(lines: CartLine[] = basic): Promise<CloseSaleInput> {
  const quote = await quoteCart(db, lines);
  return {
    cashierId: 1,
    orderId: randomUUID(),
    revision: 0,
    attemptId: randomUUID(),
    lines,
    quoteHash: quote.quoteHash,
    payment: { method: "CASH", receivedCents: quote.totalCents },
  };
}

async function snapshot() {
  return {
    stock: await observer.select().from(supplies).orderBy(supplies.id),
    counter: await observer.select().from(invoiceCounter),
    orders: await observer.select().from(orders),
    items: await observer.select().from(orderItems),
    options: await observer.select().from(orderItemOptions),
    payments: await observer.select().from(payments),
    movements: await observer.select().from(stockMovements),
    invoices: await observer.select().from(invoices),
  };
}

test("aprueba, congela el catálogo y calcula IVA de 7, 1 y 8", async () => {
  const lines = [
    { productId: 1, qty: 1, name: "Alterado", unitPriceCents: 0 },
    ...basic,
  ];
  const quote = await quoteCart(db, lines);
  expect(quote).toMatchObject({
    subtotalCents: 7,
    vatCents: 1,
    totalCents: 8,
    vatBps: 1500,
  });
  expect(quote.lines[0]).toMatchObject({
    name: "Agua",
    unitPriceCents: 4,
    amountCents: 4,
  });
  const input = {
    ...(await request(lines)),
    customerId: 1,
    payment: { method: "CASH", receivedCents: 10 },
  } as const;
  await expect(closeSale(db, input)).resolves.toEqual({
    status: "approved",
    folio: 1,
    totalCents: 8,
    changeCents: 2,
  });

  const saved = await snapshot();
  expect(saved.invoices).toEqual([
    expect.objectContaining({
      number: 1,
      orderId: input.orderId,
      paymentId: input.attemptId,
      subtotalCents: 7,
      vatCents: 1,
      totalCents: 8,
      vatBps: 1500,
      pointsDelta: 0,
      buyerName: "Cliente de prueba",
      buyerDemoDocument: "FICTICIO",
    }),
  ]);
  expect(saved.payments).toEqual([
    expect.objectContaining({
      id: input.attemptId,
      status: "APPROVED",
      amountCents: 8,
      cashReceivedCents: 10,
    }),
  ]);
  expect(saved.orders).toEqual([
    expect.objectContaining({ id: input.orderId, kitchenState: null }),
  ]);
  expect(
    saved.items.map(({ nameSnapshot, priceCentsSnapshot }) => [
      nameSnapshot,
      priceCentsSnapshot,
    ]),
  ).toEqual([
    ["Agua", 4],
    ["Agua", 4],
  ]);
  expect(saved.stock.map(({ stockQty }) => stockQty)).toEqual([18, 18]);
  expect(
    saved.movements.map(({ supplyId, kind, deltaQty }) => [
      supplyId,
      kind,
      deltaQty,
    ]),
  ).toEqual([
    [1, "SALE", -2],
    [2, "SALE", -2],
  ]);
});

test("vende el administrador y no un usuario desactivado", async () => {
  await db.insert(users).values({
    id: 3,
    username: "admin",
    passwordHash: "prueba",
    role: "ADMIN",
    active: true,
  });
  const input = { ...(await request()), cashierId: 3 };
  await expect(closeSale(db, input)).resolves.toMatchObject({
    status: "approved",
  });

  await db.update(users).set({ active: false }).where(eq(users.id, 3));
  await expect(
    closeSale(db, { ...(await request()), cashierId: 3 }),
  ).rejects.toThrow("no está autorizado");
});

test("persiste un rechazo, reproduce el intento y permite aprobar con otra clave", async () => {
  const input = {
    ...(await request(builder)),
    payment: { method: "CARD", testCard: "REJECT" },
  } as const;
  const first = await closeSale(db, input);
  expect(first).toMatchObject({
    status: "rejected",
    reason: "La tarjeta de prueba fue rechazada.",
  });
  await expect(closeSale(observer, input)).resolves.toEqual(first);
  const open = await snapshot();
  expect(open.orders).toEqual([
    expect.objectContaining({
      id: input.orderId,
      revision: 0,
      kitchenState: null,
    }),
  ]);
  expect(open.items).toEqual([
    expect.objectContaining({
      productId: 2,
      qty: 2,
      nameSnapshot: null,
      priceCentsSnapshot: null,
    }),
  ]);
  expect(
    open.options.map(({ productId, qtyPerUnit }) => [productId, qtyPerUnit]),
  ).toEqual([
    [3, 1],
    [4, 2],
    [5, 1],
  ]);
  expect(open.counter[0].lastNumber).toBe(0);
  expect(open.invoices).toEqual([]);
  expect(open.movements).toEqual([]);
  expect(open.stock.map(({ stockQty }) => stockQty)).toEqual([20, 20]);
  expect(open.payments.map(({ status }) => status)).toEqual(["REJECTED"]);

  const second = await closeSale(db, {
    ...input,
    attemptId: randomUUID(),
    payment: { method: "CARD", testCard: "APPROVE" },
  });
  expect(second).toEqual({
    status: "approved",
    folio: 1,
    totalCents: 620,
    changeCents: 0,
  });
  const saved = await snapshot();
  expect(saved.payments.map(({ status }) => status)).toEqual([
    "REJECTED",
    "APPROVED",
  ]);
  expect(saved.orders[0]).toMatchObject({
    kitchenState: "PREPARING",
    revision: 0,
  });
  expect(
    saved.options.map(({ nameSnapshot, priceCentsSnapshot }) => [
      nameSnapshot,
      priceCentsSnapshot,
    ]),
  ).toEqual([
    ["Cono", 50],
    ["Mora", 100],
    ["Granola", 35],
  ]);
  expect(saved.stock.map(({ stockQty }) => stockQty)).toEqual([14, 6]);
  expect(saved.movements.map(({ deltaQty }) => deltaQty)).toEqual([-6, -14]);
});

test("devuelve los insumos insuficientes y conserva el estado", async () => {
  await db.update(supplies).set({ stockQty: 0 });
  const before = await snapshot();
  await expect(closeSale(db, await request())).resolves.toEqual({
    status: "insufficient_stock",
    supplies: ["Envases", "Mezcla"],
  });
  expect(await snapshot()).toEqual(before);
});

test("reutiliza la clave con la misma solicitud y rechaza cambios", async () => {
  const input = await request(builder);
  const result = await closeSale(db, input);
  const saved = await snapshot();
  const options = input.lines[0].options ?? [];
  await expect(
    closeSale(observer, {
      ...input,
      lines: [{ ...input.lines[0], options: [...options].reverse() }],
    }),
  ).resolves.toEqual(result);
  await expect(
    closeSale(observer, {
      ...input,
      payment: { method: "CASH", receivedCents: 621 },
    }),
  ).resolves.toEqual({
    status: "conflict",
    reason: "key_reused",
    folio: 1,
  });
  await expect(
    closeSale(observer, { ...input, attemptId: randomUUID() }),
  ).resolves.toEqual({
    status: "conflict",
    reason: "already_invoiced",
    folio: 1,
  });
  expect(await snapshot()).toEqual(saved);
});

test.each(["precio", "IVA"])("pide recotizar si cambia %s", async (field) => {
  const input = await request();
  if (field === "precio")
    await db.update(products).set({ priceCents: 5 }).where(eq(products.id, 1));
  else await db.update(settings).set({ vatBps: 1200 });
  const before = await snapshot();
  await expect(closeSale(db, input)).resolves.toEqual({
    status: "conflict",
    reason: "price_changed",
  });
  expect(await snapshot()).toEqual(before);
});

test("valida efectivo insuficiente sin registrar el intento", async () => {
  const before = await snapshot();
  const input = await request();
  await expect(
    closeSale(db, { ...input, payment: { method: "CASH", receivedCents: 3 } }),
  ).rejects.toBeInstanceOf(ZodError);
  expect(await snapshot()).toEqual(before);
});

test("edita un pedido abierto, invalida la revisión anterior y guarda la referencia", async () => {
  const input = await request(builder);
  const rejection = { method: "CARD", testCard: "REJECT" } as const;
  await closeSale(db, { ...input, payment: rejection });
  const edited = { ...(await request()), orderId: input.orderId };
  await closeSale(db, { ...edited, payment: rejection });
  const changed = await snapshot();
  expect(changed.orders[0].revision).toBe(1);
  expect(changed.items).toEqual([expect.objectContaining({ productId: 1 })]);
  expect(changed.options).toEqual([]);
  const transfer = {
    ...edited,
    attemptId: randomUUID(),
    payment: { method: "TRANSFER", reference: " DEMO-123 " },
  } as const;
  await expect(closeSale(db, transfer)).resolves.toEqual({
    status: "conflict",
    reason: "stale_revision",
  });
  await expect(
    closeSale(db, { ...transfer, revision: 1, cashierId: 2 }),
  ).rejects.toThrow("otro cajero");
  expect(await snapshot()).toEqual(changed);
  await expect(closeSale(db, { ...transfer, revision: 1 })).resolves.toEqual({
    status: "approved",
    folio: 1,
    totalCents: 4,
    changeCents: 0,
  });
  expect((await snapshot()).payments).toContainEqual(
    expect.objectContaining({
      id: transfer.attemptId,
      transferDemoRef: "DEMO-123",
    }),
  );
});

test("valida productos, cantidades y opciones del constructor", async () => {
  const [line] = builder;
  for (const lines of [
    [],
    [{ productId: 1, qty: 0 }],
    [{ productId: 1, qty: 1.5 }],
    [{ productId: 99, qty: 1 }],
    [{ productId: 7, qty: 1 }],
    ...[3, 4, 5, 6].map((productId) => [{ productId, qty: 1 }]),
    [{ ...basic[0], options: line.options }],
    [{ ...line, options: [] }],
    [{ ...line, options: [{ productId: 3, qty: 1 }] }],
    ...[3, 4, 5, 6, 7, 1].map((productId) => [
      { ...line, options: [...line.options, { productId, qty: 1 }] },
    ]),
  ]) {
    await expect(quoteCart(db, lines)).rejects.toThrow();
  }
  await expect(quoteCart(db, builder)).resolves.toMatchObject({
    totalCents: 620,
  });
});

test("dos conexiones compiten por el último insumo", async () => {
  await db.update(supplies).set({ stockQty: 1 }).where(eq(supplies.id, 1));
  const [first, second] = await Promise.all([request(), request()]);
  const results = await Promise.all([
    closeSale(db, first),
    closeSale(observer, second),
  ]);
  expect(results).toContainEqual({
    status: "approved",
    folio: 1,
    totalCents: 4,
    changeCents: 0,
  });
  expect(results).toContainEqual({
    status: "insufficient_stock",
    supplies: ["Envases"],
  });
  const saved = await snapshot();
  expect(saved.stock[0].stockQty).toBe(0);
  expect(saved.orders).toHaveLength(1);
  expect(saved.invoices).toHaveLength(1);
  expect(saved.payments).toHaveLength(1);
  expect(saved.movements).toHaveLength(2);
});

test("dos conexiones con stock suficiente emiten folios consecutivos", async () => {
  const [first, second] = await Promise.all([request(), request()]);
  const results = await Promise.all([
    closeSale(db, first),
    closeSale(observer, second),
  ]);
  expect(results).toEqual(
    expect.arrayContaining(
      [1, 2].map((folio) =>
        expect.objectContaining({ status: "approved", folio }),
      ),
    ),
  );
  const saved = await snapshot();
  expect(saved.invoices.map(({ number }) => number)).toEqual([1, 2]);
  expect(saved.stock.map(({ stockQty }) => stockQty)).toEqual([18, 18]);
});

test.each([true, false])(
  "dos conexiones sobre el mismo pedido con clave igual: %s",
  async (sameKey) => {
    const input = await request();
    const results = await Promise.all([
      closeSale(db, input),
      closeSale(
        observer,
        sameKey ? input : { ...input, attemptId: randomUUID() },
      ),
    ]);
    const success = {
      status: "approved",
      folio: 1,
      totalCents: 4,
      changeCents: 0,
    };
    expect(results).toContainEqual(success);
    if (sameKey) expect(results).toEqual([success, success]);
    else
      expect(results).toContainEqual({
        status: "conflict",
        reason: "already_invoiced",
        folio: 1,
      });
    const saved = await snapshot();
    expect(saved.payments).toHaveLength(1);
    expect(saved.invoices).toHaveLength(1);
    expect(saved.stock.map(({ stockQty }) => stockQty)).toEqual([19, 19]);
  },
);

test.each([
  "UPDATE OF stock_qty ON supplies",
  "UPDATE OF last_number ON invoice_counter",
  "INSERT ON invoices",
])(
  "revierte todos los cambios ante un fallo después de %s",
  async (operation) => {
    const old = await request(builder);
    await closeSale(db, {
      ...old,
      payment: { method: "CARD", testCard: "REJECT" },
    });
    const input = { ...(await request()), orderId: old.orderId };
    const before = await snapshot();
    await db.$client.execute(`CREATE TRIGGER fallo AFTER ${operation}
      BEGIN SELECT RAISE(FAIL, 'Fallo forzado'); END`);
    await expect(closeSale(db, input)).rejects.toHaveProperty(
      "cause.message",
      expect.stringContaining("Fallo forzado"),
    );
    expect(await snapshot()).toEqual(before);
  },
);

test("recupera el resultado tras perder la confirmación del commit", async () => {
  const input = await request();
  const transaction = db.$client.transaction.bind(db.$client);
  vi.spyOn(db.$client, "transaction").mockImplementationOnce(async () => {
    const tx = await transaction();
    const commit = tx.commit.bind(tx);
    vi.spyOn(tx, "commit").mockImplementationOnce(async () => {
      await commit();
      throw new Error("Se perdió la respuesta del commit.");
    });
    return tx;
  });

  const result = await closeSale(db, input);
  expect(result).toEqual({
    status: "approved",
    folio: 1,
    totalCents: 4,
    changeCents: 0,
  });
  const saved = await snapshot();
  await expect(closeSale(observer, input)).resolves.toEqual(result);
  expect(await snapshot()).toEqual(saved);
});
