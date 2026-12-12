import {
  attemptSale,
  type CloseSaleInput,
  type CloseSaleResult,
  closeSchema,
} from "./close";
import type { SalesDb } from "./quote";

export {
  type CloseSaleInput,
  type CloseSaleResult,
  SaleConfirmationPendingError,
} from "./close";
export { type CartLine, quoteCart } from "./quote";

let localWrites = Promise.resolve();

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
