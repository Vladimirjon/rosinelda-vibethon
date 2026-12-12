import { and, eq, gte, isNull, lt, lte } from "drizzle-orm";
import { type createDatabase, getDatabase } from "../db/client";
import {
  invoices,
  orderItemOptions,
  orderItems,
  payments,
  supplies,
} from "../db/schema";

export type PanelRange = "hoy" | "7d" | "30d";
type PanelDatabase = Awaited<ReturnType<typeof createDatabase>>;

const rangeDays: Record<PanelRange, number> = {
  hoy: 1,
  "7d": 7,
  "30d": 30,
};

const paymentMethods = [
  { method: "CASH", label: "Efectivo" },
  { method: "CARD", label: "Tarjeta" },
  { method: "TRANSFER", label: "Transferencia" },
] as const;

function dayBounds(range: PanelRange, now: Date) {
  const guayaquilNow = new Date(now.getTime() - 5 * 60 * 60 * 1000);
  const year = guayaquilNow.getUTCFullYear();
  const month = guayaquilNow.getUTCMonth();
  const day = guayaquilNow.getUTCDate();
  const start = Date.UTC(year, month, day - rangeDays[range] + 1, 5);
  const end = Date.UTC(year, month, day + 1, 5);
  return { start: new Date(start), end: new Date(end) };
}

function addSafe(total: number, amount: number) {
  const result = total + amount;
  if (!Number.isSafeInteger(result)) {
    throw new RangeError("El total del panel excede el rango seguro.");
  }
  return result;
}

export async function readPanelData(
  range: PanelRange = "hoy",
  now = new Date(),
  database?: PanelDatabase,
) {
  const db = database ?? (await getDatabase());
  const { start, end } = dayBounds(range, now);
  // La misma condición para todas las cifras. Sin listas de ids: con muchas
  // facturas superaría el límite de variables de la base.
  const current = and(
    isNull(invoices.voidAt),
    gte(invoices.issuedAt, start),
    lt(invoices.issuedAt, end),
  );
  // batch es una sola transacción: una anulación a mitad no descuadra las cifras.
  const [selected, items, options, lowSupplies] = await db.batch([
    db
      .select({ totalCents: invoices.totalCents, method: payments.method })
      .from(invoices)
      .innerJoin(
        payments,
        and(
          eq(payments.id, invoices.paymentId),
          eq(payments.orderId, invoices.orderId),
        ),
      )
      .where(current),
    db
      .select({
        itemId: orderItems.id,
        id: orderItems.productId,
        name: orderItems.nameSnapshot,
        qty: orderItems.qty,
        priceCents: orderItems.priceCentsSnapshot,
        discountCents: orderItems.discountCents,
      })
      .from(orderItems)
      .innerJoin(invoices, eq(invoices.orderId, orderItems.orderId))
      .where(current),
    db
      .select({
        itemId: orderItemOptions.orderItemId,
        id: orderItemOptions.productId,
        name: orderItemOptions.nameSnapshot,
        qtyPerUnit: orderItemOptions.qtyPerUnit,
        itemQty: orderItems.qty,
        priceCents: orderItemOptions.priceCentsSnapshot,
      })
      .from(orderItemOptions)
      .innerJoin(orderItems, eq(orderItems.id, orderItemOptions.orderItemId))
      .innerJoin(invoices, eq(invoices.orderId, orderItems.orderId))
      .where(current),
    db
      .select({
        id: supplies.id,
        name: supplies.name,
        unit: supplies.unit,
        stockQty: supplies.stockQty,
        minQty: supplies.minQty,
      })
      .from(supplies)
      .where(lte(supplies.stockQty, supplies.minQty))
      .orderBy(supplies.name),
  ]);

  let totalCents = 0;
  const paymentAmounts = new Map(
    paymentMethods.map(({ method }) => [method, 0]),
  );
  for (const invoice of selected) {
    totalCents = addSafe(totalCents, invoice.totalCents);
    if (invoice.method === "REWARD") continue;
    const amount = paymentAmounts.get(invoice.method);
    if (amount === undefined) throw new Error("Forma de pago desconocida.");
    paymentAmounts.set(invoice.method, addSafe(amount, invoice.totalCents));
  }

  const bestSellers = new Map<
    string,
    { key: string; name: string; units: number; amountCents: number }
  >();
  function addProduct(
    id: number,
    name: string | null,
    units: number,
    amountCents: number,
  ) {
    if (!name || !Number.isSafeInteger(units) || units < 1) {
      throw new Error("Falta el nombre o la cantidad de un producto vendido.");
    }
    if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
      throw new Error("El importe de un producto vendido no es válido.");
    }
    const key = `${id}:${name}`;
    const product = bestSellers.get(key) ?? {
      key,
      name,
      units: 0,
      amountCents: 0,
    };
    product.units = addSafe(product.units, units);
    product.amountCents = addSafe(product.amountCents, amountCents);
    bestSellers.set(key, product);
  }

  // Descuento que no cabe en el producto base: baja de sus opciones.
  const leftover = new Map<number, number>();
  for (const item of items) {
    if (item.priceCents === null) {
      throw new Error("Falta el precio guardado de un producto vendido.");
    }
    const base = item.priceCents * item.qty;
    leftover.set(item.itemId, Math.max(0, item.discountCents - base));
    addProduct(
      item.id,
      item.name,
      item.qty,
      Math.max(0, base - item.discountCents),
    );
  }
  for (const option of options) {
    if (option.priceCents === null) {
      throw new Error("Falta el precio guardado de una opción vendida.");
    }
    const units = option.qtyPerUnit * option.itemQty;
    const gross = option.priceCents * units;
    const applied = Math.min(gross, leftover.get(option.itemId) ?? 0);
    leftover.set(option.itemId, (leftover.get(option.itemId) ?? 0) - applied);
    addProduct(option.id, option.name, units, gross - applied);
  }

  return {
    range,
    totalCents,
    invoiceCount: selected.length,
    averageTicketCents: selected.length
      ? Math.round(totalCents / selected.length)
      : 0,
    payments: paymentMethods.map(({ method, label }) => ({
      label,
      amountCents: paymentAmounts.get(method) ?? 0,
    })),
    products: [...bestSellers.values()]
      .sort(
        (a, b) =>
          b.units - a.units ||
          b.amountCents - a.amountCents ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 8),
    lowSupplies,
  };
}
