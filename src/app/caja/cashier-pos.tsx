"use client";

import { Search, ShoppingBasket, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { categoryColor } from "../../components/brand/category-color";
import { OfflineNotice } from "../../components/offline-notice";
import type { StaffRole } from "../../components/staff/nav";
import { StaffPage } from "../../components/staff/staff-page";
import { Button } from "../../components/ui/button";
import { controlClassName } from "../../components/ui/field";
import { formatUsd } from "../../server/money";
import { type QuoteData, quoteCartAction } from "./actions";
import { BuilderDialog } from "./builder-dialog";
import {
  addCartItem,
  type CartOption,
  type CartState,
  countCartUnits,
  createEmptyCart,
  normalizeSearchText,
  removeCartItem,
  setCartItemQty,
  toCartLines,
} from "./cart";
import { OrderPanel } from "./order-panel";
import { PaymentDialog } from "./payment-dialog";
import { ProductTile } from "./product-tile";
import type { PosProduct, PosSettings } from "./types";

export function CashierPos({
  customers,
  role,
  sellableProducts,
  containers,
  flavors,
  toppings,
  settings,
}: {
  customers: readonly { id: number; name: string }[];
  role: StaffRole;
  sellableProducts: readonly PosProduct[];
  containers: readonly PosProduct[];
  flavors: readonly PosProduct[];
  toppings: readonly PosProduct[];
  settings: PosSettings;
}) {
  const [cart, setCart] = useState<CartState>(() => createEmptyCart());
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [query, setQuery] = useState("");
  const [hiddenBefore, setHiddenBefore] = useState(false);
  const [hiddenAfter, setHiddenAfter] = useState(false);
  const [builderProduct, setBuilderProduct] = useState<PosProduct | null>(null);
  const [mobileOrderOpen, setMobileOrderOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [quoteOrderId, setQuoteOrderId] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [hasInteracted, setHasInteracted] = useState(false);

  const [discount, setDiscount] = useState(0);

  const quoteSeqRef = useRef(0);
  const mobileOrderDialogRef = useRef<HTMLDialogElement>(null);
  const categoryNavRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = mobileOrderDialogRef.current;
    if (!el) return;
    if (mobileOrderOpen) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [mobileOrderOpen]);

  const categories = useMemo(() => {
    const seen = new Map<number, string>();
    for (const product of sellableProducts) {
      if (!seen.has(product.categoryId)) {
        seen.set(product.categoryId, product.categoryName);
      }
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [sellableProducts]);

  const hasQuery = Boolean(query.trim());

  useEffect(() => {
    const nav = categoryNavRef.current;
    if (!nav) return;

    const updateFade = () => {
      setHiddenBefore(nav.scrollLeft > 1);
      setHiddenAfter(nav.scrollWidth - nav.clientWidth - nav.scrollLeft > 1);
    };

    const observer = new ResizeObserver(() => {
      const index = categories.findIndex(({ id }) => id === selectedCategoryId);
      const active = !hasQuery && nav.children[index + 1];
      if (active) {
        const viewport = nav.getBoundingClientRect();
        const tab = active.getBoundingClientRect();
        const right = tab.right - viewport.right + 20;
        const left = tab.left - viewport.left - 20;
        nav.scrollLeft += left < 0 ? left : Math.max(0, right);
      }
      updateFade();
    });
    observer.observe(nav);
    nav.addEventListener("scroll", updateFade);
    return () => {
      observer.disconnect();
      nav.removeEventListener("scroll", updateFade);
    };
  }, [categories, hasQuery, selectedCategoryId]);

  const productById = useMemo(() => {
    const map = new Map<number, PosProduct>();
    for (const item of sellableProducts) map.set(item.id, item);
    for (const item of containers) map.set(item.id, item);
    for (const item of flavors) map.set(item.id, item);
    for (const item of toppings) map.set(item.id, item);
    return map;
  }, [sellableProducts, containers, flavors, toppings]);

  const visibleProducts = useMemo(() => {
    const term = normalizeSearchText(query);
    return sellableProducts.filter((product) => {
      if (term) {
        return normalizeSearchText(product.name).includes(term);
      }
      if (selectedCategoryId !== null) {
        return product.categoryId === selectedCategoryId;
      }
      return true;
    });
  }, [sellableProducts, selectedCategoryId, query]);

  const qtyByProductId = useMemo(() => {
    const counts = new Map<number, number>();
    for (const entry of cart.entries) {
      counts.set(
        entry.productId,
        (counts.get(entry.productId) ?? 0) + entry.qty,
      );
    }
    return counts;
  }, [cart.entries]);

  const requestQuote = useCallback(
    async (targetCart: CartState): Promise<QuoteData | null> => {
      if (targetCart.entries.length === 0) {
        quoteSeqRef.current += 1;
        setQuote(null);
        setQuoteOrderId(targetCart.orderId);
        setQuoteLoading(false);
        setQuoteError(null);
        return null;
      }

      const seq = ++quoteSeqRef.current;
      setQuoteLoading(true);
      setQuoteError(null);

      try {
        const result = await quoteCartAction(
          toCartLines(targetCart.entries),
          discount,
        );
        if (quoteSeqRef.current !== seq) return null;

        if (result.ok) {
          setQuote(result.quote);
          setQuoteOrderId(targetCart.orderId);
          return result.quote;
        }
        setQuote(null);
        setQuoteOrderId(null);
        setQuoteError(result.message);
        return null;
      } catch {
        if (quoteSeqRef.current !== seq) return null;
        setQuote(null);
        setQuoteOrderId(null);
        setQuoteError(
          "No se pudo calcular el total. Revisa la conexión e intenta de nuevo.",
        );
        return null;
      } finally {
        if (quoteSeqRef.current === seq) {
          setQuoteLoading(false);
        }
      }
    },
    [discount],
  );

  useEffect(() => {
    void requestQuote(cart);
  }, [cart, requestQuote]);

  // Un pedido vacío no conserva el descuento del anterior.
  useEffect(() => {
    if (cart.entries.length === 0) setDiscount(0);
  }, [cart.entries.length]);

  const unitCount = countCartUnits(cart.entries);
  const quoteReady = quoteOrderId === cart.orderId;

  useEffect(() => {
    if (!hasInteracted) return;
    if (cart.entries.length === 0) {
      setAnnouncement("Pedido vacío, total $0.00.");
      return;
    }
    if (quote && quoteReady && !quoteLoading) {
      setAnnouncement(
        `Total actualizado: ${formatUsd(quote.totalCents)}, ${unitCount} ${unitCount === 1 ? "producto" : "productos"}.`,
      );
    }
  }, [
    hasInteracted,
    cart.entries.length,
    quote,
    quoteReady,
    quoteLoading,
    unitCount,
  ]);

  function handleSelectProduct(product: PosProduct) {
    setHasInteracted(true);
    if (product.kind === "BUILDER") {
      setBuilderProduct(product);
      return;
    }
    setCart((prev) => addCartItem(prev, { productId: product.id, qty: 1 }));
  }

  function handleConfirmBuilder(productId: number, options: CartOption[]) {
    setHasInteracted(true);
    setCart((prev) => addCartItem(prev, { productId, qty: 1, options }));
    setBuilderProduct(null);
  }

  function handleIncrement(key: string) {
    setHasInteracted(true);
    setCart((prev) => {
      const target = prev.entries.find((item) => item.key === key);
      if (!target) return prev;
      return setCartItemQty(prev, key, target.qty + 1);
    });
  }

  function handleDecrement(key: string) {
    setHasInteracted(true);
    setCart((prev) => {
      const target = prev.entries.find((item) => item.key === key);
      if (!target) return prev;
      return setCartItemQty(prev, key, target.qty - 1);
    });
  }

  function handleRemove(key: string) {
    setHasInteracted(true);
    setCart((prev) => removeCartItem(prev, key));
  }

  function handleClearCart() {
    setHasInteracted(true);
    setCart(createEmptyCart());
    setDiscount(0);
  }

  function handleOpenPayment() {
    if (cart.entries.length === 0 || !quote || !quoteReady || quoteLoading) {
      return;
    }
    setMobileOrderOpen(false);
    setPaymentOpen(true);
  }

  function handleNewSale() {
    setPaymentOpen(false);
    setMobileOrderOpen(false);
    setCart(createEmptyCart());
    setDiscount(0);
  }

  async function handlePriceChanged() {
    return requestQuote(cart);
  }

  async function handleStaleOrder() {
    const nextOrderId = createEmptyCart().orderId;
    setCart((prev) => ({ orderId: nextOrderId, entries: prev.entries }));
    return nextOrderId;
  }

  const canCharge =
    cart.entries.length > 0 &&
    quote !== null &&
    quoteReady &&
    !quoteLoading &&
    !quoteError;

  const search = (
    <div className="relative w-full max-w-md">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-marron-claro"
        size={20}
      />
      <input
        aria-label="Buscar producto"
        className={controlClassName(false, "pr-12 pl-11")}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Buscar producto"
        type="search"
        value={query}
      />
      {query && (
        <button
          aria-label="Limpiar búsqueda"
          className="absolute top-0 right-0 inline-flex size-12 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-beige"
          onClick={() => setQuery("")}
          type="button"
        >
          <X aria-hidden="true" size={18} />
        </button>
      )}
    </div>
  );

  const counter = (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,28%)]">
      <p aria-atomic="true" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <section
        aria-label="Catálogo de caja"
        className="min-w-0 px-4 pt-4 pb-24 md:px-6 lg:pb-8"
      >
        <div className="grid gap-3">
          <div className="lg:hidden">{search}</div>

          <div
            className="category-strip relative min-w-0"
            data-after={hiddenAfter}
            data-before={hiddenBefore}
          >
            <nav
              aria-label="Categorías"
              className="flex gap-2 overflow-x-auto whitespace-nowrap"
              ref={categoryNavRef}
            >
              <button
                aria-pressed={selectedCategoryId === null && !query.trim()}
                className="category-tab"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setQuery("");
                }}
                type="button"
              >
                Todas
              </button>
              {categories.map((category) => {
                const active =
                  selectedCategoryId === category.id && !query.trim();
                return (
                  <button
                    aria-pressed={active}
                    className="category-tab"
                    data-family={categoryColor(category.name)}
                    key={category.id}
                    onClick={() => {
                      setSelectedCategoryId(category.id);
                      setQuery("");
                    }}
                    type="button"
                  >
                    {category.name}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {visibleProducts.length === 0 ? (
          <div className="grid justify-items-start gap-3 py-10">
            <p className="text-[17px] text-marron">
              {query.trim()
                ? `No hay productos que coincidan con "${query.trim()}".`
                : "No hay productos activos disponibles en caja."}
            </p>
            {query.trim() && (
              <Button onClick={() => setQuery("")} variant="secondary">
                Ver todos los productos
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-4 grid auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((product) => (
              <ProductTile
                inCartQty={qtyByProductId.get(product.id) ?? 0}
                key={product.id}
                onSelect={handleSelectProduct}
                product={product}
              />
            ))}
          </div>
        )}
      </section>

      <aside
        aria-label="Pedido actual"
        className="hidden border-l border-beige bg-blanco lg:sticky lg:top-(--staff-header-height) lg:flex lg:h-[calc(100dvh-var(--staff-header-height))] lg:flex-col"
      >
        <OrderPanel
          entries={cart.entries}
          onCharge={handleOpenPayment}
          discount={discount}
          onClear={handleClearCart}
          onDecrement={handleDecrement}
          onDiscount={setDiscount}
          onIncrement={handleIncrement}
          onRemove={handleRemove}
          onRetryQuote={() => void requestQuote(cart)}
          productNames={productById}
          quote={quote}
          quoteError={quoteError}
          quoteLoading={quoteLoading}
          quoteReady={quoteReady}
        />
      </aside>

      {!mobileOrderOpen && !paymentOpen && (
        <div className="fixed right-0 bottom-[calc(64px+env(safe-area-inset-bottom))] left-0 z-10 flex items-center justify-between gap-2 border-t border-beige bg-blanco px-3 py-2 md:bottom-0 md:left-(--staff-sidebar-width) md:px-6 lg:hidden">
          <div className="hidden min-w-0 sm:block">
            <p className="text-[13px] text-marron-claro tabular-nums">
              {unitCount === 0
                ? "Pedido vacío"
                : `${unitCount} ${unitCount === 1 ? "producto" : "productos"}`}
            </p>
            <p className="font-serif text-[22px] leading-tight text-marron tabular-nums">
              {cart.entries.length === 0
                ? formatUsd(0)
                : quote && quoteReady
                  ? formatUsd(quote.totalCents)
                  : "..."}
            </p>
          </div>

          <Button
            className="shrink-0 px-3 text-[15px] tabular-nums"
            onClick={() => setMobileOrderOpen(true)}
            variant="secondary"
          >
            <ShoppingBasket aria-hidden="true" size={18} />
            <span>Ver pedido{unitCount > 0 ? ` (${unitCount})` : ""}</span>
          </Button>

          <Button
            className="counter-charge min-w-0 flex-1 px-3.5 text-[16px] tabular-nums sm:flex-none sm:px-5"
            disabled={!canCharge}
            onClick={handleOpenPayment}
            variant="primary"
          >
            {quoteLoading && cart.entries.length > 0
              ? "Calculando..."
              : cart.entries.length > 0 && quote && quoteReady
                ? `Cobrar ${formatUsd(quote.totalCents)}`
                : "Cobrar $0.00"}
          </Button>
        </div>
      )}

      <dialog
        aria-label="Pedido a pantalla completa"
        className="fixed inset-0 m-0 hidden h-dvh max-h-none w-screen max-w-none flex-col border-0 bg-blanco p-0 text-marron open:flex lg:hidden"
        onCancel={(event) => {
          event.preventDefault();
          setMobileOrderOpen(false);
        }}
        ref={mobileOrderDialogRef}
      >
        {mobileOrderOpen && <OfflineNotice />}
        {mobileOrderOpen && (
          <OrderPanel
            entries={cart.entries}
            onCharge={handleOpenPayment}
            discount={discount}
            onClear={handleClearCart}
            onClose={() => setMobileOrderOpen(false)}
            onDecrement={handleDecrement}
            onDiscount={setDiscount}
            onIncrement={handleIncrement}
            onRemove={handleRemove}
            onRetryQuote={() => void requestQuote(cart)}
            productNames={productById}
            quote={quote}
            quoteError={quoteError}
            quoteLoading={quoteLoading}
            quoteReady={quoteReady}
          />
        )}
      </dialog>

      <BuilderDialog
        containers={containers}
        flavors={flavors}
        onClose={() => setBuilderProduct(null)}
        onConfirm={handleConfirmBuilder}
        product={builderProduct}
        settings={settings}
        toppings={toppings}
      />

      <PaymentDialog
        customers={customers}
        discountPercent={discount}
        entries={cart.entries}
        onClose={() => setPaymentOpen(false)}
        onNewSale={handleNewSale}
        onPriceChanged={handlePriceChanged}
        onStaleOrder={handleStaleOrder}
        open={paymentOpen}
        orderId={cart.orderId}
        quote={quoteReady ? quote : null}
      />
    </div>
  );

  return (
    <StaffPage
      headerTools={
        <div className="mr-auto hidden w-full max-w-md lg:block">{search}</div>
      }
      path="/caja"
      user={{ role }}
    >
      {counter}
    </StaffPage>
  );
}
