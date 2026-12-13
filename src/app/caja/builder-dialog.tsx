"use client";

import { AlertCircle, Check, Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ScoopDrop, scoopsFrom } from "../../components/brand/scoop-drop";
import { Button } from "../../components/ui/button";
import { formatUsd } from "../../server/money";
import { quoteCartAction } from "./actions";
import {
  adjustOptionCount,
  type BuilderDraft,
  builderDraftToOptions,
  type CartOption,
  countMapUnits,
  emptyBuilderDraft,
  isBuilderDraftReady,
} from "./cart";
import type { PosProduct, PosSettings } from "./types";

export function BuilderDialog({
  product,
  initialDraft,
  containers,
  flavors,
  toppings,
  settings,
  onConfirm,
  onClose,
}: {
  product: PosProduct | null;
  initialDraft: BuilderDraft | undefined;
  containers: readonly PosProduct[];
  flavors: readonly PosProduct[];
  toppings: readonly PosProduct[];
  settings: PosSettings;
  onConfirm: (productId: number, options: CartOption[]) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const requestSeqRef = useRef(0);
  const [draft, setDraft] = useState(
    () => initialDraft ?? emptyBuilderDraft(null),
  );
  const [quotedTotalCents, setQuotedTotalCents] = useState<number | null>(null);
  const [insufficientSupplies, setInsufficientSupplies] = useState<string[]>(
    [],
  );
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const open = product !== null;
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [open]);

  const scoopsCount = countMapUnits(draft.flavors);
  const toppingsCount = countMapUnits(draft.toppings);
  const ready = isBuilderDraftReady(draft, settings);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt vuelve a pedir el total
  useEffect(() => {
    if (!product || !ready) {
      requestSeqRef.current += 1;
      setQuotedTotalCents(null);
      setInsufficientSupplies([]);
      setQuoteLoading(false);
      setQuoteError(null);
      return;
    }

    const seq = ++requestSeqRef.current;
    const options = builderDraftToOptions(draft);
    setQuoteLoading(true);
    setQuoteError(null);

    quoteCartAction([{ productId: product.id, qty: 1, options }])
      .then((result) => {
        if (requestSeqRef.current !== seq) return;
        if (result.ok) {
          setQuotedTotalCents(result.quote.totalCents);
          setInsufficientSupplies(result.insufficientSupplies);
        } else {
          setQuotedTotalCents(null);
          setInsufficientSupplies([]);
          setQuoteError(result.message);
        }
      })
      .catch(() => {
        if (requestSeqRef.current !== seq) return;
        setQuotedTotalCents(null);
        setInsufficientSupplies([]);
        setQuoteError(
          "No se pudo calcular el total. Revisa la conexión e intenta de nuevo.",
        );
      })
      .finally(() => {
        if (requestSeqRef.current === seq) {
          setQuoteLoading(false);
        }
      });
    return () => {
      requestSeqRef.current += 1;
    };
  }, [product, draft, ready, attempt]);

  function handleClose() {
    dialogRef.current?.close();
    onClose();
  }

  function handleConfirm() {
    if (!product || !ready || quotedTotalCents === null || quoteLoading) return;
    dialogRef.current?.close();
    onConfirm(product.id, builderDraftToOptions(draft));
  }

  return (
    <dialog
      aria-labelledby={product ? "builder-dialog-title" : undefined}
      className="m-auto hidden max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-xl flex-col overflow-hidden rounded-2xl border border-beige bg-blanco p-0 text-marron backdrop:bg-marron/50 open:flex"
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      ref={dialogRef}
    >
      {product && (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-beige bg-amarillo px-5 py-4">
            <div className="min-w-0">
              <h2
                className="font-serif text-[26px] leading-tight text-marron"
                id="builder-dialog-title"
              >
                {product.name}
              </h2>
              <p className="text-[15px] text-marron tabular-nums">
                Base {formatUsd(product.priceCents)}
              </p>
            </div>
            <button
              aria-label="Cerrar constructor"
              data-tooltip="Cerrar constructor"
              className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-blanco/50"
              onClick={handleClose}
              type="button"
            >
              <X aria-hidden="true" size={22} />
            </button>
          </div>

          <div className="grid flex-1 gap-6 overflow-y-auto px-5 py-5">
            <section aria-labelledby="builder-containers-heading">
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <h3
                  className="text-[18px] font-bold text-marron"
                  id="builder-containers-heading"
                >
                  Cono o copa
                </h3>
                <span className="text-[14px] text-marron-claro">Elige 1</span>
              </div>

              {containers.length === 0 ? (
                <p className="text-[15px] text-marron-claro">
                  No hay conos ni copas activos en el catálogo.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {containers.map((option) => {
                    const selected = draft.containerId === option.id;
                    return (
                      <button
                        aria-pressed={selected}
                        className={`flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-lg px-4 py-2.5 text-left text-[16px] ${
                          selected
                            ? "border-2 border-marron bg-amarillo font-semibold text-marron"
                            : "border border-marron-claro bg-blanco text-marron hover:bg-beige"
                        }`}
                        key={option.id}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            containerId: option.id,
                          }))
                        }
                        type="button"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {selected && (
                            <Check
                              aria-hidden="true"
                              className="shrink-0"
                              size={18}
                            />
                          )}
                          <span className="min-w-0">{option.name}</span>
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums">
                          +{formatUsd(option.priceCents)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section aria-labelledby="builder-flavors-heading">
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <h3
                  className="text-[18px] font-bold text-marron"
                  id="builder-flavors-heading"
                >
                  Sabores
                </h3>
                <span className="text-[14px] font-semibold text-marron-claro tabular-nums">
                  {scoopsCount} de {settings.maxFlavorScoops}{" "}
                  {settings.maxFlavorScoops === 1 ? "bola" : "bolas"}
                </span>
              </div>

              {flavors.length === 0 ? (
                <p className="text-[15px] text-marron-claro">
                  No hay sabores activos en el catálogo.
                </p>
              ) : (
                <ul className="divide-y divide-beige border-y border-beige">
                  {flavors.map((option) => {
                    const count = draft.flavors[option.id] ?? 0;
                    const canAdd = scoopsCount < settings.maxFlavorScoops;
                    return (
                      <li
                        className="flex items-center justify-between gap-3 py-2"
                        key={option.id}
                      >
                        <div className="min-w-0">
                          <p className="text-[16px] font-semibold text-marron">
                            {option.name}
                          </p>
                          <p className="text-[14px] text-marron-claro tabular-nums">
                            +{formatUsd(option.priceCents)} por bola
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            aria-label={`Quitar una bola de ${option.name}`}
                            className="size-12 px-0"
                            disabled={count === 0}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                flavors: adjustOptionCount(
                                  prev.flavors,
                                  option.id,
                                  -1,
                                  settings.maxFlavorScoops,
                                ),
                              }))
                            }
                            variant="secondary"
                          >
                            <Minus aria-hidden="true" size={18} />
                          </Button>
                          <span
                            aria-live="polite"
                            className="min-w-8 text-center text-[17px] font-semibold text-marron tabular-nums"
                          >
                            {count}
                          </span>
                          <Button
                            aria-label={`Agregar una bola de ${option.name}`}
                            className="size-12 px-0"
                            disabled={!canAdd}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                flavors: adjustOptionCount(
                                  prev.flavors,
                                  option.id,
                                  1,
                                  settings.maxFlavorScoops,
                                ),
                              }))
                            }
                            variant="secondary"
                          >
                            <Plus aria-hidden="true" size={18} />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {settings.maxToppings > 0 && toppings.length > 0 && (
              <section aria-labelledby="builder-toppings-heading">
                <div className="mb-2.5 flex items-baseline justify-between gap-2">
                  <h3
                    className="text-[18px] font-bold text-marron"
                    id="builder-toppings-heading"
                  >
                    Toppings
                  </h3>
                  <span className="text-[14px] font-semibold text-marron-claro tabular-nums">
                    {toppingsCount} de {settings.maxToppings} (opcional)
                  </span>
                </div>

                <ul className="divide-y divide-beige border-y border-beige">
                  {toppings.map((option) => {
                    const count = draft.toppings[option.id] ?? 0;
                    const canAdd = toppingsCount < settings.maxToppings;
                    return (
                      <li
                        className="flex items-center justify-between gap-3 py-2"
                        key={option.id}
                      >
                        <div className="min-w-0">
                          <p className="text-[16px] font-semibold text-marron">
                            {option.name}
                          </p>
                          <p className="text-[14px] text-marron-claro tabular-nums">
                            +{formatUsd(option.priceCents)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            aria-label={`Quitar topping ${option.name}`}
                            className="size-12 px-0"
                            disabled={count === 0}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                toppings: adjustOptionCount(
                                  prev.toppings,
                                  option.id,
                                  -1,
                                  settings.maxToppings,
                                ),
                              }))
                            }
                            variant="secondary"
                          >
                            <Minus aria-hidden="true" size={18} />
                          </Button>
                          <span
                            aria-live="polite"
                            className="min-w-8 text-center text-[17px] font-semibold text-marron tabular-nums"
                          >
                            {count}
                          </span>
                          <Button
                            aria-label={`Agregar topping ${option.name}`}
                            className="size-12 px-0"
                            disabled={!canAdd}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                toppings: adjustOptionCount(
                                  prev.toppings,
                                  option.id,
                                  1,
                                  settings.maxToppings,
                                ),
                              }))
                            }
                            variant="secondary"
                          >
                            <Plus aria-hidden="true" size={18} />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {insufficientSupplies.length > 0 && (
              <p
                className="flex items-start gap-2.5 rounded-lg bg-amarillo px-4 py-3 text-[15px] text-marron"
                role="alert"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={18}
                />
                <span className="min-w-0 wrap-anywhere">
                  <strong>Stock insuficiente:</strong>{" "}
                  {insufficientSupplies.join(", ")}.
                </span>
              </p>
            )}

            {quoteError && (
              <p
                className="flex items-start gap-2.5 rounded-lg bg-amarillo px-4 py-3 text-[15px] font-semibold text-marron"
                role="alert"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={18}
                />
                <span>{quoteError}</span>
                <Button
                  onClick={() => setAttempt((n) => n + 1)}
                  variant="ghost"
                >
                  Reintentar
                </Button>
              </p>
            )}
          </div>

          <div className="grid gap-3 border-t border-beige bg-blanco px-5 py-4">
            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <ScoopDrop
                  cone={/cono/i.test(
                    containers.find(({ id }) => id === draft.containerId)
                      ?.name ?? "",
                  )}
                  scoops={scoopsFrom(flavors, draft.flavors)}
                  size={56}
                />
                <span className="text-[16px] font-semibold text-marron">
                  Total del helado
                </span>
              </div>
              {ready && !quoteLoading && quotedTotalCents !== null ? (
                <span className="font-serif text-[26px] leading-none text-marron tabular-nums">
                  {formatUsd(quotedTotalCents)}
                </span>
              ) : (
                <span className="text-[15px] text-marron-claro">
                  {!ready
                    ? "Elige opciones"
                    : quoteLoading
                      ? "Calculando..."
                      : "Sin precio"}
                </span>
              )}
            </div>

            {!ready && (
              <p className="text-[14px] text-marron-claro">
                Selecciona un cono o una copa y al menos una bola de sabor.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button onClick={handleClose} variant="secondary">
                Cancelar
              </Button>
              <Button
                className="flex-1 sm:flex-none"
                disabled={!ready || quoteLoading || quotedTotalCents === null}
                onClick={handleConfirm}
                variant="accent"
              >
                {quotedTotalCents !== null && !quoteLoading
                  ? `Agregar (${formatUsd(quotedTotalCents)})`
                  : "Agregar al pedido"}
              </Button>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
