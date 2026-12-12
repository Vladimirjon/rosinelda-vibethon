import { StaffPage } from "../../../components/staff/staff-page";
import { requireAdmin } from "../../../server/auth";
import { listSuppliesForAdmin } from "../../../server/inventory";
import { InventoryList } from "./inventory-list";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ guardado?: string }>;
}) {
  const user = await requireAdmin();
  const [supplies, params] = await Promise.all([
    listSuppliesForAdmin(),
    searchParams,
  ]);

  return (
    <StaffPage path="/admin/inventario" user={user}>
      <InventoryList
        initialSaved={params.guardado === "1"}
        supplies={supplies}
      />
    </StaffPage>
  );
}
