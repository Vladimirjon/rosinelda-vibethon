import { StaffPage } from "../../../components/staff/staff-page";
import { requireAdmin } from "../../../server/auth";
import { countProducts } from "../../../server/db/area-reads";

export default async function CatalogPage() {
  const user = await requireAdmin();
  const total = await countProducts();
  const summary = total
    ? `${total} ${total === 1 ? "producto" : "productos"} en el catálogo.`
    : "No hay productos en el catálogo.";

  return <StaffPage path="/admin/catalogo" summary={summary} user={user} />;
}
