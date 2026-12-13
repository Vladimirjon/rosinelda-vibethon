"use client";

import { useActionState } from "react";
import { Button } from "../../../components/ui/button";
import { Field, fieldDescribedBy, Input } from "../../../components/ui/field";
import { type VoidFormState, voidInvoiceAction } from "../actions";

export function VoidForm({ folio }: { folio: number }) {
  const [state, action, pending] = useActionState<VoidFormState, FormData>(
    voidInvoiceAction.bind(null, folio),
    {},
  );

  return (
    <details className="border-t border-beige pt-2">
      <summary className="flex min-h-12 cursor-pointer items-center text-[17px] font-semibold underline-offset-4 hover:underline">
        Anular esta factura
      </summary>
      <form action={action} className="grid max-w-md gap-3 py-3">
        <p className="text-[16px]">
          El inventario vuelve a como estaba y el número no se usa de nuevo. No
          se puede deshacer.
        </p>
        <Field error={state.error} htmlFor="reason" label="Motivo">
          <Input
            aria-describedby={fieldDescribedBy("reason", {
              hasError: !!state.error,
            })}
            defaultValue={state.reason}
            id="reason"
            invalid={!!state.error}
            maxLength={200}
            minLength={3}
            name="reason"
            required
          />
        </Field>
        <Button
          className="justify-self-start"
          disabled={pending}
          type="submit"
          variant="primary"
        >
          {pending ? "Anulando..." : "Confirmar anulación"}
        </Button>
      </form>
    </details>
  );
}
