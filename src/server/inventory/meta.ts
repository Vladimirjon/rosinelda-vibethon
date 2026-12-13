import type { stockMovements, supplies } from "../db/schema";

export type SupplyUnit = (typeof supplies.$inferSelect)["unit"];
export type MovementKind = (typeof stockMovements.$inferSelect)["kind"];

export const SUPPLY_UNITS = [
  "G",
  "ML",
  "UNIT",
] as const satisfies readonly SupplyUnit[];

export const SUPPLY_UNIT_LABELS: Readonly<Record<SupplyUnit, string>> = {
  G: "Gramos (g)",
  ML: "Mililitros (ml)",
  UNIT: "Unidades",
};

export const SUPPLY_UNIT_SHORT: Readonly<Record<SupplyUnit, string>> = {
  G: "g",
  ML: "ml",
  UNIT: "unidades",
};

export const MOVEMENT_KIND_LABELS: Readonly<Record<MovementKind, string>> = {
  RECEIPT: "Ingreso",
  SALE: "Venta",
  VOID: "Anulación",
};

export const MAX_SUPPLY_NAME_LENGTH = 120;
export const MAX_STOCK_QTY = 10_000_000;
export const MOVEMENT_HISTORY_LIMIT = 50;

const guayaquilFormatter = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatQtyUnit(qty: number, unit: SupplyUnit) {
  if (unit === "UNIT") {
    return `${qty} ${qty === 1 ? "unidad" : "unidades"}`;
  }
  return `${qty} ${SUPPLY_UNIT_SHORT[unit]}`;
}

export function isLowStock(stockQty: number, minQty: number) {
  return stockQty <= minQty;
}

export function restockQty(stockQty: number, minQty: number) {
  return Math.max(0, minQty - stockQty);
}

export function formatRestockLabel(
  stockQty: number,
  minQty: number,
  unit: SupplyUnit,
) {
  const missing = restockQty(stockQty, minQty);
  return missing ? `Reponer ${formatQtyUnit(missing, unit)}` : "En el mínimo";
}

export function formatMovementDelta(deltaQty: number, unit: SupplyUnit) {
  const sign = deltaQty > 0 ? "+" : "-";
  return `${sign}${formatQtyUnit(Math.abs(deltaQty), unit)}`;
}

export function formatGuayaquilDateTime(value: Date | number) {
  const date = value instanceof Date ? value : new Date(value);
  return guayaquilFormatter.format(date);
}

export function stockBarMetrics(stockQty: number, minQty: number) {
  const scaleMax = Math.max(stockQty, minQty * 2, 1);
  const stockPct = Math.min(100, Math.round((stockQty / scaleMax) * 100));
  const minPct = Math.min(100, Math.round((minQty / scaleMax) * 100));
  return {
    stockPct,
    minPct,
    low: isLowStock(stockQty, minQty),
  };
}

export type SupplyField = "name" | "unit" | "minQty";
export type SupplyFieldErrors = Partial<Record<SupplyField, string>>;

export type SupplyFormValues = {
  name: string;
  unit: SupplyUnit;
  minQty: string;
};

export type SupplyFormState = {
  status: "idle" | "error" | "saved";
  message?: string;
  fieldErrors: SupplyFieldErrors;
  values: SupplyFormValues;
  noticeId?: number;
};

export type ReceiptField = "qty";
export type ReceiptFieldErrors = Partial<Record<ReceiptField, string>>;

export type ReceiptFormState = {
  status: "idle" | "error" | "saved";
  message?: string;
  fieldErrors: ReceiptFieldErrors;
  qty: string;
  noticeId?: number;
};

export type RecipeField = "supplyId" | "qty";
export type RecipeFieldErrors = Partial<Record<RecipeField, string>>;

export type RecipeActionResult =
  | { ok: true; message: string }
  | { ok: false; message?: string; fieldErrors: RecipeFieldErrors };
