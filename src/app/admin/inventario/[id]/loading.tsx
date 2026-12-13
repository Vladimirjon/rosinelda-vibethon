import { StaffPage } from "../../../../components/staff/staff-page";
import { FormSkeleton } from "../../../../components/ui/skeleton";

export default function SupplyDetailLoading() {
  return (
    <StaffPage path="/admin/inventario">
      <FormSkeleton fields={["f1", "f2", "f3"]} />
    </StaffPage>
  );
}
