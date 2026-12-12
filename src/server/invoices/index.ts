import { and, desc, eq, isNotNull, isNull, like, or } from "drizzle-orm";
import { getDatabase } from "../db/client";
import {
  invoices,
  orderItemOptions,
  orderItems,
  payments,
  users,
} from "../db/schema";

export const INVOICE_LIST_LIMIT = 100;

export type InvoiceFilter = "todas" | "vigentes" | "anuladas";

export const paymentLabels = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
  TRANSFER: "Transferencia",
  REWARD: "Canje de puntos",
} as const;

export async function listInvoices(query: string, filter: InvoiceFilter) {
  const db = await getDatabase();
  const term = query.trim().slice(0, 64);
  const folio = /^#?(\d{1,9})$/.exec(term)?.[1];
  const byStatus =
    filter === "vigentes"
      ? isNull(invoices.voidAt)
      : filter === "anuladas"
        ? isNotNull(invoices.voidAt)
        : undefined;
  const byTerm = !term
    ? undefined
    : or(
        folio ? eq(invoices.number, Number(folio)) : undefined,
        like(invoices.buyerName, `%${term}%`),
      );
  return db
    .select({
      number: invoices.number,
      issuedAt: invoices.issuedAt,
      buyerName: invoices.buyerName,
      totalCents: invoices.totalCents,
      voidAt: invoices.voidAt,
    })
    .from(invoices)
    .where(and(byStatus, byTerm))
    .orderBy(desc(invoices.number))
    .limit(INVOICE_LIST_LIMIT);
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

  const [items, options] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, row.invoice.orderId))
      .orderBy(orderItems.id),
    db
      .select({
        orderItemId: orderItemOptions.orderItemId,
        productId: orderItemOptions.productId,
        name: orderItemOptions.nameSnapshot,
        qty: orderItemOptions.qtyPerUnit,
        priceCents: orderItemOptions.priceCentsSnapshot,
      })
      .from(orderItemOptions)
      .innerJoin(orderItems, eq(orderItems.id, orderItemOptions.orderItemId))
      .where(eq(orderItems.orderId, row.invoice.orderId)),
  ]);

  const lines = items.map((item) => {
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
      amountCents: unitCents * item.qty - item.discountCents,
      extras: extras.map((extra) => ({
        id: extra.productId,
        name: extra.name ?? "Opción",
        qty: extra.qty,
      })),
    };
  });
  return { ...row, lines };
}
