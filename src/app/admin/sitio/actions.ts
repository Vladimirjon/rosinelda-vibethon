"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../server/auth";
import type {
  PromotionFormState,
  PromotionToggleState,
  SiteSettingsState,
} from "../../../server/site-admin";
import {
  createPromotionRecord,
  readPromotionValues,
  readSiteSettingsValues,
  saveSiteSettingsRecord,
  setPromotionActiveRecord,
  updatePromotionRecord,
  validatePromotion,
  validateSiteSettings,
} from "../../../server/site-admin";

const SAVE_FAILED =
  "No se pudo guardar. Revisa la conexión e intenta de nuevo.";

function revalidateSiteRoutes() {
  revalidatePath("/");
  revalidatePath("/admin/sitio");
  revalidatePath("/caja");
}

export async function saveSiteSettingsAction(
  _prevState: SiteSettingsState,
  formData: FormData,
): Promise<SiteSettingsState> {
  await requireAdmin();

  const values = readSiteSettingsValues(formData);
  const validation = validateSiteSettings(values);
  if (!validation.ok) {
    return { status: "error", fieldErrors: validation.fieldErrors, values };
  }

  const saved = await saveSiteSettingsRecord(validation.data).catch(() => null);
  if (!saved) {
    return {
      status: "error",
      message: SAVE_FAILED,
      fieldErrors: {},
      values,
    };
  }

  revalidateSiteRoutes();
  return {
    status: "saved",
    message: "Cambios guardados",
    fieldErrors: {},
    values,
    noticeId: Date.now(),
  };
}

export async function savePromotionAction(
  promotionId: number | null,
  _prevState: PromotionFormState,
  formData: FormData,
): Promise<PromotionFormState> {
  await requireAdmin();

  const values = readPromotionValues(formData);
  const validation = validatePromotion(values);
  if (!validation.ok) {
    return { status: "error", fieldErrors: validation.fieldErrors, values };
  }
  if (
    promotionId !== null &&
    (!Number.isInteger(promotionId) || promotionId < 1)
  ) {
    return {
      status: "error",
      message: "No se encontró la promoción que intentas editar.",
      fieldErrors: {},
      values,
    };
  }

  const result = await (promotionId === null
    ? createPromotionRecord(validation.data)
    : updatePromotionRecord(promotionId, validation.data)
  ).catch(() => null);
  if (result === null) {
    return { status: "error", message: SAVE_FAILED, fieldErrors: {}, values };
  }
  if (result === false) {
    return {
      status: "error",
      message: "No se encontró la promoción que intentas editar.",
      fieldErrors: {},
      values,
    };
  }

  revalidateSiteRoutes();
  return {
    status: "saved",
    message: "Cambios guardados",
    fieldErrors: {},
    values,
    noticeId: Date.now(),
  };
}

export async function togglePromotionAction(
  promotionId: number,
  active: boolean,
  _prevState: PromotionToggleState,
  _formData: FormData,
): Promise<PromotionToggleState> {
  await requireAdmin();

  if (
    !Number.isInteger(promotionId) ||
    promotionId < 1 ||
    typeof active !== "boolean"
  ) {
    return {
      status: "error",
      message: "No se encontró la promoción que intentas actualizar.",
    };
  }
  const updated = await setPromotionActiveRecord(promotionId, active).catch(
    () => null,
  );
  if (!updated) {
    return {
      status: "error",
      message:
        updated === false
          ? "No se encontró la promoción que intentas actualizar."
          : SAVE_FAILED,
    };
  }

  revalidateSiteRoutes();
  return {
    status: "saved",
    message: active ? "Promoción activada" : "Promoción desactivada",
    noticeId: Date.now(),
  };
}
