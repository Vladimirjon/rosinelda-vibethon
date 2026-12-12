import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { LibsqlError } from "@libsql/client";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  customers,
  invoiceCounter,
  invoices,
  orders,
  payments,
  users,
} from "../db/schema";
import {
  consumeStock,
  InsufficientStockError,
  readDemand,
  saveOrder,
} from "./order";
import {
  CartCatalogError,
  cartSchema,
  hash,
  readQuote,
  type SalesDb,
  type SalesTx,
} from "./quote";

export { type CartLine, quoteCart } from "./quote";

let localWrites = Promise.resolve();
const uuid = z.uuid().transform((value) => value.toLowerCase());
const closeSchema = z.object({
  cashierId: z.int().positive(),
  orderId: uuid,
  revision: z.int().nonnegative(),
  attemptId: uuid,
  lines: cartSchema,
  quoteHash: z.string().regex(/^[0-9a-f]{64}$/),
  customerId: z.int().positive().optional(),
  payment: z.discriminatedUnion("method", [
    z.strictObject({
      method: z.literal("CASH"),
      receivedCents: z.int().nonnegative(),
    }),
    z.strictObject({
      method: z.literal("CARD"),
      testCard: z.enum(["APPROVE", "REJECT"]),
    }),
    z.strictObject({
      method: z.literal("TRANSFER"),
      reference: z.string().trim().min(1),
    }),
  ]),
});

export type CloseSaleInput = z.input<typeof closeSchema>;
type SaleInput = z.output<typeof closeSchema>;

export type CloseSaleResult =
  | {
      status: "approved";
      folio: number;
      totalCents: number;
      changeCents: number;
    }
  | { status: "rejected"; reason: string }
  | {
      status: "conflict";
      reason:
        | "price_changed"
        | "already_invoiced"
        | "key_reused"
        | "stale_revision";
      folio?: number;
    }
  | { status: "insufficient_stock"; supplies: string[] };

export class SaleConfirmationPendingError extends Error {
  constructor(
    readonly attemptId: string,
    cause: unknown,
  ) {
    super("Confirmación pendiente. Reintenta con la misma clave de pago.", {
      cause,
    });
  }
}

function approved(
  folio: number,
  totalCents: number,
  cashReceivedCents: number | null,
): CloseSaleResult {
  return {
    status: "approved",
    folio,
    totalCents,
    changeCents: (cashReceivedCents ?? totalCents) - totalCents,
  };
}

function rejected(): CloseSaleResult {
  return { status: "rejected", reason: "La tarjeta de prueba fue rechazada." };
}

async function readAttempt(
  tx: SalesTx,
  input: SaleInput,
  requestHash: string,
): Promise<CloseSaleResult | undefined> {
  const [saved] = await tx
    .select({
      payment: payments,
      folio: invoices.number,
      invoicePaymentId: invoices.paymentId,
    })
    .from(payments)
    .leftJoin(invoices, eq(invoices.orderId, payments.orderId))
    .where(eq(payments.id, input.attemptId));
  if (!saved) return;

  const { payment, folio } = saved;
  if (
    payment.actorId !== input.cashierId ||
    payment.orderId !== input.orderId
  ) {
    return { status: "conflict", reason: "key_reused" };
  }
  if (payment.requestHash !== requestHash) {
    return {
      status: "conflict",
      reason: "key_reused",
      ...(folio === null ? {} : { folio }),
    };
  }
  if (payment.status === "REJECTED") return rejected();
  if (folio === null || saved.invoicePaymentId !== payment.id) {
    throw new Error("El pago aprobado no tiene factura.");
  }
  return approved(folio, payment.amountCents, payment.cashReceivedCents);
}

async function payableQuote(tx: SalesTx, input: SaleInput) {
  try {
    const priced = await readQuote(tx, input.lines);
    if (priced.quote.quoteHash === input.quoteHash) return priced;
  } catch (error) {
    if (!(error instanceof CartCatalogError)) throw error;
  }
}

async function writeSale(
  tx: SalesTx,
  input: SaleInput,
  requestHash: string,
): Promise<CloseSaleResult> {
  const { orderId, cashierId, revision, payment, customerId } = input;
  // Venden el cajero y el administrador: ambos tienen la caja en su menú.
  const [seller] = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, cashierId), eq(users.active, true)));
  if (!seller)
    throw new Error("El usuario no está autorizado para cerrar ventas.");

  const previous = await readAttempt(tx, input, requestHash);
  if (previous) return previous;

  const [saved] = await tx
    .select({ order: orders, folio: invoices.number })
    .from(orders)
    .leftJoin(invoices, eq(invoices.orderId, orders.id))
    .where(eq(orders.id, orderId));
  if (saved) {
    if (saved.order.cashierId !== cashierId)
      throw new Error("El pedido pertenece a otro cajero.");
    if (saved.folio !== null)
      return {
        status: "conflict",
        reason: "already_invoiced",
        folio: saved.folio,
      };
    if (saved.order.revision !== revision)
      return { status: "conflict", reason: "stale_revision" };
  }

  const priced = await payableQuote(tx, input);
  if (!priced) return { status: "conflict", reason: "price_changed" };
  const { config, quote, needsKitchen } = priced;
  const { lines, subtotalCents, vatCents, totalCents, vatBps } = quote;
  const cashReceivedCents =
    payment.method === "CASH" ? payment.receivedCents : null;
  if (cashReceivedCents !== null && cashReceivedCents < totalCents) {
    throw new z.ZodError([
      {
        code: "custom",
        path: ["payment", "receivedCents"],
        message: "El efectivo recibido es menor que el total.",
      },
    ]);
  }

  const buyer =
    customerId === undefined
      ? undefined
      : (
          await tx.select().from(customers).where(eq(customers.id, customerId))
        )[0];
  if (customerId !== undefined && !buyer)
    throw new Error("El cliente no existe.");

  const demand = await readDemand(tx, lines);
  const missing = demand.filter(
    ({ supply, units }) => BigInt(supply.stockQty) < units,
  );
  if (missing.length)
    return {
      status: "insufficient_stock",
      supplies: missing.map(({ supply }) => supply.name),
    };

  const denied = payment.method === "CARD" && payment.testCard === "REJECT";
  const now = new Date();
  await saveOrder(
    tx,
    saved?.order,
    {
      id: orderId,
      cashierId,
      customerId: customerId ?? null,
      revision,
      createdAt: now,
      kitchenState: !denied && needsKitchen ? "PREPARING" : null,
    },
    lines,
    !denied,
  );

  if (!denied) await consumeStock(tx, demand, orderId, cashierId, now);
  await tx.insert(payments).values({
    id: input.attemptId,
    orderId,
    actorId: cashierId,
    requestHash,
    method: payment.method,
    status: denied ? "REJECTED" : "APPROVED",
    amountCents: totalCents,
    cashReceivedCents,
    transferDemoRef: payment.method === "TRANSFER" ? payment.reference : null,
    rejectionCode: denied ? "CARD_REJECTED" : null,
    createdAt: now,
  });
  if (denied) return rejected();

  const [counter] = await tx
    .update(invoiceCounter)
    .set({ lastNumber: sql`${invoiceCounter.lastNumber} + 1` })
    .where(eq(invoiceCounter.id, 1))
    .returning({ folio: invoiceCounter.lastNumber });
  if (!counter) throw new Error("Falta el contador de facturas.");

  await tx.insert(invoices).values({
    number: counter.folio,
    orderId,
    paymentId: input.attemptId,
    issuedAt: now,
    issuerName: config.shopName,
    issuerDemoRuc: config.demoRuc,
    buyerName: buyer?.displayName ?? "Consumidor final",
    buyerDemoDocument: buyer?.demoDocument,
    vatBps,
    discountCents: 0,
    subtotalCents,
    vatCents,
    totalCents,
    pointsDelta: 0,
    qrToken: randomUUID(),
  });
  return approved(counter.folio, totalCents, cashReceivedCents);
}

function isBusy(error: unknown): boolean {
  if (
    error instanceof LibsqlError &&
    /^SQLITE_(BUSY|LOCKED)(_|$)/.test(error.code)
  )
    return true;
  return error instanceof Error && !!error.cause && isBusy(error.cause);
}

async function recoverAttempt(
  db: SalesDb,
  input: SaleInput,
  requestHash: string,
  cause: unknown,
) {
  try {
    const saved = await db.transaction((tx) =>
      readAttempt(tx, input, requestHash),
    );
    if (saved) return saved;
  } catch (error) {
    throw new SaleConfirmationPendingError(input.attemptId, error);
  }
  throw new SaleConfirmationPendingError(input.attemptId, cause);
}

async function attemptSale(
  db: SalesDb,
  input: SaleInput,
): Promise<CloseSaleResult> {
  const requestHash = hash(input);

  for (let retry = 0; ; retry++) {
    let confirmingPayment = false;
    try {
      return await db.transaction(async (tx) => {
        const result = await writeSale(tx, input, requestHash);
        confirmingPayment =
          result.status === "approved" || result.status === "rejected";
        return result;
      });
    } catch (error) {
      if (confirmingPayment)
        return recoverAttempt(db, input, requestHash, error);
      if (error instanceof InsufficientStockError) {
        return { status: "insufficient_stock", supplies: [error.supplyName] };
      }
      if (!isBusy(error) || retry === 5) throw error;
      await delay(20 * 2 ** retry);
    }
  }
}

export async function closeSale(
  db: SalesDb,
  rawInput: CloseSaleInput,
): Promise<CloseSaleResult> {
  const input = closeSchema.parse(rawInput);
  if (db.$client.protocol !== "file") return attemptSale(db, input);

  // libSQL local 0.18.0 puede dejar una sentencia activa al fallar BEGIN por contención.
  const result = localWrites.then(() => attemptSale(db, input));
  localWrites = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
