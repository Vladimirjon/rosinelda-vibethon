"use client";

import {
  AlertCircle,
  Minus,
  Plus,
  ShoppingBasket,
  Trash2,
  X,
} from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "../../components/ui/button";
import { Select } from "../../components/ui/field";
import { formatUsd } from "../../server/money";
import type { QuoteData } from "./actions";
import { type CartEntry, countCartUnits, formatVatPercent } from "./cart";
import type { PosProduct } from "./types";

const DISCOUNTS = [0, 5, 10, 15, 20, 50, 100];

export function OrderPanel({
  cup,
  discount,
  onDiscount,
  entries,
  quote,
  quoteReady,
  quoteLoading,
  quoteError,
  productNames,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
  onRetryQuote,
  onCharge,
  onClose,
  showChargeButton = true,
}: {
  cup?: ReactNode;
  discount: number;
  onDiscount: (percent: number) => void;
  entries: readonly CartEntry[];
  quote: QuoteData | null;
  quoteReady: boolean;
  quoteLoading: boolean;
  quoteError: string | null;
  productNames: ReadonlyMap<number, PosProduct>;
  onIncrement: (key: string) => void;
  onDecrement: (key: string) => void;
  onRemove: (key: string) => void;
  onClear: () => void;
  onRetryQuote: () => void;
  onCharge: () => void;
  onClose?: () => void;
  showChargeButton?: boolean;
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

  return (
    <div className="flex h-full min-h-0 flex-col bg-blanco">
      <div className="flex items-center justify-between gap-2 border-b border-beige px-5 py-3.5">
        {cup}
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-2xl leading-tight text-marron">
            Pedido
          </h2>
          <p className="text-[14px] text-marron-claro tabular-nums">
            {unitCount === 0
              ? "Sin productos"
              : `${unitCount} ${unitCount === 1 ? "producto" : "productos"}`}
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
              className="inline-flex size-12 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-beige"
              onClick={onClose}
              type="button"
            >
              <X aria-hidden="true" size={22} />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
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
          <div className="grid justify-items-center gap-2 py-12 text-center">
            <ShoppingBasket
              aria-hidden="true"
              className="text-marron-claro"
              size={36}
            />
            <p className="text-[18px] font-semibold text-marron">
              Pedido sin productos
            </p>
            <p className="max-w-[28ch] text-[15px] text-marron-claro">
              Toca un producto del catálogo para agregarlo y calcular el total.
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
                <li className="py-3.5 first:pt-0" key={entry.key}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[16px] leading-snug font-semibold text-marron wrap-anywhere">
                        {lineName}
                      </p>
                      {optionsSummary && (
                        <p className="mt-0.5 text-[14px] leading-snug text-marron-claro">
                          {optionsSummary}
                        </p>
                      )}
                    </div>
                    <p className="shrink-0 text-[16px] font-semibold text-marron tabular-nums">
                      {quotedLine ? formatUsd(quotedLine.amountCents) : "..."}
                    </p>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <Button
                        aria-label={`Quitar uno de ${lineName}`}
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

      <div className="grid gap-3 border-t border-beige bg-blanco px-5 py-4">
        <label
          className="flex items-center justify-between gap-3 text-[15px] text-marron-claro"
          htmlFor={discountId}
        >
          Descuento
          <Select
            className="!w-44 tabular-nums"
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
          <div className="flex items-baseline justify-between gap-2 border-t border-beige pt-2 text-[20px]">
            <dt className="font-bold text-marron">Total</dt>
            <dd className="font-serif text-2xl leading-none text-marron tabular-nums">
              {entries.length === 0
                ? formatUsd(0)
                : quote && quoteReady
                  ? formatUsd(quote.totalCents)
                  : "Calculando..."}
            </dd>
          </div>
        </dl>

        {showChargeButton && (
          <Button
            className="w-full text-[18px] tabular-nums"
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
