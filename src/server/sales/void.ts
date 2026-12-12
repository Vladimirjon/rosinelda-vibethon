import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { invoices, stockMovements, supplies, users } from "../db/schema";
import { retryOnBusy } from "./close";
import type { SalesDb, SalesTx } from "./quote";

export const voidSchema = z.object({
  adminId: z.int().positive(),
  folio: z.int().positive(),
  reason: z.string().trim().min(3).max(200),
});

export type VoidInput = z.input<typeof voidSchema>;

export type VoidResult =
  | { status: "voided" }
  | { status: "already_voided" }
  | { status: "not_found" };

async function returnStock(
  tx: SalesTx,
  orderId: string,
  adminId: number,
  now: Date,
) {
  // Se devuelve lo que salió, no lo que diga la receta de hoy.
  const sold = await tx
    .select({
      supplyId: stockMovements.supplyId,
      deltaQty: stockMovements.deltaQty,
    })
    .from(stockMovements)
    .where(
      and(eq(stockMovements.orderId, orderId), eq(stockMovements.kind, "SALE")),
    );
  for (const { supplyId, deltaQty } of sold) {
    await tx
      .update(supplies)
      .set({ stockQty: sql`${supplies.stockQty} + ${-deltaQty}` })
      .where(eq(supplies.id, supplyId));
    await tx.insert(stockMovements).values({
      supplyId,
      orderId,
      actorId: adminId,
      kind: "VOID",
      deltaQty: -deltaQty,
      createdAt: now,
    });
  }
}

async function writeVoid(
  tx: SalesTx,
  { adminId, folio, reason }: z.output<typeof voidSchema>,
): Promise<VoidResult> {
  const [admin] = await tx
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, adminId),
        eq(users.role, "ADMIN"),
        eq(users.active, true),
      ),
    );
  if (!admin) throw new Error("Solo la administración puede anular facturas.");

  const now = new Date();
  // La condición void_at IS NULL hace que solo una anulación gane.
  const [marked] = await tx
    .update(invoices)
    .set({ voidAt: now, voidBy: adminId, voidReason: reason })
    .where(and(eq(invoices.number, folio), isNull(invoices.voidAt)))
    .returning({ orderId: invoices.orderId });
  if (!marked) {
    const [existing] = await tx
      .select({ number: invoices.number })
      .from(invoices)
      .where(eq(invoices.number, folio));
    return { status: existing ? "already_voided" : "not_found" };
  }

  await returnStock(tx, marked.orderId, adminId, now);
  return { status: "voided" };
}

/** Repetirla es seguro: la segunda vez responde "already_voided". */
export function attemptVoid(db: SalesDb, input: z.output<typeof voidSchema>) {
  return retryOnBusy(() => db.transaction((tx) => writeVoid(tx, input)));
}
