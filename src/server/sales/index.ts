import {
  attemptSale,
  type CloseSaleInput,
  type CloseSaleResult,
  closeSchema,
} from "./close";
import type { SalesDb } from "./quote";
import { attemptVoid, type VoidInput, voidSchema } from "./void";

export {
  type CloseSaleInput,
  type CloseSaleResult,
  SaleConfirmationPendingError,
} from "./close";
export { type CartLine, quoteCart } from "./quote";
export type { VoidResult } from "./void";

let localWrites = Promise.resolve();

// libSQL local 0.18.0 puede dejar una sentencia activa al fallar BEGIN por contención.
function serialized<T>(db: SalesDb, operation: () => Promise<T>): Promise<T> {
  if (db.$client.protocol !== "file") return operation();
  const result = localWrites.then(operation);
  localWrites = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export async function closeSale(
  db: SalesDb,
  rawInput: CloseSaleInput,
): Promise<CloseSaleResult> {
  const input = closeSchema.parse(rawInput);
  return serialized(db, () => attemptSale(db, input));
}

export async function voidInvoice(db: SalesDb, rawInput: VoidInput) {
  const input = voidSchema.parse(rawInput);
  return serialized(db, () => attemptVoid(db, input));
}
