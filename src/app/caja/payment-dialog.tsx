"use client";

import {
  AlertCircle,
  ArrowLeftRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { OfflineNotice } from "../../components/offline-notice";
import { Button, buttonClassName } from "../../components/ui/button";
import {
  Field,
  fieldDescribedBy,
  Input,
  Select,
} from "../../components/ui/field";
import { StatusNotice } from "../../components/ui/status-notice";
import { formatFolio } from "../../server/invoices/format";
import { formatUsd, formatUsdInput, parseUsdToCents } from "../../server/money";
import {
  type ClientCloseSaleInput,
  type ClientPaymentInput,
  type CloseSaleActionResult,
  closeSaleAction,
  type QuoteData,
  quoteCartAction,
} from "./actions";
import {
  type CartEntry,
  computeCashChange,
  createUuid,
  formatVatPercent,
  type PaymentMethod,
  type TestCardOption,
  toCartLines,
} from "./cart";
import type { PosCustomer, PosReward } from "./types";

type PendingAttempt = {
  orderId: string;
  request: ClientCloseSaleInput;
};

type PanelFeedback =
  | { kind: "rejected"; message: string }
  | { kind: "insufficient_stock"; supplies: string[] }
  | { kind: "price_changed"; message: string }
  | { kind: "already_invoiced"; folio: number }
  | { kind: "conflict"; message: string }
  | { kind: "pending_confirmation"; message: string }
  | {
      kind: "validation";
      message: string;
      field?: "receivedCents" | "reference";
    };

type ApprovedReceipt = {
  folio: number;
  totalCents: number;
  changeCents: number;
};

const QUICK_BILLS = [
  { label: "$5", cents: 500 },
  { label: "$10", cents: 1000 },
  { label: "$20", cents: 2000 },
] as const;

export function PaymentDialog({
  customers,
  discountPercent,
  open,
  orderId,
  entries,
  quote: cartQuote,
  reward,
  onClose,
  onNewSale,
  onPriceChanged,
  onStaleOrder,
}: {
  customers: readonly PosCustomer[];
  reward?: PosReward;
  discountPercent: number;
  open: boolean;
  orderId: string;
  entries: readonly CartEntry[];
  quote: QuoteData | null;
  onClose: () => void;
  onNewSale: () => void;
  onPriceChanged: () => Promise<QuoteData | null>;
  onStaleOrder: () => Promise<string>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submittingRef = useRef(false);
  const keepFeedbackOrderRef = useRef<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [cashText, setCashText] = useState("");
  const [testCard, setTestCard] = useState<TestCardOption>("APPROVE");
  const [transferRef, setTransferRef] = useState("");
  const [transferTouched, setTransferTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [customerId, setCustomerId] = useState(0);
  const [rewardQuote, setRewardQuote] = useState<QuoteData | null>(null);
  const [rewardLoading, setRewardLoading] = useState(false);
  const quote = rewardQuote ?? cartQuote;
  const selectedReward = rewardQuote?.lines.find((line) => "isReward" in line);
  const customer = customers.find(({ id }) => id === customerId);
  const canRedeem = Boolean(
    reward && customer && customer.points >= reward.points,
  );
  const rewardOnly = rewardQuote?.totalCents === 0;
  const [feedback, setFeedback] = useState<PanelFeedback | null>(null);
  const [receipt, setReceipt] = useState<ApprovedReceipt | null>(null);
  const [pendingAttempt, setPendingAttempt] = useState<PendingAttempt | null>(
    null,
  );

  // Sincroniza apertura y cierre con showModal para foco atrapado y Escape nativo.
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  // Si cambia el carrito (orderId nuevo), reinicia el intento pendiente y avisos previos.
  useEffect(() => {
    setPendingAttempt((prev) =>
      prev && prev.orderId === orderId ? prev : null,
    );
    setReceipt(null);
    if (keepFeedbackOrderRef.current === orderId) {
      keepFeedbackOrderRef.current = null;
      return;
    }
    setFeedback(null);
    setCashText("");
    setTransferTouched(false);
    setCustomerId(0);
    setRewardQuote(null);
  }, [orderId]);

  // Un canje cotizado deja de valer si cambia el pedido o el descuento.
  // biome-ignore lint/correctness/useExhaustiveDependencies: basta con saber que la cotización del carrito cambió
  useEffect(() => {
    setRewardQuote(null);
  }, [cartQuote]);

  useEffect(() => {
    if (open && quote && !cashText && !receipt) {
      setCashText(formatUsdInput(quote.totalCents));
    }
  }, [open, quote, cashText, receipt]);

  const totalCents = quote?.totalCents ?? 0;
  const parsedCashCents = parseUsdToCents(cashText);
  const cashChangeCents = computeCashChange(totalCents, parsedCashCents);
  const cashMissingCents =
    parsedCashCents !== null && parsedCashCents < totalCents
      ? totalCents - parsedCashCents
      : null;

  const trimmedTransferRef = transferRef.trim();
  const transferClientError =
    method === "TRANSFER" && transferTouched && trimmedTransferRef.length === 0
      ? "Falta la referencia de la transferencia. Cópiala del comprobante del cliente."
      : undefined;

  const fieldErrorCash =
    feedback?.kind === "validation" && feedback.field === "receivedCents"
      ? feedback.message
      : undefined;
  const fieldErrorTransfer =
    feedback?.kind === "validation" && feedback.field === "reference"
      ? feedback.message
      : transferClientError;

  const isPendingConfirmation =
    feedback?.kind === "pending_confirmation" && pendingAttempt !== null;
  const isAlreadyInvoiced = feedback?.kind === "already_invoiced";
  // Mientras no se sepa si el cobro quedó guardado, no se puede salir ni cambiarlo:
  // editar el pedido crearía otro y permitiría cobrar dos veces.
  const locked = submitting || rewardLoading || isPendingConfirmation;

  const canSubmit =
    !locked &&
    quote !== null &&
    (rewardQuote ? canRedeem : entries.length > 0) &&
    !receipt &&
    !isAlreadyInvoiced &&
    (rewardOnly || method !== "CASH" || cashChangeCents !== null);

  function clearReward() {
    if (!rewardQuote) return;
    setRewardQuote(null);
    setCashText(cartQuote ? formatUsdInput(cartQuote.totalCents) : "");
  }

  async function toggleReward() {
    if (locked) return;
    setFeedback(null);
    if (rewardQuote) {
      clearReward();
      return;
    }
    if (!canRedeem) return;
    setRewardLoading(true);
    try {
      const result = await quoteCartAction(
        toCartLines(entries),
        discountPercent,
        true,
      );
      if (result.ok) {
        setRewardQuote(result.quote);
        setCashText(formatUsdInput(result.quote.totalCents));
      } else {
        setFeedback({ kind: "conflict", message: result.message });
      }
    } catch {
      setFeedback({
        kind: "conflict",
        message: "No se pudo cotizar el canje. Intenta de nuevo.",
      });
    } finally {
      setRewardLoading(false);
    }
  }

  function selectMethod(nextMethod: PaymentMethod) {
    if (locked) return;
    setMethod(nextMethod);
    setTransferTouched(false);
    setPendingAttempt(null);
    if (feedback?.kind === "validation") setFeedback(null);
    if (nextMethod === "CASH" && quote && !cashText) {
      setCashText(formatUsdInput(quote.totalCents));
    }
  }

  function buildPaymentInput(): ClientPaymentInput | null {
    if (rewardOnly) return { method: "REWARD" };
    if (method === "CASH") {
      if (parsedCashCents === null || parsedCashCents < totalCents) {
        return null;
      }
      return { method: "CASH", receivedCents: parsedCashCents };
    }
    if (method === "CARD") {
      return { method: "CARD", testCard };
    }
    if (!trimmedTransferRef) {
      setTransferTouched(true);
      setFeedback({
        kind: "validation",
        field: "reference",
        message:
          "Falta la referencia de la transferencia. Cópiala del comprobante del cliente.",
      });
      return null;
    }
    return { method: "TRANSFER", reference: trimmedTransferRef };
  }

  async function processResult(
    result: CloseSaleActionResult,
    request: ClientCloseSaleInput,
  ) {
    if (result.status === "approved") {
      setPendingAttempt(null);
      setFeedback(null);
      setReceipt({
        folio: result.folio,
        totalCents: result.totalCents,
        changeCents: result.changeCents,
      });
      return;
    }

    if (result.status === "rejected") {
      setPendingAttempt(null);
      setFeedback({ kind: "rejected", message: result.reason });
      return;
    }

    if (result.status === "insufficient_stock") {
      setPendingAttempt(null);
      setFeedback({ kind: "insufficient_stock", supplies: result.supplies });
      return;
    }

    if (result.status === "conflict") {
      setPendingAttempt(null);
      if (result.reason === "insufficient_points") {
        clearReward();
        setFeedback({
          kind: "conflict",
          message: "El cliente ya no tiene puntos suficientes para el canje.",
        });
        return;
      }
      if (result.reason === "price_changed") {
        const refreshed = await onPriceChanged();
        if (request.redeemReward) {
          clearReward();
          if (refreshed) setCashText(formatUsdInput(refreshed.totalCents));
          setFeedback({
            kind: "price_changed",
            message:
              "Cambió el catálogo. Vuelve a seleccionar el premio y revisa el total.",
          });
          return;
        }
        if (refreshed) {
          setFeedback({
            kind: "price_changed",
            message: `Un precio cambió en el catálogo. El nuevo total es ${formatUsd(refreshed.totalCents)}. Revísalo antes de cobrar.`,
          });
        } else {
          setFeedback({
            kind: "conflict",
            message:
              "Un producto del pedido cambió o ya no está disponible. Revisa el pedido.",
          });
        }
        return;
      }
      if (result.reason === "already_invoiced" && result.folio !== undefined) {
        setFeedback({ kind: "already_invoiced", folio: result.folio });
        return;
      }
      if (result.reason === "stale_revision") {
        const nextOrderId = await onStaleOrder();
        keepFeedbackOrderRef.current = nextOrderId;
        setFeedback({
          kind: "conflict",
          message:
            "El pedido se actualizó. Revisa el total e intenta cobrar de nuevo.",
        });
        return;
      }
      if (result.reason === "key_reused") {
        setFeedback({
          kind: "conflict",
          message:
            result.folio !== undefined
              ? `Este intento ya se registró en la factura ${formatFolio(result.folio)}.`
              : "Este intento de cobro ya se usó con otros datos. Intenta de nuevo.",
        });
        return;
      }
      setFeedback({
        kind: "conflict",
        message: "El cliente seleccionado no está disponible.",
      });
      return;
    }

    if (result.status === "pending_confirmation") {
      setPendingAttempt({ orderId: request.orderId, request });
      setFeedback({ kind: "pending_confirmation", message: result.message });
      return;
    }

    if (result.status === "validation_error") {
      setPendingAttempt(null);
      setFeedback({
        kind: "validation",
        field: result.field,
        message: result.message,
      });
      return;
    }

    // Error inesperado: conserva attemptId para consultar de nuevo sin duplicar cobro.
    setPendingAttempt({ orderId: request.orderId, request });
    setFeedback({ kind: "pending_confirmation", message: result.message });
  }

  async function sendSale(request: ClientCloseSaleInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const result = await closeSaleAction(request);
      await processResult(result, request);
    } catch {
      // Sin respuesta de red: se conserva el mismo attemptId para consultar de nuevo.
      setPendingAttempt({ orderId: request.orderId, request });
      setFeedback({
        kind: "pending_confirmation",
        message:
          "No se recibió respuesta del servidor. Consulta de nuevo antes de intentar otro pago.",
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function handleSubmit() {
    if (!canSubmit || !quote || submittingRef.current) return;
    const payment = buildPaymentInput();
    if (!payment) return;

    const request: ClientCloseSaleInput = {
      orderId,
      revision: 0,
      attemptId: createUuid(),
      lines: toCartLines(entries),
      discountPercent,
      redeemReward: rewardQuote ? true : undefined,
      customerId: customerId || undefined,
      quoteHash: quote.quoteHash,
      payment,
    };
    setPendingAttempt({ orderId, request });
    void sendSale(request);
  }

  function handleRetryPending() {
    if (!pendingAttempt || submittingRef.current) return;
    void sendSale(pendingAttempt.request);
  }

  function handleDismiss() {
    if (locked) return;
    if (receipt || isAlreadyInvoiced) {
      setCashText("");
      setTransferRef("");
      setMethod("CASH");
      setTestCard("APPROVE");
      onNewSale();
      return;
    }
    onClose();
  }

  function handleFinishNewSale() {
    setCashText("");
    setTransferRef("");
    setMethod("CASH");
    setTestCard("APPROVE");
    setReceipt(null);
    setFeedback(null);
    setPendingAttempt(null);
    onNewSale();
  }

  return (
    <dialog
      aria-labelledby="payment-dialog-title"
      className="m-auto hidden max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col overflow-hidden rounded-2xl border border-beige bg-blanco p-0 text-marron backdrop:bg-marron/50 open:flex"
      onCancel={(event) => {
        event.preventDefault();
        handleDismiss();
      }}
      // Un segundo Escape cierra el diálogo aunque se cancele el primero.
      onClose={() => {
        if (open && locked) dialogRef.current?.showModal();
      }}
      ref={dialogRef}
    >
      {open && <OfflineNotice />}
      <div className="flex items-center justify-between gap-3 border-b border-beige bg-amarillo px-5 py-4">
        <h2
          className="font-serif text-[26px] leading-tight text-marron"
          id="payment-dialog-title"
        >
          {receipt ? "Venta aprobada" : "Cobrar venta"}
        </h2>
        <button
          aria-label="Cerrar pantalla de pago"
          data-tooltip="Cerrar pantalla de pago"
          className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-blanco/50 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={locked}
          onClick={handleDismiss}
          type="button"
        >
          <X aria-hidden="true" size={22} />
        </button>
      </div>

      {receipt ? (
        <div className="grid gap-6 overflow-y-auto px-5 py-6">
          <StatusNotice autoDismissMs={4500} message="Venta registrada" />
          <div className="flex items-center gap-3">
            <CheckCircle2
              aria-hidden="true"
              className="staff-success shrink-0"
              size={32}
            />
            <p className="text-lg font-semibold">Factura emitida</p>
          </div>

          <dl className="grid gap-3 border-y border-beige py-4 text-[17px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-marron-claro">Folio</dt>
              <dd className="font-serif text-[28px] leading-none text-marron tabular-nums">
                {formatFolio(receipt.folio)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-marron-claro">Total cobrado</dt>
              <dd className="text-[22px] font-bold text-marron tabular-nums">
                {formatUsd(receipt.totalCents)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-marron-claro">Vuelto</dt>
              <dd className="text-[22px] font-bold text-marron tabular-nums">
                {formatUsd(receipt.changeCents)}
              </dd>
            </div>
          </dl>

          <div className="grid gap-2">
            <Button
              // El botón de cobrar desaparece y el foco no puede quedar suelto.
              autoFocus
              className="w-full text-[18px]"
              onClick={handleFinishNewSale}
              variant="accent"
            >
              Nueva venta
            </Button>
            <Link
              className={buttonClassName("secondary", "w-full")}
              href={`/facturas/${receipt.folio}`}
            >
              Ver e imprimir la factura
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 overflow-y-auto px-5 py-5">
          {quote && (
            <div className="grid gap-1 border-b border-beige pb-4">
              <p className="text-[14px] font-semibold text-marron-claro">
                Total a cobrar
              </p>
              <p className="font-serif text-[40px] leading-none text-marron tabular-nums">
                {formatUsd(quote.totalCents)}
              </p>
              <p className="text-[15px] text-marron-claro tabular-nums">
                Subtotal {formatUsd(quote.subtotalCents)}, IVA (
                {formatVatPercent(quote.vatBps)}) {formatUsd(quote.vatCents)}
              </p>
            </div>
          )}

          <Field htmlFor="customer" label="Cliente">
            <Select
              disabled={locked || isAlreadyInvoiced}
              id="customer"
              onChange={(event) => {
                setCustomerId(Number(event.target.value));
                setFeedback(null);
                clearReward();
              }}
              value={customerId}
            >
              <option value={0}>Consumidor final</option>
              {customers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>

          {customer && (
            <p aria-live="polite" className="text-base tabular-nums">
              Saldo: {customer.points}{" "}
              {customer.points === 1 ? "punto" : "puntos"}
            </p>
          )}
          {reward && !isAlreadyInvoiced && (
            <div className="grid justify-items-start gap-2">
              <p className="text-sm text-marron-claro wrap-anywhere">
                {selectedReward?.name ?? reward.name} gratis por {reward.points}{" "}
                puntos.
              </p>
              <Button
                disabled={locked || (!rewardQuote && !canRedeem)}
                onClick={toggleReward}
                variant="secondary"
              >
                {rewardLoading
                  ? "Calculando..."
                  : rewardQuote
                    ? "Quitar premio"
                    : "Agregar premio"}
              </Button>
            </div>
          )}

          {feedback?.kind === "rejected" && (
            <div
              className="staff-shake grid gap-3 rounded-xl border border-beige bg-amarillo p-4 text-marron"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={20}
                />
                <div className="grid gap-1">
                  <p className="text-[16px] font-bold">Pago rechazado</p>
                  <p className="text-[15px]">
                    {feedback.message} El pedido se conserva. Elige otro medio o
                    intenta de nuevo.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  className="px-3 text-[15px]"
                  onClick={() => selectMethod("CASH")}
                  variant="secondary"
                >
                  Cobrar en efectivo
                </Button>
                <Button
                  className="px-3 text-[15px]"
                  onClick={() => selectMethod("TRANSFER")}
                  variant="secondary"
                >
                  Cobrar por transferencia
                </Button>
                <Button
                  className="px-3 text-[15px]"
                  onClick={() => {
                    selectMethod("CARD");
                    setTestCard("APPROVE");
                  }}
                  variant="secondary"
                >
                  Tarjeta que aprueba
                </Button>
              </div>
            </div>
          )}

          {feedback?.kind === "insufficient_stock" && (
            <div
              className="staff-shake grid gap-3 rounded-xl border border-beige bg-amarillo p-4 text-marron"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={20}
                />
                <div className="grid gap-1">
                  <p className="text-[16px] font-bold">Stock insuficiente</p>
                  <p className="text-[15px]">
                    Faltan insumos para cerrar esta venta:{" "}
                    {feedback.supplies.join(", ")}.
                  </p>
                </div>
              </div>
              <div>
                <Button onClick={onClose} variant="secondary">
                  Volver al pedido
                </Button>
              </div>
            </div>
          )}

          {feedback?.kind === "price_changed" && (
            <div
              className="flex items-start gap-2.5 rounded-xl border-2 border-marron bg-amarillo p-4 text-[15px] font-semibold text-marron"
              role="alert"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 shrink-0"
                size={20}
              />
              <p>{feedback.message}</p>
            </div>
          )}

          {feedback?.kind === "already_invoiced" && (
            <div
              className="grid gap-3 rounded-xl border-2 border-marron bg-celeste p-4 text-marron"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={20}
                />
                <div className="grid gap-1">
                  <p className="text-[16px] font-bold">Pedido ya facturado</p>
                  <p className="text-[15px] tabular-nums">
                    Este pedido ya tiene la factura{" "}
                    {formatFolio(feedback.folio)}.
                  </p>
                </div>
              </div>
              <div>
                <Button onClick={handleFinishNewSale} variant="accent">
                  Nueva venta
                </Button>
              </div>
            </div>
          )}

          {feedback?.kind === "conflict" && (
            <div
              className="flex items-start gap-2.5 rounded-xl border-2 border-marron bg-amarillo p-4 text-[15px] font-semibold text-marron"
              role="alert"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 shrink-0"
                size={20}
              />
              <p>{feedback.message}</p>
            </div>
          )}

          {feedback?.kind === "validation" && !feedback.field && (
            <div
              className="flex items-start gap-2.5 rounded-xl bg-amarillo p-3.5 text-[15px] font-semibold text-marron"
              role="alert"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 shrink-0"
                size={20}
              />
              <p>{feedback.message}</p>
            </div>
          )}

          {isPendingConfirmation && (
            <div
              className="staff-shake grid gap-3 rounded-xl border border-beige bg-amarillo p-4 text-marron"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                  size={20}
                />
                <div className="grid gap-1">
                  <p className="text-[16px] font-bold">
                    Confirmación pendiente
                  </p>
                  <p className="text-[15px]">{feedback.message}</p>
                  <p className="text-[15px]">
                    No cierres esta pantalla. Si sigue fallando, revisa Facturas
                    antes de volver a cobrar.
                  </p>
                </div>
              </div>
              <div className="grid gap-2">
                {/* Otra pestaña: aquí el intento de cobro no se puede perder. */}
                <a
                  className={buttonClassName("secondary", "w-full")}
                  href="/facturas?periodo=hoy"
                  rel="noreferrer"
                  target="_blank"
                >
                  Ver las facturas de hoy (otra pestaña)
                </a>
                <Button
                  className="w-full"
                  disabled={submitting}
                  onClick={handleRetryPending}
                  variant="accent"
                >
                  <RefreshCw aria-hidden="true" size={18} />
                  {submitting ? "Consultando..." : "Consultar de nuevo"}
                </Button>
              </div>
            </div>
          )}

          {!isAlreadyInvoiced && !isPendingConfirmation && (
            <>
              {!rewardOnly && quote && (
                <fieldset className="grid gap-2">
                  <legend className="mb-1 text-[16px] font-semibold text-marron">
                    Medio de pago
                  </legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        { id: "CASH", label: "Efectivo", Icon: Banknote },
                        {
                          id: "TRANSFER",
                          label: "Transferencia",
                          Icon: ArrowLeftRight,
                        },
                        { id: "CARD", label: "Tarjeta", Icon: CreditCard },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const active = method === id;
                      return (
                        <button
                          aria-pressed={active}
                          className={`flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[14px] font-semibold sm:text-[15px] ${
                            active
                              ? "border-2 border-marron bg-amarillo text-marron"
                              : "border border-marron-claro bg-blanco text-marron hover:bg-beige"
                          }`}
                          disabled={locked}
                          key={id}
                          onClick={() => selectMethod(id)}
                          type="button"
                        >
                          <Icon aria-hidden="true" size={20} />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {!rewardOnly && quote && method === "CASH" && (
                <div className="grid gap-4">
                  <Field
                    error={fieldErrorCash}
                    htmlFor="cash-received"
                    label="Efectivo recibido (USD)"
                  >
                    <Input
                      aria-describedby={fieldDescribedBy("cash-received", {
                        hasError: Boolean(fieldErrorCash),
                      })}
                      autoComplete="off"
                      className="text-[20px] font-semibold tabular-nums"
                      disabled={submitting}
                      id="cash-received"
                      inputMode="decimal"
                      invalid={Boolean(fieldErrorCash)}
                      onChange={(event) => {
                        setCashText(event.target.value);
                        setPendingAttempt(null);
                        if (feedback?.kind === "validation") setFeedback(null);
                      }}
                      placeholder={
                        quote ? formatUsdInput(quote.totalCents) : "0.00"
                      }
                      value={cashText}
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Button
                      className="min-h-14 text-xl tabular-nums"
                      disabled={submitting || !quote}
                      onClick={() => {
                        if (!quote) return;
                        setCashText(formatUsdInput(quote.totalCents));
                        setPendingAttempt(null);
                      }}
                      variant="secondary"
                    >
                      Exacto
                    </Button>
                    {QUICK_BILLS.map((bill) => (
                      <Button
                        className="min-h-14 text-xl tabular-nums"
                        disabled={submitting}
                        key={bill.cents}
                        onClick={() => {
                          setCashText(formatUsdInput(bill.cents));
                          setPendingAttempt(null);
                        }}
                        variant="secondary"
                      >
                        {bill.label}
                      </Button>
                    ))}
                  </div>

                  <div
                    aria-live="polite"
                    className={`flex items-baseline justify-between gap-3 rounded-lg px-4 py-3 ${
                      cashChangeCents !== null
                        ? "bg-celeste text-marron"
                        : "border border-beige bg-blanco text-marron"
                    }`}
                  >
                    {cashChangeCents !== null ? (
                      <>
                        <span className="text-[16px] font-semibold">
                          Vuelto
                        </span>
                        <span className="font-serif text-[clamp(2rem,6vw,3.25rem)] leading-none tabular-nums">
                          {formatUsd(cashChangeCents)}
                        </span>
                      </>
                    ) : cashMissingCents !== null ? (
                      <>
                        <span className="text-[15px] font-semibold">
                          No alcanza el efectivo
                        </span>
                        <span className="text-[16px] font-bold tabular-nums">
                          Faltan {formatUsd(cashMissingCents)}
                        </span>
                      </>
                    ) : (
                      <span className="text-[15px] text-marron-claro">
                        Ingresa el efectivo recibido para calcular el vuelto.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {!rewardOnly && quote && method === "CARD" && (
                <fieldset className="grid gap-2.5">
                  <legend className="text-[16px] font-semibold text-marron">
                    Resultado de prueba
                  </legend>
                  <p className="text-[14px] text-marron-claro">
                    Simulación local para pruebas. No se solicitan datos de
                    tarjeta.
                  </p>
                  <div className="grid gap-2">
                    {(
                      [
                        {
                          value: "APPROVE",
                          label: "Tarjeta que aprueba",
                          detail: "Cierra la venta y emite el folio.",
                        },
                        {
                          value: "REJECT",
                          label: "Tarjeta que rechaza",
                          detail: "Registra el rechazo y conserva el pedido.",
                        },
                      ] as const
                    ).map((option) => {
                      const active = testCard === option.value;
                      return (
                        <button
                          aria-pressed={active}
                          className={`grid min-h-14 cursor-pointer gap-0.5 rounded-lg px-4 py-3 text-left ${
                            active
                              ? "border-2 border-marron bg-amarillo text-marron"
                              : "border border-marron-claro bg-blanco text-marron hover:bg-beige"
                          }`}
                          disabled={submitting}
                          key={option.value}
                          onClick={() => {
                            setTestCard(option.value);
                            setPendingAttempt(null);
                          }}
                          type="button"
                        >
                          <span className="text-[16px] font-semibold">
                            {option.label}
                          </span>
                          <span className="text-[14px]">{option.detail}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {!rewardOnly && quote && method === "TRANSFER" && (
                <div className="grid gap-2">
                  <Field
                    error={fieldErrorTransfer}
                    hint="Ingresa la referencia del comprobante, hasta 64 caracteres."
                    htmlFor="transfer-ref"
                    label="Referencia de transferencia"
                  >
                    <Input
                      aria-describedby={fieldDescribedBy("transfer-ref", {
                        hasHint: true,
                        hasError: Boolean(fieldErrorTransfer),
                      })}
                      autoComplete="off"
                      disabled={submitting}
                      id="transfer-ref"
                      invalid={Boolean(fieldErrorTransfer)}
                      maxLength={64}
                      onBlur={() => setTransferTouched(true)}
                      onChange={(event) => {
                        setTransferRef(event.target.value);
                        setPendingAttempt(null);
                        if (feedback?.kind === "validation") setFeedback(null);
                      }}
                      required
                      value={transferRef}
                    />
                  </Field>
                  <Button
                    disabled={submitting}
                    onClick={() => selectMethod("CASH")}
                    variant="ghost"
                  >
                    <Banknote aria-hidden="true" size={18} />
                    ¿No pasa la transferencia? Cobrar en efectivo
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Button
                  disabled={locked}
                  onClick={handleDismiss}
                  variant="secondary"
                >
                  Cancelar
                </Button>
                <Button
                  className="flex-1 text-[18px] tabular-nums sm:flex-none"
                  aria-busy={submitting}
                  disabled={!canSubmit}
                  onClick={handleSubmit}
                  variant={rewardOnly ? "accent" : "primary"}
                >
                  {submitting
                    ? rewardOnly
                      ? "Registrando canje..."
                      : "Cobrando..."
                    : rewardOnly
                      ? "Confirmar canje"
                      : quote
                        ? `Cobrar ${formatUsd(quote.totalCents)}`
                        : "Cobrar"}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </dialog>
  );
}
