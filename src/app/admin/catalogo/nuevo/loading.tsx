import { StaffPage } from "../../../../components/staff/staff-page";
import { FormSkeleton } from "../../../../components/ui/skeleton";

export default function NewProductLoading() {
  return (
    <StaffPage path="/admin/catalogo">
      <FormSkeleton />
    </StaffPage>
  );
}
