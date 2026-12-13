"use client";

import {
  AlertCircle,
  Minus,
  Plus,
  ShoppingBasket,
  Trash2,
  X,
} from "lucide-react";
import { useId } from "react";
import { ScoopDrop } from "../../components/brand/scoop-drop";
import { Button } from "../../components/ui/button";
import { Select } from "../../components/ui/field";
import { formatUsd } from "../../server/money";
import type { QuoteData } from "./actions";
import { type CartEntry, countCartUnits, formatVatPercent } from "./cart";
import type { PosProduct } from "./types";

const DISCOUNTS = [0, 5, 10, 15, 20, 50, 100];

export function OrderPanel({
  discount,
  onDiscount,
  entries,
  quote,
  quoteReady,
  quoteLoading,
  quoteError,
  insufficientSupplies = [],
  productNames,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
  onRetryQuote,
  onCharge,
  paymentOpen = false,
  onClose,
  dropKey,
}: {
  discount: number;
  onDiscount: (percent: number) => void;
  entries: readonly CartEntry[];
  quote: QuoteData | null;
  quoteReady: boolean;
  quoteLoading: boolean;
  quoteError: string | null;
  insufficientSupplies?: readonly string[];
  productNames: ReadonlyMap<number, PosProduct>;
  onIncrement: (key: string) => void;
  onDecrement: (key: string) => void;
  onRemove: (key: string) => void;
  onClear: () => void;
  onRetryQuote: () => void;
  onCharge: () => void;
  paymentOpen?: boolean;
  onClose?: () => void;
  dropKey: number;
}) {
  const unitCount = countCartUnits(entries);
  // El panel existe dos veces (lateral y celular): cada uno con su id.
  const discountId = useId();
  const canCharge =
    entries.length > 0 &&
    quote !== null &&
    quoteReady &&
    !quoteLoading &&
    !quoteError;

  const total =
    entries.length === 0
      ? formatUsd(0)
      : quote && quoteReady
        ? formatUsd(quote.totalCents)
        : null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-blanco">
      <div className="flex items-center justify-between gap-2 border-b border-beige px-4 py-3">
        {/* Cada producto agregado deja caer una bola a la copa. */}
        <ScoopDrop
          scoops={
            unitCount
              ? [{ id: String(dropKey), color: "var(--color-amarillo)" }]
              : []
          }
          size={36}
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-2xl leading-tight text-marron">
            Pedido actual
          </h2>
          <p className="text-[14px] text-marron-claro tabular-nums">
            {unitCount} {unitCount === 1 ? "producto" : "productos"}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {entries.length > 0 && (
            <Button
              className="px-3 text-[15px]"
              onClick={onClear}
              variant="ghost"
            >
              Vaciar
            </Button>
          )}
          {onClose && (
            <button
              aria-label="Cerrar pedido"
              data-tooltip="Cerrar pedido"
              className="inline-flex size-12 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-beige"
              onClick={onClose}
              type="button"
            >
              <X aria-hidden="true" size={22} />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {insufficientSupplies.length > 0 && (
          <div
            className="mb-4 flex items-start gap-2 rounded-lg border border-beige bg-amarillo p-3.5 text-[15px] text-marron"
            role="alert"
          >
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 shrink-0"
              size={18}
            />
            <p className="min-w-0 wrap-anywhere">
              <strong>Stock insuficiente:</strong> faltan insumos para este
              pedido ({insufficientSupplies.join(", ")}).
            </p>
          </div>
        )}

        {quoteError && (
          <div
            className="mb-4 grid gap-2.5 rounded-lg bg-amarillo p-3.5 text-[15px] font-semibold text-marron"
            role="alert"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 shrink-0"
                size={18}
              />
              <p className="min-w-0">{quoteError}</p>
            </div>
            <div>
              <Button
                className="px-3 text-[15px]"
                onClick={onRetryQuote}
                variant="secondary"
              >
                Reintentar cotización
              </Button>
            </div>
          </div>
        )}

        {entries.length === 0 ? (
          <div className="grid justify-items-start gap-2 rounded-xl bg-beige/20 p-4">
            <ShoppingBasket aria-hidden="true" className="mb-1" size={24} />
            <p className="text-lg leading-tight font-semibold">
              Empieza por el catálogo
            </p>
            <p className="max-w-[28ch] text-base leading-snug">
              Toca un producto para agregarlo al pedido.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-beige">
            {entries.map((entry, index) => {
              const quotedLine = quoteReady ? quote?.lines[index] : undefined;
              const catalogProduct = productNames.get(entry.productId);
              const lineName =
                quotedLine?.name ?? catalogProduct?.name ?? "Producto";
              const optionsSummary =
                quotedLine && quotedLine.options.length > 0
                  ? quotedLine.options
                      .map((opt) =>
                        opt.qty > 1 ? `${opt.name} x${opt.qty}` : opt.name,
                      )
                      .join(", ")
                  : entry.options.length > 0
                    ? entry.options
                        .map((opt) => {
                          const name =
                            productNames.get(opt.productId)?.name ?? "Opción";
                          return opt.qty > 1 ? `${name} x${opt.qty}` : name;
                        })
                        .join(", ")
                    : "";

              return (
                <li className="py-2 first:pt-0" key={entry.key}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg leading-tight font-semibold text-marron wrap-anywhere">
                        {lineName}
                      </p>
                      {optionsSummary && (
                        <p className="mt-0.5 text-[14px] leading-snug text-marron-claro">
                          {optionsSummary}
                        </p>
                      )}
                    </div>
                    <p className="shrink-0 text-xl leading-tight font-semibold text-marron tabular-nums">
                      {quotedLine ? formatUsd(quotedLine.amountCents) : "..."}
                    </p>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <Button
                        aria-label={`Quitar uno de ${lineName}`}
                        data-tooltip-start
                        className="size-12 px-0"
                        onClick={() => onDecrement(entry.key)}
                        variant="secondary"
                      >
                        <Minus aria-hidden="true" size={18} />
                      </Button>
                      <span className="min-w-9 text-center text-[17px] font-semibold text-marron tabular-nums">
                        {entry.qty}
                      </span>
                      <Button
                        aria-label={`Agregar uno de ${lineName}`}
                        data-tooltip-start
                        className="size-12 px-0"
                        onClick={() => onIncrement(entry.key)}
                        variant="secondary"
                      >
                        <Plus aria-hidden="true" size={18} />
                      </Button>
                    </div>

                    <Button
                      aria-label={`Eliminar ${lineName} del pedido`}
                      className="size-12 px-0"
                      onClick={() => onRemove(entry.key)}
                      variant="ghost"
                    >
                      <Trash2 aria-hidden="true" size={18} />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div
        className={
          entries.length
            ? "grid gap-2.5 border-t border-beige bg-blanco px-4 py-3"
            : "hidden"
        }
      >
        <label
          className="flex items-center justify-between gap-3 text-[15px] text-marron-claro"
          htmlFor={discountId}
        >
          Descuento
          <Select
            className="w-44! tabular-nums disabled:border-marron-claro! disabled:bg-blanco!"
            disabled={entries.length === 0}
            id={discountId}
            onChange={(event) => onDiscount(Number(event.target.value))}
            value={discount}
          >
            {DISCOUNTS.map((percent) => (
              <option key={percent} value={percent}>
                {percent ? `${percent} %` : "Sin descuento"}
              </option>
            ))}
          </Select>
        </label>

        <dl className="grid gap-1.5 text-[15px]">
          {quote && quoteReady && quote.discountCents > 0 && (
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-marron-claro">Ahorro</dt>
              <dd className="font-semibold text-marron tabular-nums">
                {formatUsd(-quote.discountCents)}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-marron-claro">Subtotal</dt>
            <dd className="font-semibold text-marron tabular-nums">
              {entries.length === 0
                ? formatUsd(0)
                : quote && quoteReady
                  ? formatUsd(quote.subtotalCents)
                  : "..."}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-marron-claro">
              IVA{quote ? ` (${formatVatPercent(quote.vatBps)})` : ""}
            </dt>
            <dd className="font-semibold text-marron tabular-nums">
              {entries.length === 0
                ? formatUsd(0)
                : quote && quoteReady
                  ? formatUsd(quote.vatCents)
                  : "..."}
            </dd>
          </div>
          <div className="mt-1 grid gap-1 border-t border-beige py-2.5">
            <dt className="text-base font-semibold">Total</dt>
            <dd className="min-h-10 font-serif text-[42px] leading-none tabular-nums">
              {total === null ? (
                <span className="align-middle font-sans text-base font-semibold">
                  {quoteError ? "Por calcular" : "Calculando..."}
                </span>
              ) : (
                <span className="order-amount block wrap-anywhere" key={total}>
                  {total}
                </span>
              )}
            </dd>
          </div>
        </dl>

        {!paymentOpen && (
          <Button
            className="counter-charge w-full text-[18px] tabular-nums"
            disabled={!canCharge}
            onClick={onCharge}
            variant="primary"
          >
            {quoteLoading && entries.length > 0
              ? "Calculando total..."
              : entries.length > 0 && quote && quoteReady
                ? `Cobrar ${formatUsd(quote.totalCents)}`
                : "Cobrar $0.00"}
          </Button>
        )}
      </div>
    </div>
  );
}
