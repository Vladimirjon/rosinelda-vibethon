"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  Button,
  type ButtonVariant,
  buttonClassName,
} from "../../../components/ui/button";
import {
  Field,
  fieldDescribedBy,
  Input,
  Select,
} from "../../../components/ui/field";
import { StatusNotice } from "../../../components/ui/status-notice";
import {
  MAX_SUPPLY_NAME_LENGTH,
  SUPPLY_UNIT_LABELS,
  SUPPLY_UNITS,
  type SupplyFormState,
  type SupplyFormValues,
  type SupplyUnit,
} from "../../../server/inventory/meta";
import { createSupplyAction, updateSupplyAction } from "./actions";

export function SupplyForm({
  mode,
  supplyId,
  initialValues,
  hasMovements = false,
  submitVariant = "primary",
  showCancel = true,
}: {
  mode: "create" | "edit";
  supplyId?: number;
  initialValues: SupplyFormValues;
  hasMovements?: boolean;
  submitVariant?: ButtonVariant;
  showCancel?: boolean;
}) {
  const serverAction =
    mode === "edit" && supplyId !== undefined
      ? updateSupplyAction.bind(null, supplyId)
      : createSupplyAction;

  const initialState: SupplyFormState = {
    status: "idle",
    fieldErrors: {},
    values: initialValues,
  };

  const [state, formAction, pending] = useActionState(
    serverAction,
    initialState,
  );
  const [values, setValues] = useState<SupplyFormValues>(initialValues);

  const errors = state.fieldErrors;
  const unitLocked = mode === "edit" && hasMovements;

  return (
    <div className="grid gap-5">
      {state.status === "saved" && state.message && (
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

      <form action={formAction} className="grid gap-5" noValidate>
        <Field error={errors.name} htmlFor="supply-name" label="Nombre">
          <Input
            aria-describedby={fieldDescribedBy("supply-name", {
              hasError: Boolean(errors.name),
            })}
            autoComplete="off"
            id="supply-name"
            invalid={Boolean(errors.name)}
            maxLength={MAX_SUPPLY_NAME_LENGTH}
            name="name"
            onChange={(event) =>
              setValues((prev) => ({ ...prev, name: event.target.value }))
            }
            placeholder="Ejemplo: Helado de mora"
            required
            value={values.name}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            error={errors.unit}
            hint={
              unitLocked
                ? "Este insumo ya tiene movimientos registrados y su unidad no puede cambiar."
                : undefined
            }
            htmlFor="supply-unit"
            label="Unidad"
          >
            {unitLocked && (
              <input name="unit" type="hidden" value={values.unit} />
            )}
            <Select
              aria-describedby={fieldDescribedBy("supply-unit", {
                hasHint: unitLocked,
                hasError: Boolean(errors.unit),
              })}
              disabled={unitLocked}
              id="supply-unit"
              invalid={Boolean(errors.unit)}
              name={unitLocked ? undefined : "unit"}
              onChange={(event) =>
                setValues((prev) => ({
                  ...prev,
                  unit: event.target.value as SupplyUnit,
                }))
              }
              required
              value={values.unit}
            >
              {SUPPLY_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {SUPPLY_UNIT_LABELS[unit]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            error={errors.minQty}
            hint="Se marca para reponer cuando la existencia llegue a este valor o baje."
            htmlFor="supply-minQty"
            label="Stock mínimo"
          >
            <Input
              aria-describedby={fieldDescribedBy("supply-minQty", {
                hasHint: true,
                hasError: Boolean(errors.minQty),
              })}
              autoComplete="off"
              className="tabular-nums"
              id="supply-minQty"
              inputMode="numeric"
              invalid={Boolean(errors.minQty)}
              name="minQty"
              onChange={(event) =>
                setValues((prev) => ({ ...prev, minQty: event.target.value }))
              }
              placeholder="500"
              required
              value={values.minQty}
            />
          </Field>
        </div>

        {mode === "create" && (
          <p className="text-[15px] text-marron-claro">
            El insumo se crea con existencia 0. Registra el stock inicial como
            un ingreso.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button disabled={pending} type="submit" variant={submitVariant}>
            {pending
              ? "Guardando..."
              : mode === "create"
                ? "Guardar"
                : "Guardar cambios"}
          </Button>
          {showCancel && (
            <Link
              className={buttonClassName("secondary")}
              href="/admin/inventario"
            >
              Cancelar
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
