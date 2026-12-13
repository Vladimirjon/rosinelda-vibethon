import { StaffPage } from "../../../../components/staff/staff-page";
import { FormSkeleton } from "../../../../components/ui/skeleton";

export default function EditProductLoading() {
  return (
    <StaffPage path="/admin/catalogo">
      <FormSkeleton />
    </StaffPage>
  );
}
