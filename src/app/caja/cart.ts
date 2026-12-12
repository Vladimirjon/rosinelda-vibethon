import type { CartLine } from "../../server/sales";

export const MAX_CART_LINES = 50;
export const MAX_LINE_QTY = 999;

export type CartOption = {
  productId: number;
  qty: number;
};

export type CartEntry = {
  key: string;
  productId: number;
  qty: number;
  options: CartOption[];
};

export type CartState = {
  orderId: string;
  entries: CartEntry[];
};

export type BuilderDraft = {
  containerId: number | null;
  flavors: Record<number, number>;
  toppings: Record<number, number>;
};

export type PaymentMethod = "CASH" | "CARD" | "TRANSFER";
export type TestCardOption = "APPROVE" | "REJECT";

export function createUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID().toLowerCase();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function normalizeOptions(
  options: readonly CartOption[] = [],
): CartOption[] {
  const counts = new Map<number, number>();
  for (const option of options) {
    if (!Number.isInteger(option.qty) || option.qty <= 0) continue;
    counts.set(
      option.productId,
      (counts.get(option.productId) ?? 0) + option.qty,
    );
  }
  return [...counts]
    .sort(([a], [b]) => a - b)
    .map(([productId, qty]) => ({
      productId,
      qty: Math.min(MAX_LINE_QTY, qty),
    }));
}

export function cartEntryKey(
  productId: number,
  options: readonly CartOption[] = [],
): string {
  const normalized = normalizeOptions(options);
  if (normalized.length === 0) return String(productId);
  const suffix = normalized
    .map((opt) => `${opt.productId}x${opt.qty}`)
    .join(",");
  return `${productId}:${suffix}`;
}

export function createEmptyCart(nextId: () => string = createUuid): CartState {
  return { orderId: nextId(), entries: [] };
}

export function addCartItem(
  state: CartState,
  item: { productId: number; qty?: number; options?: readonly CartOption[] },
  nextId: () => string = createUuid,
): CartState {
  const addQty = Math.max(1, Math.min(MAX_LINE_QTY, Math.trunc(item.qty ?? 1)));
  const options = normalizeOptions(item.options);
  const key = cartEntryKey(item.productId, options);
  const existingIndex = state.entries.findIndex((entry) => entry.key === key);

  if (existingIndex >= 0) {
    const existing = state.entries[existingIndex];
    const nextQty = Math.min(MAX_LINE_QTY, existing.qty + addQty);
    if (nextQty === existing.qty) return state;
    const entries = state.entries.map((entry, idx) =>
      idx === existingIndex ? { ...entry, qty: nextQty } : entry,
    );
    return { orderId: nextId(), entries };
  }

  if (state.entries.length >= MAX_CART_LINES) return state;
  return {
    orderId: nextId(),
    entries: [
      ...state.entries,
      { key, productId: item.productId, qty: addQty, options },
    ],
  };
}

export function setCartItemQty(
  state: CartState,
  key: string,
  qty: number,
  nextId: () => string = createUuid,
): CartState {
  const index = state.entries.findIndex((entry) => entry.key === key);
  if (index < 0) return state;

  const target = Math.trunc(qty);
  if (target <= 0) {
    return {
      orderId: nextId(),
      entries: state.entries.filter((entry) => entry.key !== key),
    };
  }

  const clamped = Math.min(MAX_LINE_QTY, target);
  if (state.entries[index].qty === clamped) return state;
  return {
    orderId: nextId(),
    entries: state.entries.map((entry, idx) =>
      idx === index ? { ...entry, qty: clamped } : entry,
    ),
  };
}

export function removeCartItem(
  state: CartState,
  key: string,
  nextId: () => string = createUuid,
): CartState {
  return setCartItemQty(state, key, 0, nextId);
}

export function toCartLines(entries: readonly CartEntry[]): CartLine[] {
  return entries.map(({ productId, qty, options }) =>
    options.length > 0
      ? {
          productId,
          qty,
          options: options.map((opt) => ({
            productId: opt.productId,
            qty: opt.qty,
          })),
        }
      : { productId, qty },
  );
}

export function countCartUnits(entries: readonly CartEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.qty, 0);
}

export function emptyBuilderDraft(
  defaultContainerId: number | null = null,
): BuilderDraft {
  return { containerId: defaultContainerId, flavors: {}, toppings: {} };
}

export function countMapUnits(
  counts: Readonly<Record<number, number>>,
): number {
  let total = 0;
  for (const qty of Object.values(counts)) {
    if (qty > 0) total += qty;
  }
  return total;
}

export function adjustOptionCount(
  counts: Readonly<Record<number, number>>,
  productId: number,
  delta: number,
  maxTotal: number,
): Record<number, number> {
  const current = counts[productId] ?? 0;
  const total = countMapUnits(counts);

  if (delta > 0) {
    const allowed = Math.min(delta, Math.max(0, maxTotal - total));
    if (allowed <= 0) return { ...counts };
    return { ...counts, [productId]: current + allowed };
  }

  if (delta < 0) {
    const nextQty = current + delta;
    const copy = { ...counts };
    if (nextQty <= 0) {
      delete copy[productId];
    } else {
      copy[productId] = nextQty;
    }
    return copy;
  }

  return { ...counts };
}

export function builderDraftToOptions(draft: BuilderDraft): CartOption[] {
  const list: CartOption[] = [];
  if (draft.containerId !== null) {
    list.push({ productId: draft.containerId, qty: 1 });
  }
  for (const [id, qty] of Object.entries(draft.flavors)) {
    if (qty > 0) list.push({ productId: Number(id), qty });
  }
  for (const [id, qty] of Object.entries(draft.toppings)) {
    if (qty > 0) list.push({ productId: Number(id), qty });
  }
  return normalizeOptions(list);
}

export function isBuilderDraftReady(
  draft: BuilderDraft,
  limits: { maxFlavorScoops: number; maxToppings: number },
): boolean {
  if (draft.containerId === null) return false;
  const scoops = countMapUnits(draft.flavors);
  const toppings = countMapUnits(draft.toppings);
  return (
    scoops >= 1 &&
    scoops <= limits.maxFlavorScoops &&
    toppings >= 0 &&
    toppings <= limits.maxToppings
  );
}

export function computeCashChange(
  totalCents: number,
  receivedCents: number | null,
): number | null {
  if (
    receivedCents === null ||
    !Number.isSafeInteger(receivedCents) ||
    receivedCents < totalCents
  ) {
    return null;
  }
  return receivedCents - totalCents;
}

export function formatVatPercent(vatBps: number): string {
  const whole = Math.trunc(vatBps / 100);
  const frac = vatBps % 100;
  if (frac === 0) return `${whole} %`;
  const trimmed = String(frac).padStart(2, "0").replace(/0+$/, "");
  return `${whole},${trimmed} %`;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}
