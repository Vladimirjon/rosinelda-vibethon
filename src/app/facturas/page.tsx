import { StaffPage } from "../../components/staff/staff-page";
import { requireUser } from "../../server/auth";
import { countInvoices } from "../../server/db/area-reads";

export default async function InvoicesPage() {
  const user = await requireUser();
  const total = await countInvoices();
  const summary = total
    ? `${total} ${total === 1 ? "factura emitida" : "facturas emitidas"}.`
    : "No hay facturas emitidas.";

  return <StaffPage path="/facturas" summary={summary} user={user} />;
}
