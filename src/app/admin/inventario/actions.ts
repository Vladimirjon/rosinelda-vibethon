"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "../../../server/auth";
import {
  addRecipeItemRecord,
  createSupplyRecord,
  readSupplyFormValues,
  registerSupplyReceipt,
  removeRecipeItemRecord,
  updateRecipeItemRecord,
  updateSupplyRecord,
  validateReceiptQty,
  validateRecipeAdd,
  validateRecipeRemove,
  validateRecipeUpdate,
  validateSupplyFields,
} from "../../../server/inventory";
import type {
  ReceiptFormState,
  RecipeActionResult,
  SupplyFormState,
} from "../../../server/inventory/meta";

const SAVE_FAILED =
  "No se pudo guardar. Revisa la conexión e intenta de nuevo.";

function revalidateInventoryRoutes(supplyId?: number) {
  revalidatePath("/admin/inventario");
  revalidatePath("/admin/inventario/recetas");
  revalidatePath("/admin");
  revalidatePath("/caja");
  if (supplyId !== undefined) {
    revalidatePath(`/admin/inventario/${supplyId}`);
  }
}

export async function createSupplyAction(
  _prevState: SupplyFormState,
  formData: FormData,
): Promise<SupplyFormState> {
  await requireAdmin();

  const values = readSupplyFormValues(formData);
  const rawUnit = String(formData.get("unit") ?? "");
  const validation = validateSupplyFields({ ...values, unit: rawUnit });
  if (!validation.ok) {
    return {
      status: "error",
      fieldErrors: validation.fieldErrors,
      values,
    };
  }

  const created = await createSupplyRecord(validation.data).catch(() => null);
  if (!created) {
    return { status: "error", message: SAVE_FAILED, fieldErrors: {}, values };
  }
  if (!created.ok) {
    return {
      status: "error",
      fieldErrors: { name: "Ya existe un insumo con ese nombre." },
      values,
    };
  }

  revalidateInventoryRoutes(created.id);
  redirect("/admin/inventario?guardado=1");
}

export async function updateSupplyAction(
  supplyId: number,
  _prevState: SupplyFormState,
  formData: FormData,
): Promise<SupplyFormState> {
  await requireAdmin();

  const values = readSupplyFormValues(formData);
  const rawUnit = String(formData.get("unit") ?? "");
  const validation = validateSupplyFields({ ...values, unit: rawUnit });
  if (!validation.ok) {
    return {
      status: "error",
      fieldErrors: validation.fieldErrors,
      values,
    };
  }

  if (!Number.isInteger(supplyId) || supplyId <= 0) {
    return {
      status: "error",
      message: "No se encontró el insumo que intentas editar.",
      fieldErrors: {},
      values,
    };
  }

  const updated = await updateSupplyRecord(supplyId, validation.data).catch(
    () => null,
  );
  if (!updated) {
    return { status: "error", message: SAVE_FAILED, fieldErrors: {}, values };
  }
  if (!updated.ok) {
    if (updated.reason === "not-found") {
      return {
        status: "error",
        message: "No se encontró el insumo que intentas editar.",
        fieldErrors: {},
        values,
      };
    }
    if (updated.reason === "unit-locked") {
      return {
        status: "error",
        fieldErrors: {
          unit: "Este insumo ya tiene movimientos registrados y su unidad no puede cambiar.",
        },
        values: { ...values, unit: updated.currentUnit },
      };
    }
    return {
      status: "error",
      fieldErrors: { name: "Ya existe un insumo con ese nombre." },
      values,
    };
  }

  revalidateInventoryRoutes(supplyId);
  return {
    status: "saved",
    message: "Cambios guardados",
    fieldErrors: {},
    values: {
      name: validation.data.name,
      unit: validation.data.unit,
      minQty: String(validation.data.minQty),
    },
    noticeId: Date.now(),
  };
}

export async function registerReceiptAction(
  supplyId: number,
  _prevState: ReceiptFormState,
  formData: FormData,
): Promise<ReceiptFormState> {
  const user = await requireAdmin();

  const rawQty = String(formData.get("qty") ?? "");
  const validation = validateReceiptQty(rawQty);
  if (!validation.ok) {
    return {
      status: "error",
      fieldErrors: validation.fieldErrors,
      qty: rawQty,
    };
  }

  if (!Number.isInteger(supplyId) || supplyId <= 0) {
    return {
      status: "error",
      message: "No se encontró el insumo para registrar el ingreso.",
      fieldErrors: {},
      qty: rawQty,
    };
  }

  const result = await registerSupplyReceipt({
    supplyId,
    qty: validation.qty,
    actorId: user.id,
  }).catch(() => null);

  if (!result?.ok) {
    return {
      status: "error",
      message: !result
        ? SAVE_FAILED
        : result.reason === "over-limit"
          ? "La existencia no puede pasar de 10 000 000."
          : "No se encontró el insumo para registrar el ingreso.",
      fieldErrors: {},
      qty: rawQty,
    };
  }

  revalidateInventoryRoutes(supplyId);
  return {
    status: "saved",
    message: "Cambios guardados",
    fieldErrors: {},
    qty: "",
    noticeId: Date.now(),
  };
}

export async function addRecipeItemAction(
  productId: number,
  supplyId: string,
  qty: string,
): Promise<RecipeActionResult> {
  await requireAdmin();

  const validation = validateRecipeAdd({ productId, supplyId, qty });
  if (!validation.ok) {
    return {
      ok: false,
      message: validation.message,
      fieldErrors: validation.fieldErrors,
    };
  }

  const result = await addRecipeItemRecord(validation.data);
  if (!result.ok) {
    if (result.reason === "not-found-product") {
      return {
        ok: false,
        message: "No se encontró el producto seleccionado.",
        fieldErrors: {},
      };
    }
    if (result.reason === "not-found-supply") {
      return {
        ok: false,
        fieldErrors: { supplyId: "Elige un insumo de la lista." },
      };
    }
    return {
      ok: false,
      fieldErrors: { supplyId: "Este insumo ya está en la receta." },
    };
  }

  revalidateInventoryRoutes();
  return { ok: true, message: "Cambios guardados" };
}

export async function updateRecipeItemAction(
  productId: number,
  supplyId: number,
  qty: string,
): Promise<RecipeActionResult> {
  await requireAdmin();

  const validation = validateRecipeUpdate({ productId, supplyId, qty });
  if (!validation.ok) {
    return {
      ok: false,
      message: validation.message,
      fieldErrors: validation.fieldErrors,
    };
  }

  const result = await updateRecipeItemRecord(validation.data);
  if (!result.ok) {
    return {
      ok: false,
      message: "No se encontró ese insumo en la receta.",
      fieldErrors: {},
    };
  }

  revalidateInventoryRoutes();
  return { ok: true, message: "Cambios guardados" };
}

export async function removeRecipeItemAction(
  productId: number,
  supplyId: number,
): Promise<RecipeActionResult> {
  await requireAdmin();

  const parsed = validateRecipeRemove({ productId, supplyId });
  if (!parsed.success) {
    return {
      ok: false,
      message: "No se pudo quitar el insumo de la receta.",
      fieldErrors: {},
    };
  }

  const result = await removeRecipeItemRecord(parsed.data);
  if (!result.ok) {
    return {
      ok: false,
      message: "No se encontró ese insumo en la receta.",
      fieldErrors: {},
    };
  }

  revalidateInventoryRoutes();
  return { ok: true, message: "Cambios guardados" };
}
