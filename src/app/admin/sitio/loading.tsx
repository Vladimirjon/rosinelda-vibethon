import { StaffPage } from "../../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../../components/ui/skeleton";

const settingsFields = ["s1", "s2", "s3", "s4"];
const promos = ["p1", "p2"];

export default function SiteAdminLoading() {
  return (
    <StaffPage path="/admin/sitio">
      <LoadingRegion className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <section className="grid max-w-2xl gap-5">
          <div className="grid gap-1.5">
            <Skeleton className="h-7 w-40 rounded" />
            <Skeleton className="h-5 w-64 max-w-full rounded" />
          </div>
          <div className="grid gap-4">
            {settingsFields.map((id) => (
              <div className="grid gap-2" key={id}>
                <Skeleton className="h-5 w-32 rounded" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ))}
            <Skeleton className="h-12 w-36 rounded-lg" />
          </div>
        </section>

        <section className="grid gap-5 border-t border-beige pt-6">
          <div className="grid gap-1.5">
            <Skeleton className="h-7 w-36 rounded" />
            <Skeleton className="h-5 w-72 max-w-full rounded" />
          </div>
          <div className="grid gap-3 border-t border-beige pt-3">
            {promos.map((id) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b border-beige pb-3"
                key={id}
              >
                <div className="grid gap-1.5">
                  <Skeleton className="h-5 w-48 max-w-full rounded" />
                  <Skeleton className="h-4 w-64 max-w-full rounded" />
                </div>
                <Skeleton className="h-12 w-28 rounded-lg" />
              </div>
            ))}
          </div>
        </section>
      </LoadingRegion>
    </StaffPage>
  );
}
