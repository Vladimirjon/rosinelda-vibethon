"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, type ButtonVariant } from "../../../components/ui/button";
import { Field, fieldDescribedBy, Input } from "../../../components/ui/field";
import { StatusNotice } from "../../../components/ui/status-notice";
import {
  type ReceiptFormState,
  SUPPLY_UNIT_SHORT,
  type SupplyUnit,
} from "../../../server/inventory/meta";
import { registerReceiptAction } from "./actions";

export function ReceiptForm({
  supplyId,
  supplyName,
  unit,
  submitVariant = "primary",
  showInlineNotice = true,
  onSaved,
  onCancel,
}: {
  supplyId: number;
  supplyName: string;
  unit: SupplyUnit;
  submitVariant?: ButtonVariant;
  showInlineNotice?: boolean;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const initialState: ReceiptFormState = {
    status: "idle",
    fieldErrors: {},
    qty: "",
  };
  const [state, formAction, pending] = useActionState(
    registerReceiptAction.bind(null, supplyId),
    initialState,
  );
  const [qty, setQty] = useState("");
  const handledNoticeRef = useRef<number | undefined>(undefined);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  useEffect(() => {
    if (
      state.status === "saved" &&
      state.noticeId !== undefined &&
      state.noticeId !== handledNoticeRef.current
    ) {
      handledNoticeRef.current = state.noticeId;
      setQty("");
      onSavedRef.current?.();
    }
  }, [state]);

  const inputId = `receipt-qty-${supplyId}`;
  const unitShort = SUPPLY_UNIT_SHORT[unit];
  const qtyError = state.fieldErrors.qty;

  return (
    <div className="grid gap-3">
      {showInlineNotice && state.status === "saved" && state.message && (
        <StatusNotice
          autoDismissMs={6000}
          key={state.noticeId}
          message={state.message}
          tone="success"
        />
      )}

      {state.status === "error" && state.message && (
        <StatusNotice message={state.message} tone="warning" />
      )}

      <form
        action={formAction}
        className="flex flex-col gap-3 sm:flex-row sm:items-start"
        noValidate
      >
        <Field
          className="sm:max-w-[16rem] sm:flex-1"
          error={qtyError}
          htmlFor={inputId}
          label={`Cantidad a ingresar (${unitShort})`}
        >
          <Input
            aria-describedby={fieldDescribedBy(inputId, {
              hasError: Boolean(qtyError),
            })}
            aria-label={`Cantidad a ingresar para ${supplyName} en ${unitShort}`}
            autoComplete="off"
            className="tabular-nums"
            id={inputId}
            inputMode="numeric"
            invalid={Boolean(qtyError)}
            name="qty"
            onChange={(event) => setQty(event.target.value)}
            placeholder={unit === "UNIT" ? "10" : "500"}
            required
            value={qty}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-2 sm:pt-[30px]">
          <Button disabled={pending} type="submit" variant={submitVariant}>
            {pending ? "Guardando..." : "Registrar ingreso"}
          </Button>
          {onCancel && (
            <Button onClick={onCancel} variant="ghost">
              Cancelar
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
