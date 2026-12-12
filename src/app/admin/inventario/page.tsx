import { StaffPage } from "../../../components/staff/staff-page";
import { requireAdmin } from "../../../server/auth";
import { countLowSupplies } from "../../../server/db/area-reads";

export default async function InventoryPage() {
  const user = await requireAdmin();
  const total = await countLowSupplies();
  const summary = total
    ? `${total} ${total === 1 ? "insumo" : "insumos"} en el mínimo o por debajo.`
    : "No hay insumos en el mínimo o por debajo.";

  return <StaffPage path="/admin/inventario" summary={summary} user={user} />;
}
