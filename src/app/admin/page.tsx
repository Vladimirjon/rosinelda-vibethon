import { StaffPage } from "../../components/staff/staff-page";
import { requireAdmin } from "../../server/auth";
import { countValidSales } from "../../server/db/area-reads";

export default async function AdminPage() {
  const user = await requireAdmin();
  const total = await countValidSales();
  const summary = total
    ? `${total} ${total === 1 ? "venta" : "ventas"} con factura vigente.`
    : "No hay ventas con factura vigente.";

  return <StaffPage path="/admin" summary={summary} user={user} />;
}
