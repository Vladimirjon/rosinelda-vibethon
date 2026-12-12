import { StaffPage } from "../../../../components/staff/staff-page";
import { requireAdmin } from "../../../../server/auth";
import { listProductsWithRecipes } from "../../../../server/inventory";
import { RecipesManager } from "./recipes-manager";

export default async function RecipesPage() {
  const user = await requireAdmin();
  const { products, supplies } = await listProductsWithRecipes();

  return (
    <StaffPage path="/admin/inventario" user={user}>
      <RecipesManager products={products} supplies={supplies} />
    </StaffPage>
  );
}
