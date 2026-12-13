import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createClient, LibsqlError } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ZodError } from "zod";
import * as schema from "../db/schema";
import { readTicket } from "../invoices";
import {
  type CartLine,
  type CloseSaleInput,
  closeSale,
  quoteCart,
  SaleConfirmationPendingError,
  voidInvoice,
} from ".";
import { type AttemptOptions, attemptSale, closeSchema } from "./close";
import { advanceKitchenOrder, listKitchenOrders } from "./kitchen";
import { customerBalances, REWARD_POINTS } from "./points";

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
      pointsDelta: 1,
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

function runAttempt(
  target: typeof db,
  raw: CloseSaleInput,
  options?: AttemptOptions,
) {
  return attemptSale(target, closeSchema.parse(raw), options);
}

test("rechaza límites de entrada con zod antes de consultar la base", async () => {
  const valid = await request();
  const executeSpy = vi.spyOn(db.$client, "execute");
  const transactionSpy = vi.spyOn(db.$client, "transaction");

  const tooManyLines = Array.from({ length: 51 }, () => ({
    productId: 1,
    qty: 1,
  }));
  const tooManyOptions = [
    {
      productId: 2,
      qty: 1,
      options: Array.from({ length: 21 }, () => ({ productId: 4, qty: 1 })),
    },
  ];
  const repeatedOptionsOverflow = [
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 3, qty: 1 },
        { productId: 4, qty: 500 },
        { productId: 4, qty: 500 },
      ],
    },
  ];

  for (const lines of [
    tooManyLines,
    tooManyOptions,
    [{ productId: 1, qty: 1000 }],
    [{ productId: 2, qty: 1, options: [{ productId: 4, qty: 1000 }] }],
    repeatedOptionsOverflow,
  ]) {
    await expect(quoteCart(db, lines)).rejects.toBeInstanceOf(ZodError);
  }

  for (const invalid of [
    { ...valid, lines: tooManyLines },
    { ...valid, lines: tooManyOptions },
    { ...valid, lines: repeatedOptionsOverflow },
    {
      ...valid,
      payment: { method: "TRANSFER", reference: "A".repeat(65) } as const,
    },
    {
      ...valid,
      payment: { method: "CASH", receivedCents: 100_000_001 } as const,
    },
  ]) {
    await expect(closeSale(db, invalid)).rejects.toBeInstanceOf(ZodError);
  }

  expect(executeSpy).not.toHaveBeenCalled();
  expect(transactionSpy).not.toHaveBeenCalled();
  executeSpy.mockRestore();
  transactionSpy.mockRestore();

  const fiftyLines = Array.from({ length: 50 }, () => ({
    productId: 1,
    qty: 1,
  }));
  await expect(quoteCart(db, fiftyLines)).resolves.toMatchObject({
    totalCents: 200,
  });
  await expect(
    quoteCart(db, [{ productId: 1, qty: 999 }]),
  ).resolves.toMatchObject({ totalCents: 3996 });

  const maxTransfer = {
    ...(await request()),
    payment: { method: "TRANSFER", reference: "A".repeat(64) } as const,
  };
  await expect(closeSale(db, maxTransfer)).resolves.toMatchObject({
    status: "approved",
  });
  const maxCash = {
    ...(await request()),
    payment: { method: "CASH", receivedCents: 100_000_000 } as const,
  };
  await expect(closeSale(db, maxCash)).resolves.toMatchObject({
    status: "approved",
  });
});

test("exige revision 0 en un pedido nuevo", async () => {
  const before = await snapshot();
  const input = { ...(await request()), revision: 1 };
  await expect(closeSale(db, input)).resolves.toEqual({
    status: "conflict",
    reason: "stale_revision",
  });
  expect(await snapshot()).toEqual(before);
});

test("devuelve conflicto unknown_customer si el cliente no existe", async () => {
  const before = await snapshot();
  const input = { ...(await request()), customerId: 999 };
  await expect(closeSale(db, input)).resolves.toEqual({
    status: "conflict",
    reason: "unknown_customer",
  });
  expect(await snapshot()).toEqual(before);
});

test("inserta líneas y opciones en lote y descuenta stock en un solo UPDATE", async () => {
  await db.update(supplies).set({ stockQty: 100 });
  const lines: CartLine[] = [
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 3, qty: 1 },
        { productId: 4, qty: 1 },
      ],
    },
    { productId: 1, qty: 2 },
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 6, qty: 1 },
        { productId: 4, qty: 2 },
        { productId: 5, qty: 1 },
      ],
    },
  ];
  const input = await request(lines);
  const queries: string[] = [];
  const transaction = db.$client.transaction.bind(db.$client);
  vi.spyOn(db.$client, "transaction").mockImplementationOnce(async () => {
    const tx = await transaction();
    const execute = tx.execute.bind(tx);
    vi.spyOn(tx, "execute").mockImplementation((stmt) => {
      queries.push(typeof stmt === "string" ? stmt : stmt.sql);
      return execute(stmt);
    });
    return tx;
  });

  await expect(closeSale(db, input)).resolves.toMatchObject({
    status: "approved",
    folio: 1,
  });

  const count = (pattern: RegExp) =>
    queries.filter((sql) => pattern.test(sql)).length;
  expect(count(/^insert into "order_items"/i)).toBe(1);
  expect(count(/^insert into "order_item_options"/i)).toBe(1);
  expect(count(/^update "supplies"/i)).toBe(1);

  const saved = await snapshot();
  expect(saved.items).toHaveLength(3);
  const [firstItem, secondItem, thirdItem] = saved.items;
  expect(
    saved.options.map(({ orderItemId, productId, qtyPerUnit }) => [
      orderItemId,
      productId,
      qtyPerUnit,
    ]),
  ).toEqual([
    [firstItem.id, 3, 1],
    [firstItem.id, 4, 1],
    [thirdItem.id, 4, 2],
    [thirdItem.id, 5, 1],
    [thirdItem.id, 6, 1],
  ]);
  expect(
    saved.options.some(({ orderItemId }) => orderItemId === secondItem.id),
  ).toBe(false);
  expect(saved.stock.map(({ stockQty }) => stockQty)).toEqual([94, 88]);
});

test("sameDetail distingue opciones entre helados armados y sube la revisión", async () => {
  await db.insert(products).values({
    id: 8,
    categoryId: 1,
    name: "Fresa",
    kind: "FLAVOR",
    priceCents: 100,
    imageUrl: "/prueba.webp",
    needsKitchen: true,
    active: true,
  });
  await db.insert(recipeItems).values({ productId: 8, supplyId: 2, qty: 2 });

  const rejection = { method: "CARD", testCard: "REJECT" } as const;
  const firstLines: CartLine[] = [
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 3, qty: 1 },
        { productId: 4, qty: 1 },
      ],
    },
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 5, qty: 1 },
        { productId: 6, qty: 1 },
        { productId: 8, qty: 1 },
      ],
    },
  ];
  const movedToppingLines: CartLine[] = [
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 3, qty: 1 },
        { productId: 4, qty: 1 },
        { productId: 5, qty: 1 },
      ],
    },
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 6, qty: 1 },
        { productId: 8, qty: 1 },
      ],
    },
  ];

  const first = await request(firstLines);
  await closeSale(db, { ...first, payment: rejection });

  const edited = {
    ...(await request(movedToppingLines)),
    orderId: first.orderId,
    payment: rejection,
  };
  await closeSale(db, edited);
  const afterEdit = await snapshot();
  expect(afterEdit.orders[0].revision).toBe(1);
  const [itemA, itemB] = afterEdit.items;
  expect(
    afterEdit.options.map(({ orderItemId, productId }) => [
      orderItemId,
      productId,
    ]),
  ).toEqual([
    [itemA.id, 3],
    [itemA.id, 4],
    [itemA.id, 5],
    [itemB.id, 6],
    [itemB.id, 8],
  ]);

  await closeSale(db, {
    ...edited,
    revision: 1,
    attemptId: randomUUID(),
  });
  expect((await snapshot()).orders[0].revision).toBe(1);
});

test("sin localWrites, el UPDATE condicionado revierte todo si el stock cambia tras la comprobación", async () => {
  const before = await snapshot();
  const input = await request();
  await db.$client.execute(`CREATE TRIGGER agotar_stock AFTER INSERT ON orders
    BEGIN UPDATE supplies SET stock_qty = 0 WHERE id = 2; END`);

  await expect(runAttempt(db, input)).resolves.toEqual({
    status: "insufficient_stock",
    supplies: ["Mezcla"],
  });
  expect(await snapshot()).toEqual(before);
});

test("sin localWrites, reintenta ante SQLITE_BUSY con espera creciente y azar de al menos 4 s", async () => {
  const input = await request();
  const transaction = db.$client.transaction.bind(db.$client);
  let busyLeft = 2;
  const spy = vi.spyOn(db.$client, "transaction").mockImplementation(() => {
    if (busyLeft-- > 0) {
      return Promise.reject(
        new LibsqlError("database is locked", "SQLITE_BUSY"),
      );
    }
    return transaction();
  });

  const recoveryWaits: number[] = [];
  await expect(
    runAttempt(db, input, {
      sleep: async (ms) => {
        recoveryWaits.push(ms);
      },
      random: () => 0.5,
    }),
  ).resolves.toEqual({
    status: "approved",
    folio: 1,
    totalCents: 4,
    changeCents: 0,
  });
  expect(recoveryWaits).toHaveLength(2);
  expect(recoveryWaits[1]).toBeGreaterThan(recoveryWaits[0]);

  spy.mockImplementation(() =>
    Promise.reject(new LibsqlError("database is locked", "SQLITE_BUSY")),
  );

  const minWaits: number[] = [];
  await expect(
    runAttempt(db, await request(), {
      sleep: async (ms) => {
        minWaits.push(ms);
      },
      random: () => 0,
    }),
  ).rejects.toMatchObject({ code: "SQLITE_BUSY" });

  const maxWaits: number[] = [];
  await expect(
    runAttempt(db, await request(), {
      sleep: async (ms) => {
        maxWaits.push(ms);
      },
      random: () => 0.99,
    }),
  ).rejects.toMatchObject({ code: "SQLITE_BUSY" });

  expect(minWaits.length).toBeGreaterThanOrEqual(6);
  expect(maxWaits).toHaveLength(minWaits.length);
  for (let i = 1; i < minWaits.length; i++) {
    expect(minWaits[i]).toBeGreaterThan(minWaits[i - 1]);
    expect(maxWaits[i]).toBeGreaterThan(maxWaits[i - 1]);
  }
  const minTotal = minWaits.reduce((sum, ms) => sum + ms, 0);
  expect(minTotal).toBeGreaterThanOrEqual(4000);
  expect(maxWaits.some((ms, i) => ms > minWaits[i])).toBe(true);
});

test("la recuperación por attemptId reintenta ante SQLITE_BUSY tras perder el commit", async () => {
  const input = await request();
  const transaction = db.$client.transaction.bind(db.$client);
  let call = 0;
  vi.spyOn(db.$client, "transaction").mockImplementation(async () => {
    call++;
    if (call === 1) {
      const tx = await transaction();
      const commit = tx.commit.bind(tx);
      vi.spyOn(tx, "commit").mockImplementationOnce(async () => {
        await commit();
        throw new Error("Se perdió la respuesta del commit.");
      });
      return tx;
    }
    if (call <= 3) {
      throw new LibsqlError("database is locked", "SQLITE_BUSY");
    }
    return transaction();
  });

  const waits: number[] = [];
  await expect(
    runAttempt(db, input, {
      sleep: async (ms) => {
        waits.push(ms);
      },
      random: () => 0.5,
    }),
  ).resolves.toEqual({
    status: "approved",
    folio: 1,
    totalCents: 4,
    changeCents: 0,
  });
  expect(waits).toHaveLength(2);
  expect(waits[1]).toBeGreaterThan(waits[0]);
  const saved = await snapshot();
  expect(saved.invoices).toHaveLength(1);
  expect(saved.payments).toHaveLength(1);
});

test("lanza SaleConfirmationPendingError cuando fallan el commit y la consulta posterior", async () => {
  const input = await request();
  const transaction = db.$client.transaction.bind(db.$client);
  let call = 0;
  const spy = vi
    .spyOn(db.$client, "transaction")
    .mockImplementation(async () => {
      call++;
      if (call === 1) {
        const tx = await transaction();
        const commit = tx.commit.bind(tx);
        vi.spyOn(tx, "commit").mockImplementationOnce(async () => {
          await commit();
          throw new Error("Se perdió la respuesta del commit.");
        });
        return tx;
      }
      throw new Error("Sin conexión al consultar el intento.");
    });

  const firstError = await runAttempt(db, input).catch((cause) => cause);
  expect(firstError).toBeInstanceOf(SaleConfirmationPendingError);
  expect(firstError).toMatchObject({ attemptId: input.attemptId });

  const busyInput = await request();
  let busyCall = 0;
  const busyWaits: number[] = [];
  spy.mockImplementation(async () => {
    busyCall++;
    if (busyCall === 1) {
      const tx = await transaction();
      const commit = tx.commit.bind(tx);
      vi.spyOn(tx, "commit").mockImplementationOnce(async () => {
        await commit();
        throw new Error("Se perdió la respuesta del commit.");
      });
      return tx;
    }
    throw new LibsqlError("database is locked", "SQLITE_BUSY");
  });

  const busyError = await runAttempt(db, busyInput, {
    sleep: async (ms) => {
      busyWaits.push(ms);
    },
    random: () => 0,
  }).catch((cause) => cause);
  expect(busyError).toBeInstanceOf(SaleConfirmationPendingError);
  expect(busyError).toMatchObject({ attemptId: busyInput.attemptId });
  expect(busyWaits.reduce((sum, ms) => sum + ms, 0)).toBeGreaterThanOrEqual(
    4000,
  );

  const rolledBackInput = await request();
  spy.mockImplementationOnce(async () => {
    const tx = await transaction();
    vi.spyOn(tx, "commit").mockImplementationOnce(async () => {
      throw new Error("Fallo antes de confirmar.");
    });
    return tx;
  });
  spy.mockImplementationOnce(() => transaction());

  const rolledBackError = await runAttempt(db, rolledBackInput).catch(
    (cause) => cause,
  );
  expect(rolledBackError).toBeInstanceOf(SaleConfirmationPendingError);
  expect(rolledBackError).toMatchObject({
    attemptId: rolledBackInput.attemptId,
  });
});

async function addAdmin() {
  await db.insert(users).values({
    id: 3,
    username: "admin",
    passwordHash: "prueba",
    role: "ADMIN",
    active: true,
  });
}

test("cocina lista ventas vigentes por hora de emisión con cantidades y opciones históricas", async () => {
  const first = await request(builder);
  await closeSale(db, first);
  await closeSale(db, await request());
  const last = await request([
    { productId: 1, qty: 1 },
    {
      productId: 2,
      qty: 1,
      options: [
        { productId: 6, qty: 1 },
        { productId: 4, qty: 1 },
      ],
    },
  ]);
  await closeSale(db, last);
  await advanceKitchenOrder(db, last.orderId, "PREPARING");
  const older = new Date("2026-12-12T16:00:00Z");
  const newer = new Date("2026-12-12T16:01:00Z");
  await db
    .update(invoices)
    .set({ issuedAt: older })
    .where(eq(invoices.number, 3));
  await db
    .update(invoices)
    .set({ issuedAt: newer })
    .where(eq(invoices.number, 1));
  await db
    .update(products)
    .set({ name: "Sabor nuevo", needsKitchen: false })
    .where(eq(products.id, 4));

  const queue = await listKitchenOrders(observer);
  expect(
    queue.map(({ folio, issuedAt, state }) => ({ folio, issuedAt, state })),
  ).toEqual([
    { folio: 3, issuedAt: older.getTime(), state: "READY" },
    { folio: 1, issuedAt: newer.getTime(), state: "PREPARING" },
  ]);
  expect(queue[0].items).toMatchObject([
    { name: "Agua", qty: 1, options: [] },
    {
      name: "Helado armado",
      qty: 1,
      options: [
        { name: "Mora", qty: 1 },
        { name: "Copa", qty: 1 },
      ],
    },
  ]);
  expect(queue[1].items).toMatchObject([
    {
      name: "Helado armado",
      qty: 2,
      options: [
        { name: "Cono", qty: 1 },
        { name: "Mora", qty: 2 },
        { name: "Granola", qty: 1 },
      ],
    },
  ]);
});

test("cocina aplica cada transición una vez y descarta pedidos entregados", async () => {
  const input = await request(builder);
  await closeSale(db, input);
  await expect(advanceKitchenOrder(db, input.orderId, "READY")).resolves.toBe(
    false,
  );
  const taps = await Promise.all([
    advanceKitchenOrder(db, input.orderId, "PREPARING"),
    advanceKitchenOrder(db, input.orderId, "PREPARING"),
  ]);
  expect(taps.sort()).toEqual([false, true]);
  await expect(listKitchenOrders(observer)).resolves.toMatchObject([
    { state: "READY" },
  ]);
  await expect(advanceKitchenOrder(db, input.orderId, "READY")).resolves.toBe(
    true,
  );
  await expect(advanceKitchenOrder(db, input.orderId, "READY")).resolves.toBe(
    false,
  );
  await expect(listKitchenOrders(observer)).resolves.toEqual([]);
});

test("cocina ignora facturas anuladas y pedidos sin factura", async () => {
  await addAdmin();
  const input = await request(builder);
  await closeSale(db, input);
  await advanceKitchenOrder(db, input.orderId, "PREPARING");
  await voidInvoice(db, { adminId: 3, folio: 1, reason: "Pedido equivocado" });
  const openId = randomUUID();
  await db.insert(orders).values({
    id: openId,
    cashierId: 1,
    revision: 0,
    kitchenState: "PREPARING",
    createdAt: new Date(),
  });

  await expect(listKitchenOrders(observer)).resolves.toEqual([]);
  await expect(advanceKitchenOrder(db, input.orderId, "READY")).resolves.toBe(
    false,
  );
  await expect(advanceKitchenOrder(db, openId, "PREPARING")).resolves.toBe(
    false,
  );
  await expect(
    db
      .select({ state: orders.kitchenState })
      .from(orders)
      .where(eq(orders.id, input.orderId)),
  ).resolves.toEqual([{ state: "READY" }]);
});

test("el ticket público conserva el detalle y muestra la anulación sin identificar al cliente", async () => {
  await addAdmin();
  await closeSale(db, { ...(await request(builder)), customerId: 1 });
  const [invoice] = await db.select().from(invoices);

  await expect(readTicket(randomUUID(), db)).resolves.toBeUndefined();
  const ticket = await readTicket(invoice.qrToken, db);
  expect(ticket).toEqual({
    number: invoice.number,
    issuedAt: invoice.issuedAt,
    totalCents: invoice.totalCents,
    voidAt: null,
    lines: [
      expect.objectContaining({
        name: "Helado armado",
        qty: 2,
        extras: expect.arrayContaining([
          expect.objectContaining({ name: "Mora", qty: 2 }),
        ]),
      }),
    ],
  });
  await voidInvoice(db, {
    adminId: 3,
    folio: invoice.number,
    reason: "Pedido equivocado",
  });
  await expect(readTicket(invoice.qrToken, db)).resolves.toEqual({
    ...ticket,
    voidAt: expect.any(Date),
  });
});

test("solo un canje concurrente consume los diez puntos y la anulación revierte el saldo", async () => {
  await addAdmin();
  await db.update(settings).set({ rewardProductId: 4 });
  for (let purchase = 0; purchase < REWARD_POINTS; purchase++) {
    await expect(
      closeSale(db, { ...(await request()), customerId: 1 }),
    ).resolves.toMatchObject({ status: "approved" });
  }

  async function points() {
    return (await customerBalances(observer, 1))[0].points;
  }
  expect(await points()).toBe(10);
  const quote = await quoteCart(db, [], 0, true);
  const redeem: CloseSaleInput = {
    ...(await request()),
    customerId: 1,
    lines: [],
    redeemReward: true,
    quoteHash: quote.quoteHash,
    payment: { method: "REWARD" },
  };
  const other: CloseSaleInput = {
    ...redeem,
    cashierId: 2,
    orderId: randomUUID(),
    attemptId: randomUUID(),
  };
  const results = await Promise.all([
    closeSale(db, redeem),
    closeSale(observer, other),
  ]);
  expect(results).toEqual(
    expect.arrayContaining([
      { status: "approved", folio: 11, totalCents: 0, changeCents: 0 },
      { status: "conflict", reason: "insufficient_points" },
    ]),
  );
  expect(await points()).toBe(0);
  const saved = await snapshot();
  expect(
    saved.payments.filter(({ method }) => method === "REWARD"),
  ).toHaveLength(1);
  expect(saved.items.filter(({ isReward }) => isReward)).toMatchObject([
    { productId: 4, qty: 1, discountCents: 100 },
  ]);
  expect(saved.stock.map(({ stockQty }) => stockQty)).toEqual([10, 7]);
  const winner = results[0].status === "approved" ? redeem : other;
  await expect(closeSale(db, winner)).resolves.toMatchObject({
    status: "approved",
    folio: 11,
  });
  expect(await snapshot()).toEqual(saved);

  const annul = { adminId: 3, reason: "Pedido equivocado" };
  await voidInvoice(db, { ...annul, folio: 1 });
  expect(await points()).toBe(-1);
  await voidInvoice(db, { ...annul, folio: 11 });
  await voidInvoice(db, { ...annul, folio: 11 });
  expect(await points()).toBe(9);
  expect((await snapshot()).stock.map(({ stockQty }) => stockQty)).toEqual([
    11, 11,
  ]);
});

test("anular devuelve lo que salió, una sola vez, y no reutiliza el folio", async () => {
  await addAdmin();
  const before = await snapshot();
  await closeSale(db, await request(builder));
  // La receta cambia después de vender: se devuelve lo vendido, no la receta.
  await db.update(recipeItems).set({ qty: 9 });

  const void1 = { adminId: 3, folio: 1, reason: "Pedido equivocado" };
  const results = await Promise.all([
    voidInvoice(db, void1),
    voidInvoice(db, void1),
  ]);
  expect(results).toEqual([{ status: "voided" }, { status: "already_voided" }]);

  const after = await snapshot();
  expect(after.stock).toEqual(before.stock);
  expect(after.invoices).toEqual([
    expect.objectContaining({
      number: 1,
      voidBy: 3,
      voidReason: "Pedido equivocado",
      voidAt: expect.any(Date),
    }),
  ]);
  expect(after.payments).toEqual([
    expect.objectContaining({ status: "APPROVED" }),
  ]);

  await db.update(recipeItems).set({ qty: 1 });
  await expect(closeSale(db, await request())).resolves.toMatchObject({
    status: "approved",
    folio: 2,
  });
});

test("un fallo a mitad de la anulación no cambia nada", async () => {
  await addAdmin();
  await closeSale(db, await request(builder));
  const sold = await snapshot();
  await db.$client.execute(`CREATE TRIGGER fallo_anular AFTER INSERT ON stock_movements
    WHEN NEW.kind = 'VOID' BEGIN SELECT RAISE(ABORT, 'fallo'); END`);
  await expect(
    voidInvoice(db, { adminId: 3, folio: 1, reason: "Prueba" }),
  ).rejects.toThrow();
  expect(await snapshot()).toEqual(sold);
});

test("un cajero no anula, sin motivo no se anula y un folio ajeno no existe", async () => {
  await addAdmin();
  await closeSale(db, await request());
  await expect(
    voidInvoice(db, { adminId: 1, folio: 1, reason: "Prueba" }),
  ).rejects.toThrow("administración");
  await expect(
    voidInvoice(db, { adminId: 3, folio: 1, reason: "  " }),
  ).rejects.toThrow(ZodError);
  await expect(
    voidInvoice(db, { adminId: 3, folio: 99, reason: "Prueba" }),
  ).resolves.toEqual({ status: "not_found" });
});

test("el descuento y el cliente quedan en la factura y cuadran al centavo", async () => {
  const lines = [{ productId: 7, qty: 1 }, ...basic];
  await db.update(products).set({ active: true });
  await db.insert(recipeItems).values({ productId: 7, supplyId: 1, qty: 1 });
  const quote = await quoteCart(db, lines, 10);
  // 100 + 4 con 10 %: descuento 10 + 0, total 94.
  expect(quote).toMatchObject({ discountCents: 10, totalCents: 94 });
  expect(quote.subtotalCents + quote.vatCents).toBe(quote.totalCents);

  await expect(
    closeSale(db, {
      ...(await request(lines)),
      discountPercent: 10,
      customerId: 1,
      quoteHash: quote.quoteHash,
      payment: { method: "CASH", receivedCents: 94 },
    }),
  ).resolves.toMatchObject({ status: "approved", totalCents: 94 });

  const saved = await snapshot();
  expect(saved.invoices[0]).toMatchObject({
    discountCents: 10,
    totalCents: 94,
    buyerName: "Cliente de prueba",
  });
  expect(saved.items.map(({ discountCents }) => discountCents)).toEqual([
    10, 0,
  ]);
});

test("rechaza un descuento fuera de rango y un total cotizado sin él", async () => {
  await expect(quoteCart(db, basic, 101)).rejects.toThrow(ZodError);
  const input = await request();
  await expect(
    closeSale(db, { ...input, discountPercent: 50 }),
  ).resolves.toMatchObject({ status: "conflict", reason: "price_changed" });
});

test("un intento guardado sin descuento se reconoce aunque se reenvíe con 0", async () => {
  const input = await request();
  const first = await closeSale(db, input);
  await expect(
    closeSale(db, { ...input, discountPercent: 0 }),
  ).resolves.toEqual(first);
});
