import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { StaffPage } from "../../../../components/staff/staff-page";
import { buttonClassName } from "../../../../components/ui/button";
import { requireAdmin } from "../../../../server/auth";
import { SupplyForm } from "../supply-form";

export default async function NewSupplyPage() {
  const user = await requireAdmin();

  return (
    <StaffPage path="/admin/inventario" user={user}>
      <div className="grid max-w-2xl gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <div>
          <Link
            className={buttonClassName("ghost", "-ml-3 text-[16px]")}
            href="/admin/inventario"
          >
            <ArrowLeft aria-hidden="true" size={20} />
            Volver a inventario
          </Link>
          <h2 className="mt-2 font-serif text-[28px] leading-tight text-marron md:text-[32px]">
            Nuevo insumo
          </h2>
        </div>

        <SupplyForm
          initialValues={{ name: "", unit: "G", minQty: "0" }}
          mode="create"
        />
      </div>
    </StaffPage>
  );
}
