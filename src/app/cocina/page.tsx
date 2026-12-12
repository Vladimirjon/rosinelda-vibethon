import { StaffPage } from "../../components/staff/staff-page";
import { requireUser } from "../../server/auth";
import { countPreparingOrders } from "../../server/db/area-reads";

export default async function KitchenPage() {
  const user = await requireUser();
  const total = await countPreparingOrders();
  const summary = total
    ? `${total} ${total === 1 ? "pedido" : "pedidos"} en preparación.`
    : "No hay pedidos en preparación.";

  return <StaffPage path="/cocina" summary={summary} user={user} />;
}
