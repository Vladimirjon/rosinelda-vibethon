import { describe, expect, test } from "vitest";
import {
  addCartItem,
  adjustOptionCount,
  builderDraftToOptions,
  cartEntryKey,
  computeCashChange,
  countCartUnits,
  createEmptyCart,
  emptyBuilderDraft,
  formatVatPercent,
  isBuilderDraftReady,
  normalizeSearchText,
  removeCartItem,
  setCartItemQty,
  toCartLines,
} from "./cart";

function idSequence() {
  let n = 0;
  return () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
}

describe("lógica pura del carrito de caja", () => {
  test("agrega productos simples, agrupa repetidos y cambia orderId en cada cambio", () => {
    const nextId = idSequence();
    const empty = createEmptyCart(nextId);
    expect(empty.entries).toEqual([]);

    const one = addCartItem(empty, { productId: 10, qty: 1 }, nextId);
    expect(one.orderId).not.toBe(empty.orderId);
    expect(one.entries).toHaveLength(1);
    expect(one.entries[0]).toMatchObject({ productId: 10, qty: 1 });

    const two = addCartItem(one, { productId: 10, qty: 2 }, nextId);
    expect(two.orderId).not.toBe(one.orderId);
    expect(two.entries).toHaveLength(1);
    expect(two.entries[0].qty).toBe(3);

    const withSecond = addCartItem(two, { productId: 20, qty: 1 }, nextId);
    expect(withSecond.entries).toHaveLength(2);
    expect(countCartUnits(withSecond.entries)).toBe(4);
  });

  test("normaliza opciones del constructor y distingue combinaciones distintas", () => {
    const nextId = idSequence();
    const cart0 = createEmptyCart(nextId);
    const cart1 = addCartItem(
      cart0,
      {
        productId: 2,
        qty: 1,
        options: [
          { productId: 5, qty: 1 },
          { productId: 3, qty: 1 },
          { productId: 4, qty: 1 },
          { productId: 4, qty: 1 },
        ],
      },
      nextId,
    );
    const cart2 = addCartItem(
      cart1,
      {
        productId: 2,
        qty: 1,
        options: [
          { productId: 3, qty: 1 },
          { productId: 4, qty: 2 },
          { productId: 5, qty: 1 },
        ],
      },
      nextId,
    );
    expect(cart2.entries).toHaveLength(1);
    expect(cart2.entries[0].qty).toBe(2);
    expect(cart2.entries[0].options).toEqual([
      { productId: 3, qty: 1 },
      { productId: 4, qty: 2 },
      { productId: 5, qty: 1 },
    ]);

    const cart3 = addCartItem(
      cart2,
      {
        productId: 2,
        qty: 1,
        options: [
          { productId: 6, qty: 1 },
          { productId: 4, qty: 1 },
        ],
      },
      nextId,
    );
    expect(cart3.entries).toHaveLength(2);
    expect(cartEntryKey(2, cart2.entries[0].options)).not.toBe(
      cartEntryKey(2, cart3.entries[1].options),
    );
  });

  test("actualiza cantidades, quita líneas al llegar a cero y solo envía ids y cantidades", () => {
    const nextId = idSequence();
    let cart = createEmptyCart(nextId);
    cart = addCartItem(cart, { productId: 1, qty: 2 }, nextId);
    const key = cart.entries[0].key;

    const unchanged = setCartItemQty(cart, key, 2, nextId);
    expect(unchanged).toBe(cart);

    const updated = setCartItemQty(cart, key, 5, nextId);
    expect(updated.orderId).not.toBe(cart.orderId);
    expect(updated.entries[0].qty).toBe(5);
    expect(toCartLines(updated.entries)).toEqual([{ productId: 1, qty: 5 }]);

    const removed = removeCartItem(updated, key, nextId);
    expect(removed.orderId).not.toBe(updated.orderId);
    expect(removed.entries).toEqual([]);
  });

  test("respeta los máximos del constructor para bolas y toppings", () => {
    const limits = { maxFlavorScoops: 3, maxToppings: 2 };
    let draft = emptyBuilderDraft(100);
    expect(isBuilderDraftReady(draft, limits)).toBe(false);

    draft = {
      ...draft,
      flavors: adjustOptionCount(draft.flavors, 10, 2, limits.maxFlavorScoops),
    };
    draft = {
      ...draft,
      flavors: adjustOptionCount(draft.flavors, 11, 2, limits.maxFlavorScoops),
    };
    expect(draft.flavors).toEqual({ 10: 2, 11: 1 });
    expect(isBuilderDraftReady(draft, limits)).toBe(true);

    draft = {
      ...draft,
      toppings: adjustOptionCount(draft.toppings, 20, 3, limits.maxToppings),
    };
    expect(draft.toppings).toEqual({ 20: 2 });
    expect(builderDraftToOptions(draft)).toEqual([
      { productId: 10, qty: 2 },
      { productId: 11, qty: 1 },
      { productId: 20, qty: 2 },
      { productId: 100, qty: 1 },
    ]);

    draft = {
      ...draft,
      flavors: adjustOptionCount(draft.flavors, 11, -1, limits.maxFlavorScoops),
    };
    expect(draft.flavors).toEqual({ 10: 2 });
  });

  test("calcula vuelto, formato de IVA y búsqueda sin tildes", () => {
    expect(computeCashChange(375, null)).toBeNull();
    expect(computeCashChange(375, 374)).toBeNull();
    expect(computeCashChange(375, 375)).toBe(0);
    expect(computeCashChange(375, 1000)).toBe(625);

    expect(formatVatPercent(1500)).toBe("15 %");
    expect(formatVatPercent(1250)).toBe("12,5 %");
    expect(formatVatPercent(0)).toBe("0 %");

    expect(normalizeSearchText("  Guanábana  ")).toBe("guanabana");
  });
});
