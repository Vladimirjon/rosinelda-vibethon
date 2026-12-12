import { StaffPage } from "../../../../components/staff/staff-page";
import { requireAdmin } from "../../../../server/auth";
import {
  isImageUploadConfigured,
  listCategories,
} from "../../../../server/catalog";
import { ProductForm } from "../product-form";

export default async function NewProductPage() {
  const user = await requireAdmin();
  const categories = await listCategories();

  return (
    <StaffPage path="/admin/catalogo" user={user}>
      <ProductForm
        categories={categories}
        initialValues={{
          name: "",
          categoryId: categories[0] ? String(categories[0].id) : "",
          kind: "SIMPLE",
          price: "",
          needsKitchen: true,
          active: true,
          removeImage: false,
        }}
        mode="create"
        photoUploadConfigured={isImageUploadConfigured()}
      />
    </StaffPage>
  );
}
