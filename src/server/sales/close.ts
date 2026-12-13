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
import { customerBalances, REWARD_POINTS } from "./points";
import {
  CartCatalogError,
  discountSchema,
  hash,
  readQuote,
  rewardCartSchema,
  type SalesDb,
  type SalesTx,
} from "./quote";

const MAX_TRANSFER_REF_LENGTH = 64;
const MAX_CASH_RECEIVED_CENTS = 100_000_000;
const MAX_BUSY_RETRIES = 7;

const uuid = z.uuid().transform((value) => value.toLowerCase());

export const closeSchema = z
  .object({
    cashierId: z.int().positive(),
    orderId: uuid,
    revision: z.int().nonnegative(),
    attemptId: uuid,
    lines: rewardCartSchema,
    redeemReward: z
      .boolean()
      .optional()
      .transform((value) => value || undefined),
    // Sin descuento el campo no existe: así un intento guardado antes conserva
    // su huella y reenviarlo sigue devolviendo la misma factura.
    discountPercent: discountSchema.transform((value) => value || undefined),
    quoteHash: z.string().regex(/^[0-9a-f]{64}$/),
    customerId: z.int().positive().optional(),
    payment: z.discriminatedUnion("method", [
      z.strictObject({
        method: z.literal("CASH"),
        receivedCents: z.int().nonnegative().max(MAX_CASH_RECEIVED_CENTS),
      }),
      z.strictObject({
        method: z.literal("CARD"),
        testCard: z.enum(["APPROVE", "REJECT"]),
      }),
      z.strictObject({
        method: z.literal("TRANSFER"),
        reference: z.string().trim().min(1).max(MAX_TRANSFER_REF_LENGTH),
      }),
      z.strictObject({ method: z.literal("REWARD") }),
    ]),
  })
  .refine((input) => input.redeemReward || input.lines.length > 0, {
    path: ["lines"],
    message: "El carrito está vacío.",
  });

export type CloseSaleInput = z.input<typeof closeSchema>;
export type SaleInput = z.output<typeof closeSchema>;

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
        | "stale_revision"
        | "insufficient_points"
        | "unknown_customer";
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

export type AttemptOptions = {
  sleep?: (ms: number) => Promise<unknown>;
  random?: () => number;
};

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
    const priced = await readQuote(
      tx,
      input.lines,
      input.discountPercent,
      input.redeemReward,
    );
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
  } else if (revision !== 0) {
    return { status: "conflict", reason: "stale_revision" };
  }

  const priced = await payableQuote(tx, input);
  if (!priced) return { status: "conflict", reason: "price_changed" };
  const { config, quote, needsKitchen } = priced;
  const { lines, subtotalCents, vatCents, totalCents, vatBps } = quote;
  const cashReceivedCents =
    payment.method === "CASH" ? payment.receivedCents : null;
  if (
    (payment.method === "REWARD") !==
    (Boolean(input.redeemReward) && totalCents === 0)
  ) {
    throw new z.ZodError([
      {
        code: "custom",
        path: ["payment"],
        message: "El medio de pago no coincide con el total del canje.",
      },
    ]);
  }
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
  if (customerId !== undefined && !buyer) {
    return { status: "conflict", reason: "unknown_customer" };
  }

  if (input.redeemReward) {
    const [balance] = buyer ? await customerBalances(tx, buyer.id) : [];
    if (!balance || balance.points < REWARD_POINTS) {
      return { status: "conflict", reason: "insufficient_points" };
    }
  }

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
    discountCents: quote.discountCents,
    subtotalCents,
    vatCents,
    totalCents,
    pointsDelta: input.redeemReward
      ? -REWARD_POINTS
      : Number(Boolean(buyer) && totalCents > 0),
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

function busyDelayMs(retry: number, random: () => number) {
  const base = 35 * 2 ** retry;
  return Math.round(base * (1 + 0.25 * random()));
}

export async function retryOnBusy<T>(
  operation: () => Promise<T>,
  options?: AttemptOptions,
): Promise<T> {
  const sleep = options?.sleep ?? delay;
  const random = options?.random ?? Math.random;
  for (let retry = 0; ; retry++) {
    try {
      return await operation();
    } catch (error) {
      if (!isBusy(error) || retry === MAX_BUSY_RETRIES) throw error;
      await sleep(busyDelayMs(retry, random));
    }
  }
}

async function recoverAttempt(
  db: SalesDb,
  input: SaleInput,
  requestHash: string,
  cause: unknown,
  options?: AttemptOptions,
) {
  try {
    const saved = await retryOnBusy(
      () => db.transaction((tx) => readAttempt(tx, input, requestHash)),
      options,
    );
    if (saved) return saved;
  } catch (error) {
    throw new SaleConfirmationPendingError(input.attemptId, error);
  }
  throw new SaleConfirmationPendingError(input.attemptId, cause);
}

export async function attemptSale(
  db: SalesDb,
  input: SaleInput,
  options?: AttemptOptions,
): Promise<CloseSaleResult> {
  const requestHash = hash(input);
  const sleep = options?.sleep ?? delay;
  const random = options?.random ?? Math.random;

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
        return recoverAttempt(db, input, requestHash, error, options);
      if (error instanceof InsufficientStockError) {
        return { status: "insufficient_stock", supplies: error.supplies };
      }
      if (!isBusy(error) || retry === MAX_BUSY_RETRIES) throw error;
      await sleep(busyDelayMs(retry, random));
    }
  }
}
