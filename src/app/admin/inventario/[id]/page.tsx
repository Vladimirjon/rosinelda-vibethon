import { notFound } from "next/navigation";
import { StaffPage } from "../../../../components/staff/staff-page";
import { requireAdmin } from "../../../../server/auth";
import { getSupplyDetail } from "../../../../server/inventory";
import { formatGuayaquilDateTime } from "../../../../server/inventory/meta";
import { SupplyDetail } from "../supply-detail";

export default async function SupplyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireAdmin();
  const { id: rawId } = await params;
  if (!/^[1-9]\d*$/.test(rawId)) notFound();

  const supplyId = Number.parseInt(rawId, 10);
  const detail = await getSupplyDetail(supplyId);
  if (!detail) notFound();

  const formattedMovements = detail.movements.map((movement) => ({
    id: movement.id,
    kind: movement.kind,
    deltaQty: movement.deltaQty,
    actorUsername: movement.actorUsername,
    createdAtLabel: formatGuayaquilDateTime(movement.createdAt),
    createdAtIso: movement.createdAt.toISOString(),
  }));

  return (
    <StaffPage path="/admin/inventario" user={user}>
      <SupplyDetail
        hasMovements={detail.hasMovements}
        movements={formattedMovements}
        supply={detail.supply}
      />
    </StaffPage>
  );
}
