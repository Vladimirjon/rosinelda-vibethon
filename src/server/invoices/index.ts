import {
  and,
  count,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { type createDatabase, getDatabase } from "../db/client";
import {
  invoices,
  orderItemOptions,
  orderItems,
  orders,
  payments,
  products,
  users,
} from "../db/schema";

import { shiftShopDay, shopDate, shopDayStart, shopMidnight } from "./format";

type Database = Awaited<ReturnType<typeof createDatabase>>;

export const INVOICE_LIST_LIMIT = 100;

export type InvoiceFilter = "todas" | "vigentes" | "anuladas";

export const paymentLabels = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
  REWARD: "Canje de puntos",
} as const;

export function invoiceFilters(
  params: Record<string, string | string[] | undefined>,
  now = new Date(),
) {
  const value = (key: string) => {
    const entry = params[key];
    return typeof entry === "string" ? entry : "";
  };
  const q = value("q").trim().slice(0, 64);
  const status = value("estado");
  const estado: InvoiceFilter =
    status === "vigentes" || status === "anuladas" ? status : "todas";
  const payment = value("medio");
  const medio = Object.keys(paymentLabels).find((key) => key === payment) as
    | keyof typeof paymentLabels
    | undefined;
  const requested = value("periodo");
  const fromDate = shopMidnight(value("desde"));
  const toDate = shopMidnight(value("hasta"));
  const periodo =
    !fromDate &&
    !toDate &&
    (requested === "hoy" || requested === "ayer" || requested === "7d")
      ? requested
      : undefined;
  const today = shopDayStart(now);
  const start = periodo
    ? shiftShopDay(today, periodo === "7d" ? -6 : periodo === "ayer" ? -1 : 0)
    : fromDate;
  const end = periodo
    ? shiftShopDay(today, periodo === "ayer" ? 0 : 1)
    : toDate && shiftShopDay(toDate, 1);
  return {
    q,
    estado,
    medio,
    periodo,
    start,
    end,
    desde: fromDate && !periodo ? shopDate(fromDate) : "",
    hasta: toDate && !periodo ? shopDate(toDate) : "",
  };
}

export async function listInvoices(
  filters: ReturnType<typeof invoiceFilters>,
  database?: Database,
) {
  const db = database ?? (await getDatabase());
  const folio = /^#?(\d{1,9})$/.exec(filters.q)?.[1];
  const term = filters.q.replace(/[!%_]/g, "!$&");
  const condition = and(
    filters.estado === "vigentes" ? isNull(invoices.voidAt) : undefined,
    filters.estado === "anuladas" ? isNotNull(invoices.voidAt) : undefined,
    filters.medio ? eq(payments.method, filters.medio) : undefined,
    filters.start ? gte(invoices.issuedAt, filters.start) : undefined,
    filters.end ? lt(invoices.issuedAt, filters.end) : undefined,
    term
      ? or(
          folio ? eq(invoices.number, Number(folio)) : undefined,
          sql`${invoices.buyerName} like ${`%${term}%`} escape '!'`,
        )
      : undefined,
  );
  const payment = eq(payments.id, invoices.paymentId);
  const [rows, [totals]] = await db.batch([
    db
      .select({
        number: invoices.number,
        issuedAt: invoices.issuedAt,
        buyerName: invoices.buyerName,
        totalCents: invoices.totalCents,
        voidAt: invoices.voidAt,
        method: payments.method,
      })
      .from(invoices)
      .innerJoin(payments, payment)
      .where(condition)
      .orderBy(desc(invoices.number))
      .limit(INVOICE_LIST_LIMIT),
    db
      .select({
        count: count(),
        // Las anuladas se listan, pero no son dinero del resultado.
        totalCents:
          sql<number>`coalesce(sum(case when ${invoices.voidAt} is null then ${invoices.totalCents} else 0 end), 0)`.mapWith(
            Number,
          ),
      })
      .from(invoices)
      .innerJoin(payments, payment)
      .where(condition),
  ]);
  return { rows, ...totals };
}

export async function readCashierToday(
  db: Database,
  cashierId: number,
  now: Date,
) {
  const start = shopDayStart(now);
  const [totals] = await db
    .select({
      count: count(),
      totalCents: sql<number>`coalesce(sum(${invoices.totalCents}), 0)`.mapWith(
        Number,
      ),
    })
    .from(invoices)
    .innerJoin(orders, eq(orders.id, invoices.orderId))
    .where(
      and(
        eq(orders.cashierId, cashierId),
        isNull(invoices.voidAt),
        gte(invoices.issuedAt, start),
        lt(invoices.issuedAt, shiftShopDay(start, 1)),
      ),
    );
  return totals;
}

export async function readInvoice(folio: number) {
  const db = await getDatabase();
  const [row] = await db
    .select({
      invoice: invoices,
      method: payments.method,
      cashReceivedCents: payments.cashReceivedCents,
      transferReference: payments.transferDemoRef,
      voidedBy: users.username,
    })
    .from(invoices)
    .innerJoin(payments, eq(payments.id, invoices.paymentId))
    .leftJoin(users, eq(users.id, invoices.voidBy))
    .where(eq(invoices.number, folio));
  if (!row) return;

  return { ...row, lines: await readInvoiceLines(db, row.invoice.orderId) };
}

export async function readTicket(token: string, database?: Database) {
  // Un token es un UUID: lo demás ni llega a la base.
  if (!token || token.length > 36) return;
  const db = database ?? (await getDatabase());
  const [ticket] = await db
    .select({
      orderId: invoices.orderId,
      number: invoices.number,
      issuedAt: invoices.issuedAt,
      totalCents: invoices.totalCents,
      voidAt: invoices.voidAt,
    })
    .from(invoices)
    .where(eq(invoices.qrToken, token));
  if (!ticket) return;

  const { orderId, ...publicFields } = ticket;
  return { ...publicFields, lines: await readInvoiceLines(db, orderId) };
}

async function readInvoiceLines(db: Database, orderId: string) {
  const [items, options] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(orderItems.id),
    db
      .select({
        orderItemId: orderItemOptions.orderItemId,
        productId: orderItemOptions.productId,
        name: orderItemOptions.nameSnapshot,
        qty: orderItemOptions.qtyPerUnit,
        priceCents: orderItemOptions.priceCentsSnapshot,
        kind: products.kind,
      })
      .from(orderItemOptions)
      .innerJoin(orderItems, eq(orderItems.id, orderItemOptions.orderItemId))
      .innerJoin(products, eq(products.id, orderItemOptions.productId))
      .where(eq(orderItems.orderId, orderId)),
  ]);

  return items.map((item) => {
    const extras = options.filter((option) => option.orderItemId === item.id);
    const unitCents = extras.reduce(
      (sum, extra) => sum + (extra.priceCents ?? 0) * extra.qty,
      item.priceCentsSnapshot ?? 0,
    );
    return {
      id: item.id,
      name: item.nameSnapshot ?? "Producto",
      qty: item.qty,
      unitCents,
      amountCents: unitCents * item.qty,
      extras: extras.map((extra) => ({
        id: extra.productId,
        name: extra.name ?? "Opción",
        qty: extra.qty,
        kind: extra.kind,
      })),
    };
  });
}
