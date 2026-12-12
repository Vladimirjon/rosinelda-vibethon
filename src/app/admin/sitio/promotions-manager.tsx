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
  PromotionFormState,
  PromotionToggleState,
  PromotionValues,
} from "../../../server/site-admin";
import { savePromotionAction, togglePromotionAction } from "./actions";

type Promotion = {
  id: number;
  title: string;
  body: string;
  active: boolean;
};

function PromotionForm({
  promotionId,
  initialValues,
}: {
  promotionId: number | null;
  initialValues: PromotionValues;
}) {
  const initialState: PromotionFormState = {
    status: "idle",
    fieldErrors: {},
    values: initialValues,
  };
  const [state, formAction, pending] = useActionState(
    savePromotionAction.bind(null, promotionId),
    initialState,
  );
  const [values, setValues] = useState(initialValues);
  const errors = state.fieldErrors;
  const prefix = promotionId ?? "new";

  useEffect(() => {
    if (state.status !== "error") return;
    setValues(state.values);
    const firstError = Object.keys(state.fieldErrors)[0] ?? "title";
    document.getElementById(`promotion-${prefix}-${firstError}`)?.focus();
  }, [prefix, state]);

  return (
    <div className="grid gap-4">
      {state.status === "saved" && state.message && (
        <StatusNotice
          autoDismissMs={6000}
          key={state.noticeId}
          message={state.message}
        />
      )}
      {state.status === "error" && state.message && (
        <StatusNotice message={state.message} tone="warning" />
      )}
      <form action={formAction} className="grid gap-4" noValidate>
        <Field
          error={errors.title}
          htmlFor={`promotion-${prefix}-title`}
          label="Título"
        >
          <Input
            aria-describedby={fieldDescribedBy(`promotion-${prefix}-title`, {
              hasError: Boolean(errors.title),
            })}
            id={`promotion-${prefix}-title`}
            invalid={Boolean(errors.title)}
            name="title"
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                title: event.target.value,
              }))
            }
            required
            value={values.title}
          />
        </Field>
        <Field
          error={errors.body}
          htmlFor={`promotion-${prefix}-body`}
          label="Texto"
        >
          <textarea
            aria-describedby={fieldDescribedBy(`promotion-${prefix}-body`, {
              hasError: Boolean(errors.body),
            })}
            aria-invalid={Boolean(errors.body) || undefined}
            className={controlClassName(
              Boolean(errors.body),
              "min-h-28 resize-y",
            )}
            id={`promotion-${prefix}-body`}
            name="body"
            onChange={(event) =>
              setValues((current) => ({ ...current, body: event.target.value }))
            }
            value={values.body}
          />
        </Field>
        <div className="flex items-center">
          <Button disabled={pending} type="submit" variant="secondary">
            {pending
              ? "Guardando..."
              : promotionId === null
                ? "Crear promoción"
                : "Guardar cambios"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function PromotionToggle({ promotion }: { promotion: Promotion }) {
  const initialState: PromotionToggleState = { status: "idle" };
  const action = togglePromotionAction.bind(
    null,
    promotion.id,
    !promotion.active,
  );
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <div className="grid justify-items-start gap-2">
      <p className="text-[15px] text-marron-claro">
        {promotion.active ? "Activa en el sitio" : "Oculta del sitio"}
      </p>
      <form action={formAction}>
        <Button disabled={pending} type="submit" variant="secondary">
          {pending
            ? "Guardando..."
            : promotion.active
              ? "Desactivar"
              : "Activar"}
        </Button>
      </form>
      {state.status === "saved" && state.message && (
        <StatusNotice
          autoDismissMs={6000}
          key={state.noticeId}
          message={state.message}
        />
      )}
      {state.status === "error" && state.message && (
        <StatusNotice message={state.message} tone="warning" />
      )}
    </div>
  );
}

export function PromotionsManager({
  promotions,
}: {
  promotions: readonly Promotion[];
}) {
  return (
    <div className="grid gap-6">
      {promotions.length > 0 && (
        <ul className="border-t border-beige">
          {promotions.map((promotion) => (
            <li
              className="grid gap-5 border-b border-beige py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start"
              key={promotion.id}
            >
              <PromotionForm
                initialValues={{
                  title: promotion.title,
                  body: promotion.body,
                }}
                promotionId={promotion.id}
              />
              <PromotionToggle promotion={promotion} />
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-4 border-t border-beige pt-5">
        <h3 className="text-[18px] font-semibold text-marron">
          Nueva promoción
        </h3>
        <PromotionForm
          initialValues={{ title: "", body: "" }}
          promotionId={null}
        />
      </div>
    </div>
  );
}
