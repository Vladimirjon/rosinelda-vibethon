import { StaffPage } from "../../components/staff/staff-page";
import { requireUser } from "../../server/auth";
import { readCashierCounts } from "../../server/db/area-reads";

export default async function CashierPage() {
  const user = await requireUser();
  const { products, categories } = await readCashierCounts();
  const productLabel = products === 1 ? "producto activo" : "productos activos";
  const categoryLabel = categories === 1 ? "categoría" : "categorías";
  const summary = products
    ? `${products} ${productLabel} en ${categories} ${categoryLabel}.`
    : "No hay productos activos.";

  return <StaffPage path="/caja" summary={summary} user={user} />;
}
