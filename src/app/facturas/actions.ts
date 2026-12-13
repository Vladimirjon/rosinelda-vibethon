"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../server/auth";
import { getDatabase } from "../../server/db/client";
import { voidInvoice } from "../../server/sales";

export type VoidFormState = { error?: string; reason?: string };

export async function voidInvoiceAction(
  folio: number,
  _previous: VoidFormState,
  formData: FormData,
): Promise<VoidFormState> {
  const admin = await requireAdmin();
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3 || reason.length > 200) {
    return { error: "Escribe el motivo, de 3 a 200 caracteres.", reason };
  }

  let voided = false;
  try {
    const result = await voidInvoice(await getDatabase(), {
      adminId: admin.id,
      folio,
      reason,
    });
    voided = result.status === "voided";
    if (result.status === "not_found") {
      return { error: "Esa factura no existe.", reason };
    }
  } catch (error) {
    console.error(error);
    return {
      error: "No se pudo anular. Revisa la conexión e intenta de nuevo.",
      reason,
    };
  }

  // "already_voided" también refresca: la pantalla muestra la anulación guardada.
  for (const path of ["/facturas", "/caja", "/admin", "/admin/inventario"]) {
    revalidatePath(path);
  }
  revalidatePath(`/facturas/${folio}`);
  if (voided) redirect(`/facturas/${folio}?anulada=1`);
  return {};
}
