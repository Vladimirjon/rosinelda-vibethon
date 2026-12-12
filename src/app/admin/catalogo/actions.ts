"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "../../../server/auth";
import {
  categoryExists,
  createProductRecord,
  getProductForEdit,
  readFormValues,
  setProductActiveRecord,
  updateProductRecord,
  uploadProductImage,
  validateOptionalImage,
  validateProductFields,
} from "../../../server/catalog";
import {
  type PhotoUploadFailure,
  type ProductFieldErrors,
  type ProductFormState,
  photoWarningMessage,
} from "../../../server/catalog/meta";
import { getDatabase } from "../../../server/db/client";

const toggleSchema = z.object({
  productId: z.number().int().positive(),
  active: z.boolean(),
});

function revalidateCatalogRoutes(productId?: number) {
  revalidatePath("/admin/catalogo");
  revalidatePath("/caja");
  revalidatePath("/");
  if (productId !== undefined) {
    revalidatePath(`/admin/catalogo/${productId}`);
  }
}

async function parseSubmission(formData: FormData) {
  const values = readFormValues(formData);
  const rawKind = String(formData.get("kind") ?? "");
  const fieldsResult = validateProductFields({
    ...values,
    kind: rawKind,
  });
  const imageResult = await validateOptionalImage(formData.get("image"));

  const fieldErrors: ProductFieldErrors = fieldsResult.ok
    ? {}
    : { ...fieldsResult.fieldErrors };
  if (!imageResult.ok) {
    fieldErrors.image = imageResult.error;
  }

  if (!fieldsResult.ok || !imageResult.ok) {
    return { ok: false as const, values, fieldErrors };
  }

  return {
    ok: true as const,
    values,
    data: fieldsResult.data,
    image: imageResult.image,
  };
}

export async function createProductAction(
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();

  const submission = await parseSubmission(formData);
  if (!submission.ok) {
    return {
      status: "error",
      fieldErrors: submission.fieldErrors,
      values: submission.values,
    };
  }

  const db = await getDatabase();
  if (!(await categoryExists(db, submission.data.categoryId))) {
    return {
      status: "error",
      fieldErrors: { categoryId: "Elige una categoría de la lista." },
      values: submission.values,
    };
  }

  let imageUrl = "";
  let photoFailure: PhotoUploadFailure | undefined;
  if (submission.image) {
    const upload = await uploadProductImage(
      submission.data.name,
      submission.image,
    );
    if (upload.ok) {
      imageUrl = upload.url;
    } else {
      photoFailure = upload.reason;
    }
  }

  const created = await createProductRecord(
    {
      categoryId: submission.data.categoryId,
      name: submission.data.name,
      kind: submission.data.kind,
      priceCents: submission.data.priceCents,
      imageUrl,
      active: submission.data.active,
      needsKitchen: submission.data.needsKitchen,
    },
    db,
  );

  revalidateCatalogRoutes(created.id);
  if (photoFailure) {
    redirect(`/admin/catalogo/${created.id}?guardado=1&foto=${photoFailure}`);
  }
  redirect("/admin/catalogo?guardado=1");
}

export async function updateProductAction(
  productId: number,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();

  const submission = await parseSubmission(formData);
  if (!submission.ok) {
    return {
      status: "error",
      fieldErrors: submission.fieldErrors,
      values: submission.values,
    };
  }

  if (!Number.isInteger(productId) || productId <= 0) {
    return {
      status: "error",
      message: "No se encontró el producto que intentas editar.",
      fieldErrors: {},
      values: submission.values,
    };
  }

  const db = await getDatabase();
  const current = await getProductForEdit(productId, db);
  if (!current) {
    return {
      status: "error",
      message: "No se encontró el producto que intentas editar.",
      fieldErrors: {},
      values: submission.values,
    };
  }

  if (current.usedInSales && submission.data.kind !== current.product.kind) {
    return {
      status: "error",
      fieldErrors: {
        kind: "Este producto ya tiene ventas registradas y su tipo no puede cambiar.",
      },
      values: { ...submission.values, kind: current.product.kind },
    };
  }

  if (!(await categoryExists(db, submission.data.categoryId))) {
    return {
      status: "error",
      fieldErrors: { categoryId: "Elige una categoría de la lista." },
      values: submission.values,
    };
  }

  let imageUrl = submission.data.removeImage ? "" : current.product.imageUrl;
  let photoFailure: PhotoUploadFailure | undefined;
  if (submission.image) {
    const upload = await uploadProductImage(
      submission.data.name,
      submission.image,
    );
    if (upload.ok) {
      imageUrl = upload.url;
    } else {
      photoFailure = upload.reason;
    }
  }

  await updateProductRecord(
    productId,
    {
      categoryId: submission.data.categoryId,
      name: submission.data.name,
      kind: submission.data.kind,
      priceCents: submission.data.priceCents,
      imageUrl,
      active: submission.data.active,
      needsKitchen: submission.data.needsKitchen,
    },
    db,
  );

  revalidateCatalogRoutes(productId);
  if (photoFailure) {
    return {
      status: "saved",
      message: "Cambios guardados",
      photoWarning: photoWarningMessage(photoFailure),
      fieldErrors: {},
      values: { ...submission.values, removeImage: false },
    };
  }
  redirect("/admin/catalogo?guardado=1");
}

export async function toggleProductActiveAction(
  productId: number,
  active: boolean,
): Promise<{ ok: true; active: boolean } | { ok: false; error: string }> {
  await requireAdmin();

  const parsed = toggleSchema.safeParse({ productId, active });
  if (!parsed.success) {
    return {
      ok: false,
      error: "No se pudo actualizar el estado del producto.",
    };
  }

  const updated = await setProductActiveRecord(
    parsed.data.productId,
    parsed.data.active,
  );
  if (!updated) {
    return { ok: false, error: "No se encontró el producto en el catálogo." };
  }

  revalidateCatalogRoutes(updated.id);
  return { ok: true, active: updated.active };
}
