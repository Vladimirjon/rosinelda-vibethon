import { StaffPage } from "../../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../../components/ui/skeleton";
import { getCurrentUser } from "../../../server/auth";

const filters = ["hoy", "ayer", "semana", "todas"];
const rows = ["f1", "f2", "f3", "f4", "f5", "f6"];

export default async function InvoicesLoading() {
  const user = await getCurrentUser();
  return (
    <StaffPage path="/facturas" user={user ?? undefined}>
      <LoadingRegion className="staff-content grid gap-5">
        <div className="grid gap-3">
          <div className="staff-segments">
            {filters.map((id) => (
              <Skeleton className="h-12 w-14 rounded-lg sm:w-20" key={id} />
            ))}
          </div>
          <div className="invoice-filters">
            {["q", "desde", "hasta", "estado", "medio"].map((id) => (
              <section className="grid min-w-0 gap-1" key={id}>
                <Skeleton className="h-5 w-16 rounded" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </section>
            ))}
            <div>
              <Skeleton className="h-12 w-36 rounded-lg" />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <Skeleton className="h-7 w-28 rounded" />
          <Skeleton className="h-6 w-36 rounded" />
        </div>

        <div className="border-t border-beige">
          {rows.map((id) => (
            <div
              className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-beige py-3 md:grid-cols-[7.5rem_minmax(0,1fr)_auto_8rem] md:gap-x-6"
              key={id}
            >
              <Skeleton className="h-7 w-24 rounded" />
              <Skeleton className="h-5 w-48 max-w-full rounded max-md:col-start-1 max-md:row-start-2" />
              <Skeleton className="h-4 w-32 rounded max-md:col-start-1 max-md:row-start-3" />
              <Skeleton className="ml-auto h-6 w-20 rounded max-md:col-start-2 max-md:row-span-3 max-md:row-start-1" />
            </div>
          ))}
        </div>
      </LoadingRegion>
    </StaffPage>
  );
}
