import { StaffPage } from "../../../components/staff/staff-page";
import { requireAdmin } from "../../../server/auth";
import { readSiteAdminData } from "../../../server/site-admin";
import { PromotionsManager } from "./promotions-manager";
import { SiteSettingsForm } from "./settings-form";

export default async function SiteAdminPage() {
  const user = await requireAdmin();
  const data = await readSiteAdminData();

  return (
    <StaffPage path="/admin/sitio" user={user}>
      <div className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <section className="grid gap-5">
          <div className="grid gap-1">
            <h2 className="font-serif text-2xl leading-tight text-marron">
              Datos del local
            </h2>
            <p className="text-[16px] text-marron-claro">
              Actualiza la información que ve tu clientela.
            </p>
          </div>
          <SiteSettingsForm initialValues={data.settings} />
        </section>
        <section className="grid gap-5 border-t border-beige pt-6">
          <div className="grid gap-1">
            <h2 className="font-serif text-2xl leading-tight text-marron">
              Promociones
            </h2>
            <p className="text-[16px] text-marron-claro">
              Activa o desactiva lo que se muestra en el sitio.
            </p>
          </div>
          <PromotionsManager promotions={data.promotions} />
        </section>
      </div>
    </StaffPage>
  );
}
