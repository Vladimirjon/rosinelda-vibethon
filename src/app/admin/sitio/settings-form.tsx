"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "../../../components/ui/button";
import {
  controlClassName,
  Field,
  fieldDescribedBy,
  Input,
} from "../../../components/ui/field";
import { StatusNotice } from "../../../components/ui/status-notice";
import type {
  SiteSettingsState,
  SiteSettingsValues,
} from "../../../server/site-admin";
import { saveSiteSettingsAction } from "./actions";

export function SiteSettingsForm({
  initialValues,
}: {
  initialValues: SiteSettingsValues;
}) {
  const initialState: SiteSettingsState = {
    status: "idle",
    fieldErrors: {},
    values: initialValues,
  };
  const [state, formAction, pending] = useActionState(
    saveSiteSettingsAction,
    initialState,
  );
  const [values, setValues] = useState(initialValues);
  const errors = state.fieldErrors;

  useEffect(() => {
    if (state.status !== "error") return;
    setValues(state.values);
    const firstError = Object.keys(state.fieldErrors)[0] ?? "shopName";
    document.getElementById(firstError)?.focus();
  }, [state]);

  function updateValue(key: keyof SiteSettingsValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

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
        <Field error={errors.shopName} htmlFor="shopName" label="Nombre">
          <Input
            aria-describedby={fieldDescribedBy("shopName", {
              hasError: Boolean(errors.shopName),
            })}
            autoComplete="organization"
            id="shopName"
            invalid={Boolean(errors.shopName)}
            name="shopName"
            onChange={(event) => updateValue("shopName", event.target.value)}
            required
            value={values.shopName}
          />
        </Field>
        <Field error={errors.about} htmlFor="about" label="Presentación">
          <textarea
            aria-describedby={fieldDescribedBy("about", {
              hasError: Boolean(errors.about),
            })}
            aria-invalid={Boolean(errors.about) || undefined}
            className={controlClassName(false, "min-h-28 resize-y")}
            id="about"
            name="about"
            onChange={(event) => updateValue("about", event.target.value)}
            value={values.about}
          />
        </Field>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field error={errors.phone} htmlFor="phone" label="Teléfono">
            <Input
              aria-describedby={fieldDescribedBy("phone", {
                hasError: Boolean(errors.phone),
              })}
              autoComplete="tel"
              id="phone"
              invalid={Boolean(errors.phone)}
              name="phone"
              onChange={(event) => updateValue("phone", event.target.value)}
              value={values.phone}
            />
          </Field>
          <Field
            error={errors.address}
            hint="Termina con la ciudad: Yacucalle, Ibarra."
            htmlFor="address"
            label="Dirección"
          >
            <Input
              aria-describedby={fieldDescribedBy("address", {
                hasHint: true,
                hasError: Boolean(errors.address),
              })}
              autoComplete="street-address"
              id="address"
              invalid={Boolean(errors.address)}
              name="address"
              onChange={(event) => updateValue("address", event.target.value)}
              value={values.address}
            />
          </Field>
        </div>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field
            error={errors.hours}
            hint="Ejemplo: Todos los días, 9:00 a 19:00. Deja vacío si no aplica."
            htmlFor="hours"
            label="Horario"
          >
            <Input
              aria-describedby={fieldDescribedBy("hours", {
                hasHint: true,
                hasError: Boolean(errors.hours),
              })}
              id="hours"
              invalid={Boolean(errors.hours)}
              name="hours"
              onChange={(event) => updateValue("hours", event.target.value)}
              value={values.hours}
            />
          </Field>
          <Field error={errors.vatRate} htmlFor="vatRate" label="IVA (%)">
            <Input
              aria-describedby={fieldDescribedBy("vatRate", {
                hasError: Boolean(errors.vatRate),
              })}
              inputMode="decimal"
              id="vatRate"
              invalid={Boolean(errors.vatRate)}
              name="vatRate"
              onChange={(event) => updateValue("vatRate", event.target.value)}
              value={values.vatRate}
            />
          </Field>
        </div>
        <Field error={errors.note} htmlFor="note" label="Nota">
          <textarea
            aria-describedby={fieldDescribedBy("note", {
              hasError: Boolean(errors.note),
            })}
            aria-invalid={Boolean(errors.note) || undefined}
            className={controlClassName(false, "min-h-28 resize-y")}
            id="note"
            name="note"
            onChange={(event) => updateValue("note", event.target.value)}
            value={values.note}
          />
        </Field>
        <div className="flex items-center pt-1">
          <Button disabled={pending} type="submit" variant="primary">
            {pending ? "Guardando..." : "Guardar datos"}
          </Button>
        </div>
      </form>
    </div>
  );
}
