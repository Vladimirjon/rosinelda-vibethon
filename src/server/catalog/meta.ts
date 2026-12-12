import type { products } from "../db/schema";

export type ProductKind = (typeof products.$inferSelect)["kind"];

export const PRODUCT_KINDS = [
  "SIMPLE",
  "BUILDER",
  "CONE",
  "CUP",
  "FLAVOR",
  "TOPPING",
] as const satisfies readonly ProductKind[];

export const PRODUCT_KIND_LABELS: Readonly<Record<ProductKind, string>> = {
  SIMPLE: "Simple",
  BUILDER: "Armable",
  CONE: "Cono",
  CUP: "Copa",
  FLAVOR: "Sabor",
  TOPPING: "Topping",
};

export const FALLBACK_DEMO_IMAGE = "/demo/marcador.svg";
export const MAX_PRODUCT_IMAGE_BYTES = 3 * 1024 * 1024;
export const MAX_PRODUCT_NAME_LENGTH = 120;
export const MAX_PRODUCT_PRICE_CENTS = 10_000_000;

export function hasProductImage(imageUrl: string) {
  const trimmed = imageUrl.trim();
  return trimmed.length > 0 && trimmed !== FALLBACK_DEMO_IMAGE;
}

export function productInitial(name: string) {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase("es-EC") : "?";
}

export type ProductField = "name" | "categoryId" | "kind" | "price" | "image";

export type ProductFieldErrors = Partial<Record<ProductField, string>>;

export type ProductFormValues = {
  name: string;
  categoryId: string;
  kind: ProductKind;
  price: string;
  needsKitchen: boolean;
  active: boolean;
  removeImage: boolean;
};

export type PhotoUploadFailure = "missing-token" | "upload-failed";

export function photoWarningMessage(reason: PhotoUploadFailure) {
  if (reason === "missing-token") {
    return "El producto se guardó sin foto nueva porque falta configurar el almacenamiento de imágenes (BLOB_READ_WRITE_TOKEN).";
  }
  return "No se pudo subir la foto. El producto se guardó sin cambiar la imagen; intenta subirla más adelante.";
}

export type ProductFormState = {
  status: "idle" | "error" | "saved";
  message?: string;
  photoWarning?: string;
  fieldErrors: ProductFieldErrors;
  values: ProductFormValues;
};
