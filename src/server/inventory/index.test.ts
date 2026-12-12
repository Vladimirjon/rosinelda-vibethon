import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import {
  addRecipeItemAction,
  createSupplyAction,
  registerReceiptAction,
  removeRecipeItemAction,
  updateRecipeItemAction,
  updateSupplyAction,
} from "../../app/admin/inventario/actions";
import { signIn } from "../auth";
import { hashPassword } from "../auth/password";
import { getDatabase } from "../db/client";
import {
  categories,
  orders,
  products,
  recipeItems,
  sessions,
  stockMovements,
  supplies,
  users,
} from "../db/schema";
import {
  getSupplyDetail,
  listProductsWithRecipes,
  listSuppliesForAdmin,
} from ".";
import {
  formatGuayaquilDateTime,
  formatRestockLabel,
  isLowStock,
  MOVEMENT_HISTORY_LIMIT,
  type ReceiptFormState,
  restockQty,
  type SupplyFormState,
} from "./meta";

const { jar, revalidatePathMock } = vi.hoisted(() => ({
  jar: { get: vi.fn(), set: vi.fn() },
  revalidatePathMock: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));
vi.mock("next/navigation", () => ({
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
let categoryId: number;
let productId: number;
const password = "clave-inventario-prueba";

const idleSupplyState: SupplyFormState = {
  status: "idle",
  fieldErrors: {},
  values: { name: "", unit: "G", minQty: "0" },
};

const idleReceiptState: ReceiptFormState = {
  status: "idle",
  fieldErrors: {},
  qty: "",
};

function makeFormData(entries: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value);
  }
  return formData;
}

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

  const [category] = await db
    .insert(categories)
    .values({ name: "Copas" })
    .returning({ id: categories.id });
  categoryId = category.id;

  const [product] = await db
    .insert(products)
    .values({
      categoryId,
      name: "Copa de mora",
      kind: "SIMPLE",
      priceCents: 325,
      imageUrl: "",
      active: true,
      needsKitchen: true,
    })
    .returning({ id: products.id });
  productId = product.id;
});

beforeEach(async () => {
  vi.resetAllMocks();
  await db.delete(recipeItems);
  await db.delete(stockMovements);
  await db.delete(orders);
  await db.delete(supplies);
  await db.delete(sessions);
});

afterAll(() => {
  db?.$client.close();
  vi.unstubAllEnvs();
});

test("registra un ingreso sumando stock y guardando el movimiento RECEIPT en la misma transacción", async () => {
  await loginAs("admin");

  const [supply] = await db
    .insert(supplies)
    .values({ name: "Helado de mora", unit: "G", stockQty: 200, minQty: 500 })
    .returning();

  const first = await registerReceiptAction(
    supply.id,
    idleReceiptState,
    makeFormData({ qty: "500" }),
  );
  expect(first.status).toBe("saved");
  expect(first.message).toBe("Cambios guardados");
  expect(first.qty).toBe("");
  expect(revalidatePathMock).toHaveBeenCalledWith("/admin/inventario");
  expect(revalidatePathMock).toHaveBeenCalledWith(
    `/admin/inventario/${supply.id}`,
  );

  const second = await registerReceiptAction(
    supply.id,
    idleReceiptState,
    makeFormData({ qty: "150" }),
  );
  expect(second.status).toBe("saved");

  const [updated] = await db
    .select()
    .from(supplies)
    .where(eq(supplies.id, supply.id));
  expect(updated.stockQty).toBe(850);

  const movements = await db
    .select()
    .from(stockMovements)
    .where(eq(stockMovements.supplyId, supply.id));
  expect(movements).toHaveLength(2);
  expect(movements).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        supplyId: supply.id,
        orderId: null,
        actorId: adminId,
        kind: "RECEIPT",
        deltaQty: 500,
      }),
      expect.objectContaining({
        supplyId: supply.id,
        orderId: null,
        actorId: adminId,
        kind: "RECEIPT",
        deltaQty: 150,
      }),
    ]),
  );
});

test.each(["", "0", "-5", "12.5", "12,5", "abc"])(
  "rechaza la cantidad de ingreso inválida %j sin modificar stock ni registrar movimiento",
  async (badQty) => {
    await loginAs("admin");

    const [supply] = await db
      .insert(supplies)
      .values({ name: "Granola", unit: "G", stockQty: 100, minQty: 200 })
      .returning();

    const result = await registerReceiptAction(
      supply.id,
      idleReceiptState,
      makeFormData({ qty: badQty }),
    );
    expect(result.status).toBe("error");
    expect(result.fieldErrors.qty).toBeTruthy();
    expect(result.qty).toBe(badQty);

    const [stored] = await db
      .select()
      .from(supplies)
      .where(eq(supplies.id, supply.id));
    expect(stored.stockQty).toBe(100);
    expect(await db.$count(stockMovements)).toBe(0);
  },
);

test("no deja que un ingreso pase del tope de existencia", async () => {
  await loginAs("admin");
  const [supply] = await db
    .insert(supplies)
    .values({ name: "Tope", unit: "G", stockQty: 9_999_999, minQty: 0 })
    .returning();

  const result = await registerReceiptAction(
    supply.id,
    idleReceiptState,
    makeFormData({ qty: "2" }),
  );

  expect(result.message).toBe("La existencia no puede pasar de 10 000 000.");
  const [stored] = await db
    .select()
    .from(supplies)
    .where(eq(supplies.id, supply.id));
  expect(stored.stockQty).toBe(9_999_999);
  expect(await db.$count(stockMovements)).toBe(0);
});

test("ordena primero los insumos con stock bajo y calcula la reposición", async () => {
  await loginAs("admin");

  await db.insert(supplies).values([
    { name: "Azúcar", unit: "G", stockQty: 2000, minQty: 500 },
    { name: "Vasos", unit: "UNIT", stockQty: 10, minQty: 10 },
    { name: "Helado de mora", unit: "G", stockQty: 300, minQty: 500 },
    { name: "Barquillos", unit: "UNIT", stockQty: 5, minQty: 6 },
    { name: "Leche entera", unit: "ML", stockQty: 800, minQty: 400 },
  ]);

  const ordered = await listSuppliesForAdmin(db);
  expect(ordered.map((item) => item.name)).toEqual([
    "Barquillos",
    "Helado de mora",
    "Vasos",
    "Azúcar",
    "Leche entera",
  ]);

  expect(isLowStock(300, 500)).toBe(true);
  expect(restockQty(300, 500)).toBe(200);
  expect(formatRestockLabel(300, 500, "G")).toBe("Reponer 200 g");

  expect(isLowStock(10, 10)).toBe(true);
  expect(restockQty(10, 10)).toBe(0);
  expect(formatRestockLabel(10, 10, "UNIT")).toBe("Reponer 0 unidades");

  expect(isLowStock(5, 6)).toBe(true);
  expect(formatRestockLabel(5, 6, "UNIT")).toBe("Reponer 1 unidad");

  expect(isLowStock(2000, 500)).toBe(false);
  expect(restockQty(2000, 500)).toBe(0);

  // Tras ingresar stock sobre el mínimo, deja de estar primero.
  const mora = ordered.find((item) => item.name === "Helado de mora");
  if (!mora) throw new Error("Falta insumo de prueba.");
  await registerReceiptAction(
    mora.id,
    idleReceiptState,
    makeFormData({ qty: "300" }),
  );
  const afterReceipt = await listSuppliesForAdmin(db);
  expect(afterReceipt.map((item) => item.name)).toEqual([
    "Barquillos",
    "Vasos",
    "Azúcar",
    "Helado de mora",
    "Leche entera",
  ]);
});

test("crea insumo con stock 0, permite editar unidad antes de movimientos y la bloquea después", async () => {
  await loginAs("admin");

  const invalid = await createSupplyAction(
    idleSupplyState,
    makeFormData({ name: "   ", unit: "KG", minQty: "-1" }),
  );
  expect(invalid.status).toBe("error");
  expect(invalid.fieldErrors.name).toBeTruthy();
  expect(invalid.fieldErrors.unit).toBeTruthy();
  expect(invalid.fieldErrors.minQty).toBeTruthy();

  await expect(
    createSupplyAction(
      idleSupplyState,
      makeFormData({ name: "Salsa de chocolate", unit: "ML", minQty: "150" }),
    ),
  ).rejects.toThrow("Redirección a /admin/inventario?guardado=1");

  const [created] = await db.select().from(supplies);
  expect(created).toMatchObject({
    name: "Salsa de chocolate",
    unit: "ML",
    stockQty: 0,
    minQty: 150,
  });

  // Duplicado devuelve error junto al nombre.
  const duplicate = await createSupplyAction(
    idleSupplyState,
    makeFormData({ name: "Salsa de chocolate", unit: "G", minQty: "50" }),
  );
  expect(duplicate.status).toBe("error");
  expect(duplicate.fieldErrors.name).toContain("Ya existe");

  // Sin movimientos, sí permite cambiar unidad, nombre y mínimo.
  const beforeMove = await updateSupplyAction(
    created.id,
    idleSupplyState,
    makeFormData({ name: "Salsa de cacao", unit: "G", minQty: "200" }),
  );
  expect(beforeMove.status).toBe("saved");
  expect(beforeMove.message).toBe("Cambios guardados");

  // Registra ingreso para generar un movimiento.
  await registerReceiptAction(
    created.id,
    idleReceiptState,
    makeFormData({ qty: "400" }),
  );

  // Con movimientos, cambiar unidad se bloquea y no cambia en la base.
  const blocked = await updateSupplyAction(
    created.id,
    idleSupplyState,
    makeFormData({ name: "Salsa de cacao", unit: "ML", minQty: "250" }),
  );
  expect(blocked.status).toBe("error");
  expect(blocked.fieldErrors.unit).toContain("movimientos registrados");

  // Manteniendo la misma unidad, nombre y mínimo sí se actualizan.
  const renamed = await updateSupplyAction(
    created.id,
    idleSupplyState,
    makeFormData({ name: "Salsa de cacao oscuro", unit: "G", minQty: "250" }),
  );
  expect(renamed.status).toBe("saved");

  const [stored] = await db
    .select()
    .from(supplies)
    .where(eq(supplies.id, created.id));
  expect(stored).toMatchObject({
    name: "Salsa de cacao oscuro",
    unit: "G",
    stockQty: 400,
    minQty: 250,
  });
});

test("devuelve el historial más reciente primero con límite de 50 y formatea en America/Guayaquil", async () => {
  const [supply] = await db
    .insert(supplies)
    .values({
      name: "Helado de vainilla",
      unit: "G",
      stockQty: 5000,
      minQty: 500,
    })
    .returning();

  const orderId = randomUUID();
  const baseTime = Date.UTC(2026, 11, 12, 17, 0, 0);
  await db.insert(orders).values({
    id: orderId,
    cashierId,
    revision: 1,
    createdAt: new Date(baseTime),
  });

  const rows: (typeof stockMovements.$inferInsert)[] = [];
  for (let index = 0; index < 53; index++) {
    rows.push({
      supplyId: supply.id,
      orderId: null,
      actorId: adminId,
      kind: "RECEIPT",
      deltaQty: index + 1,
      createdAt: new Date(baseTime + index * 1000),
    });
  }
  rows.push({
    supplyId: supply.id,
    orderId,
    actorId: cashierId,
    kind: "SALE",
    deltaQty: -80,
    createdAt: new Date(baseTime + 54_000),
  });
  rows.push({
    supplyId: supply.id,
    orderId,
    actorId: adminId,
    kind: "VOID",
    deltaQty: 80,
    createdAt: new Date(baseTime + 55_000),
  });
  await db.insert(stockMovements).values(rows);

  const detail = await getSupplyDetail(supply.id, db);
  expect(detail).not.toBeNull();
  expect(detail?.hasMovements).toBe(true);
  expect(detail?.movements).toHaveLength(MOVEMENT_HISTORY_LIMIT);
  expect(detail?.movements[0]).toMatchObject({
    kind: "VOID",
    deltaQty: 80,
    actorUsername: "admin",
  });
  expect(detail?.movements[1]).toMatchObject({
    kind: "SALE",
    deltaQty: -80,
    actorUsername: "cajero",
  });
  expect(detail?.movements[2]).toMatchObject({
    kind: "RECEIPT",
    deltaQty: 53,
    actorUsername: "admin",
  });

  // 17:05 UTC equivale a 12:05 en America/Guayaquil (UTC-5).
  const formatted = formatGuayaquilDateTime(
    new Date(Date.UTC(2026, 11, 12, 17, 5, 0)),
  );
  expect(formatted).toContain("12/12/2026");
  expect(formatted).toContain("12:05");
});

test("administra recetas por producto: agregar, cambiar y quitar insumos", async () => {
  await loginAs("admin");

  const [mora, vaso] = await db
    .insert(supplies)
    .values([
      { name: "Helado de mora", unit: "G", stockQty: 4000, minQty: 500 },
      { name: "Vasos", unit: "UNIT", stockQty: 60, minQty: 10 },
    ])
    .returning();

  const badAdd = await addRecipeItemAction(productId, "", "0");
  expect(badAdd.ok).toBe(false);
  if (!badAdd.ok) {
    expect(badAdd.fieldErrors.supplyId).toBeTruthy();
    expect(badAdd.fieldErrors.qty).toBeTruthy();
  }

  await expect(
    addRecipeItemAction(productId, String(mora.id), "80"),
  ).resolves.toEqual({ ok: true, message: "Cambios guardados" });

  await expect(
    addRecipeItemAction(productId, String(vaso.id), "1"),
  ).resolves.toEqual({ ok: true, message: "Cambios guardados" });

  // No permite duplicar el mismo insumo en la receta.
  const duplicate = await addRecipeItemAction(productId, String(mora.id), "40");
  expect(duplicate.ok).toBe(false);
  if (!duplicate.ok) {
    expect(duplicate.fieldErrors.supplyId).toContain("ya está");
  }

  // Cambiar cantidad valida enteros positivos.
  const badUpdate = await updateRecipeItemAction(productId, mora.id, "0");
  expect(badUpdate.ok).toBe(false);

  await expect(
    updateRecipeItemAction(productId, mora.id, "100"),
  ).resolves.toEqual({ ok: true, message: "Cambios guardados" });

  // Quitar insumo.
  await expect(removeRecipeItemAction(productId, vaso.id)).resolves.toEqual({
    ok: true,
    message: "Cambios guardados",
  });

  const data = await listProductsWithRecipes(db);
  const copa = data.products.find((item) => item.id === productId);
  expect(copa?.items).toEqual([
    {
      supplyId: mora.id,
      supplyName: "Helado de mora",
      unit: "G",
      qty: 100,
    },
  ]);
});

test("un cajero no puede ejecutar ninguna acción de inventario ni recetas", async () => {
  const [supply] = await db
    .insert(supplies)
    .values({ name: "Leche", unit: "ML", stockQty: 1000, minQty: 300 })
    .returning();
  await db.insert(recipeItems).values({
    productId,
    supplyId: supply.id,
    qty: 150,
  });

  await loginAs("cajero");
  expect(adminId).not.toBe(cashierId);

  const validSupplyForm = makeFormData({
    name: "Insumo de cajero",
    unit: "G",
    minQty: "100",
  });

  await expect(
    createSupplyAction(idleSupplyState, validSupplyForm),
  ).rejects.toThrow("404");
  await expect(
    updateSupplyAction(supply.id, idleSupplyState, validSupplyForm),
  ).rejects.toThrow("404");
  await expect(
    registerReceiptAction(
      supply.id,
      idleReceiptState,
      makeFormData({ qty: "500" }),
    ),
  ).rejects.toThrow("404");
  await expect(
    addRecipeItemAction(productId, String(supply.id), "50"),
  ).rejects.toThrow("404");
  await expect(
    updateRecipeItemAction(productId, supply.id, "200"),
  ).rejects.toThrow("404");
  await expect(removeRecipeItemAction(productId, supply.id)).rejects.toThrow(
    "404",
  );

  const storedSupplies = await db.select().from(supplies);
  expect(storedSupplies).toHaveLength(1);
  expect(storedSupplies[0]).toMatchObject({
    id: supply.id,
    name: "Leche",
    stockQty: 1000,
    minQty: 300,
  });
  expect(await db.$count(stockMovements)).toBe(0);
  const storedRecipe = await db.select().from(recipeItems);
  expect(storedRecipe).toEqual([{ productId, supplyId: supply.id, qty: 150 }]);
});
