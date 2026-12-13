"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button, buttonClassName } from "../../../components/ui/button";
import {
  CheckboxField,
  Field,
  fieldDescribedBy,
  Input,
  Select,
} from "../../../components/ui/field";
import { StatusNotice } from "../../../components/ui/status-notice";
import {
  hasProductImage,
  MAX_PRODUCT_NAME_LENGTH,
  PRODUCT_KIND_LABELS,
  PRODUCT_KINDS,
  type ProductFormState,
  type ProductFormValues,
  type ProductKind,
} from "../../../server/catalog/meta";
import { createProductAction, updateProductAction } from "./actions";
import { ProductAvatar } from "./product-avatar";

type CategoryOption = {
  id: number;
  name: string;
};

export function ProductForm({
  mode,
  productId,
  categories,
  initialValues,
  currentImageUrl = "",
  usedInSales = false,
  photoUploadConfigured,
  initialSaved = false,
  initialPhotoWarning,
}: {
  mode: "create" | "edit";
  productId?: number;
  categories: readonly CategoryOption[];
  initialValues: ProductFormValues;
  currentImageUrl?: string;
  usedInSales?: boolean;
  photoUploadConfigured: boolean;
  initialSaved?: boolean;
  initialPhotoWarning?: string;
}) {
  const serverAction =
    mode === "edit" && productId !== undefined
      ? updateProductAction.bind(null, productId)
      : createProductAction;

  const initialState: ProductFormState = {
    status: initialSaved ? "saved" : "idle",
    message: initialSaved ? "Cambios guardados" : undefined,
    photoWarning: initialPhotoWarning,
    fieldErrors: {},
    values: initialValues,
  };

  const [state, formAction, pending] = useActionState(
    serverAction,
    initialState,
  );
  const [values, setValues] = useState<ProductFormValues>(initialValues);
  const [selectedFileName, setSelectedFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.status === "saved") {
      setValues((prev) => ({ ...prev, removeImage: false }));
      setSelectedFileName("");
    }
  }, [state]);

  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "error") {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setSelectedFileName("");
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
    }
  }, [state]);

  const errors = state.fieldErrors;
  const hasExistingPhoto = hasProductImage(currentImageUrl);
  const kindLocked = mode === "edit" && usedInSales;

  return (
    <div className="grid max-w-2xl gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
      <div>
        <Link
          className={buttonClassName("ghost", "-ml-3 text-[16px]")}
          href="/admin/catalogo"
        >
          <ArrowLeft aria-hidden="true" size={20} />
          Volver al catálogo
        </Link>
        <h2 className="mt-2 font-serif text-[28px] leading-tight text-marron md:text-[32px]">
          {mode === "create" ? "Nuevo producto" : "Editar producto"}
        </h2>
      </div>

      {state.status === "saved" && state.message && (
        <StatusNotice
          autoDismissMs={6000}
          message={state.message}
          tone="success"
        />
      )}

      {state.photoWarning && (
        <StatusNotice message={state.photoWarning} tone="warning" />
      )}

      {state.status === "error" && state.message && (
        <StatusNotice message={state.message} tone="warning" />
      )}

      <form action={formAction} className="grid gap-5" noValidate ref={formRef}>
        <Field error={errors.name} htmlFor="name" label="Nombre">
          <Input
            aria-describedby={fieldDescribedBy("name", {
              hasError: Boolean(errors.name),
            })}
            autoComplete="off"
            id="name"
            invalid={Boolean(errors.name)}
            maxLength={MAX_PRODUCT_NAME_LENGTH}
            name="name"
            onChange={(event) =>
              setValues((prev) => ({ ...prev, name: event.target.value }))
            }
            placeholder="Ejemplo: Copa Rosinelda"
            required
            value={values.name}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            error={errors.categoryId}
            htmlFor="categoryId"
            label="Categoría"
          >
            <Select
              aria-describedby={fieldDescribedBy("categoryId", {
                hasError: Boolean(errors.categoryId),
              })}
              id="categoryId"
              invalid={Boolean(errors.categoryId)}
              name="categoryId"
              onChange={(event) =>
                setValues((prev) => ({
                  ...prev,
                  categoryId: event.target.value,
                }))
              }
              required
              value={values.categoryId}
            >
              <option value="">Elige una categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            error={errors.kind}
            hint={
              kindLocked
                ? "Este producto ya tiene ventas registradas y su tipo no puede cambiar."
                : undefined
            }
            htmlFor="kind"
            label="Tipo"
          >
            {kindLocked && (
              <input name="kind" type="hidden" value={values.kind} />
            )}
            <Select
              aria-describedby={fieldDescribedBy("kind", {
                hasHint: kindLocked,
                hasError: Boolean(errors.kind),
              })}
              disabled={kindLocked}
              id="kind"
              invalid={Boolean(errors.kind)}
              name={kindLocked ? undefined : "kind"}
              onChange={(event) =>
                setValues((prev) => ({
                  ...prev,
                  kind: event.target.value as ProductKind,
                }))
              }
              required
              value={values.kind}
            >
              {PRODUCT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {PRODUCT_KIND_LABELS[kind]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          error={errors.price}
          hint="Incluye IVA. Acepta punto o coma, por ejemplo 3.25 o 3,25."
          htmlFor="price"
          label="Precio en dólares"
        >
          <Input
            aria-describedby={fieldDescribedBy("price", {
              hasHint: true,
              hasError: Boolean(errors.price),
            })}
            autoComplete="off"
            className="sm:max-w-[14rem] tabular-nums"
            id="price"
            inputMode="decimal"
            invalid={Boolean(errors.price)}
            name="price"
            onChange={(event) =>
              setValues((prev) => ({ ...prev, price: event.target.value }))
            }
            placeholder="3.25"
            required
            value={values.price}
          />
        </Field>

        <fieldset className="grid gap-1 border-y border-beige py-3">
          <legend className="sr-only">Opciones de operación</legend>
          <CheckboxField
            checked={values.needsKitchen}
            hint="Envía el pedido a la cola de cocina al confirmar la venta."
            id="needsKitchen"
            label="Pasa por cocina"
            name="needsKitchen"
            onChange={(event) =>
              setValues((prev) => ({
                ...prev,
                needsKitchen: event.target.checked,
              }))
            }
          />
          <CheckboxField
            checked={values.active}
            hint="Si lo desactivas, deja de aparecer en caja sin borrar su historial."
            id="active"
            label="Activo"
            name="active"
            onChange={(event) =>
              setValues((prev) => ({ ...prev, active: event.target.checked }))
            }
          />
        </fieldset>

        <Field
          error={errors.image}
          hint={
            photoUploadConfigured
              ? "Opcional. JPG, PNG o WebP, máximo 3 MB."
              : "Opcional. JPG, PNG o WebP, máximo 3 MB. Falta configurar el almacenamiento de fotos en este entorno; puedes guardar sin foto."
          }
          htmlFor="image"
          label="Foto"
        >
          {mode === "edit" && hasExistingPhoto && (
            <div className="mb-1 flex flex-wrap items-center gap-4">
              <ProductAvatar
                imageUrl={currentImageUrl}
                name={values.name || "Producto"}
              />
              <CheckboxField
                checked={values.removeImage}
                id="removeImage"
                label="Quitar foto actual"
                name="removeImage"
                onChange={(event) =>
                  setValues((prev) => ({
                    ...prev,
                    removeImage: event.target.checked,
                  }))
                }
              />
            </div>
          )}
          <div
            className={`relative flex flex-wrap items-center gap-3 rounded-lg bg-blanco p-2 text-[16px] text-marron ${
              errors.image
                ? "border-2 border-marron"
                : "border border-marron-claro"
            }`}
          >
            <input
              accept="image/jpeg,image/png,image/webp"
              aria-describedby={fieldDescribedBy("image", {
                hasHint: true,
                hasError: Boolean(errors.image),
              })}
              aria-invalid={Boolean(errors.image) || undefined}
              className="peer sr-only"
              id="image"
              name="image"
              onChange={(event) =>
                setSelectedFileName(event.target.files?.[0]?.name ?? "")
              }
              ref={fileInputRef}
              type="file"
            />
            <label
              className={buttonClassName(
                "secondary",
                "shrink-0 px-4 text-[15px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-marron",
              )}
              htmlFor="image"
            >
              {selectedFileName ? "Cambiar foto" : "Elegir foto"}
            </label>
            <span className="min-w-0 flex-1 text-[15px] text-marron-claro wrap-anywhere">
              {selectedFileName || "Ningún archivo seleccionado"}
            </span>
          </div>
        </Field>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button disabled={pending} type="submit" variant="accent">
            {pending ? "Guardando..." : "Guardar"}
          </Button>
          <Link className={buttonClassName("secondary")} href="/admin/catalogo">
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
}
