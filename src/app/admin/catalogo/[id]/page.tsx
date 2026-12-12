import { notFound } from "next/navigation";
import { StaffPage } from "../../../../components/staff/staff-page";
import { requireAdmin } from "../../../../server/auth";
import {
  getProductForEdit,
  isImageUploadConfigured,
  listCategories,
} from "../../../../server/catalog";
import { photoWarningMessage } from "../../../../server/catalog/meta";
import { formatUsdInput } from "../../../../server/money";
import { ProductForm } from "../product-form";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ guardado?: string; foto?: string }>;
}) {
  const user = await requireAdmin();
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  if (!/^[1-9]\d*$/.test(rawId)) notFound();

  const productId = Number.parseInt(rawId, 10);
  const [record, categories] = await Promise.all([
    getProductForEdit(productId),
    listCategories(),
  ]);
  if (!record) notFound();

  const photoWarning =
    query.foto === "missing-token" || query.foto === "upload-failed"
      ? photoWarningMessage(query.foto)
      : undefined;

  return (
    <StaffPage path="/admin/catalogo" user={user}>
      <ProductForm
        categories={categories}
        currentImageUrl={record.product.imageUrl}
        initialPhotoWarning={photoWarning}
        initialSaved={query.guardado === "1"}
        initialValues={{
          name: record.product.name,
          categoryId: String(record.product.categoryId),
          kind: record.product.kind,
          price: formatUsdInput(record.product.priceCents),
          needsKitchen: record.product.needsKitchen,
          active: record.product.active,
          removeImage: false,
        }}
        mode="edit"
        photoUploadConfigured={isImageUploadConfigured()}
        productId={record.product.id}
        usedInSales={record.usedInSales}
      />
    </StaffPage>
  );
}
