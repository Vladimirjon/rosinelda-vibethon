import { StaffPage } from "../../../components/staff/staff-page";
import { requireAdmin } from "../../../server/auth";
import { listCatalogForAdmin } from "../../../server/catalog";
import { CatalogList } from "./catalog-list";

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ guardado?: string }>;
}) {
  const user = await requireAdmin();
  const [products, params] = await Promise.all([
    listCatalogForAdmin(),
    searchParams,
  ]);

  return (
    <StaffPage path="/admin/catalogo" user={user}>
      <CatalogList initialSaved={params.guardado === "1"} products={products} />
    </StaffPage>
  );
}
