import { StaffPage } from "../../components/staff/staff-page";
import { requireUser } from "../../server/auth";
import { KitchenQueue } from "./kitchen-queue";

export default async function KitchenPage() {
  const user = await requireUser();
  return (
    <StaffPage path="/cocina" user={user}>
      <KitchenQueue />
    </StaffPage>
  );
}
