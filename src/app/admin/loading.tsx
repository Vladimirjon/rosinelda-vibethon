import { StaffPage } from "../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../components/ui/skeleton";

const ranges = ["hoy", "7d", "30d"];
const payments = ["efectivo", "transferencia", "tarjeta"];
const topProducts = ["p1", "p2", "p3", "p4"];
const lowSupplies = ["s1", "s2", "s3"];

export default function AdminPanelLoading() {
  return (
    <StaffPage path="/admin">
      <LoadingRegion className="grid min-w-0 gap-8 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <div className="flex flex-wrap gap-4 py-2">
          {ranges.map((id) => (
            <Skeleton className="h-6 w-16 rounded" key={id} />
          ))}
        </div>

        <section className="grid gap-3">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <Skeleton className="h-14 w-52 rounded md:h-18 md:w-72" />
            <Skeleton className="h-5 w-48 rounded" />
          </div>
          <Skeleton className="h-5 w-32 rounded" />
        </section>

        <section className="grid gap-2">
          <Skeleton className="h-7 w-44 rounded" />
          <div className="border-t border-beige">
            {payments.map((id) => (
              <div
                className="grid gap-2 border-b border-beige py-3 sm:grid-cols-[minmax(120px,1fr)_minmax(0,2fr)_auto] sm:items-center sm:gap-4"
                key={id}
              >
                <Skeleton className="h-5 w-28 rounded" />
                <Skeleton className="h-2 w-full rounded" />
                <Skeleton className="ml-auto h-5 w-20 rounded" />
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-2">
          <Skeleton className="h-7 w-52 rounded" />
          <div className="border-t border-beige">
            {topProducts.map((id) => (
              <div
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-beige py-3"
                key={id}
              >
                <div className="grid gap-1.5">
                  <Skeleton className="h-5 w-48 max-w-full rounded" />
                  <Skeleton className="h-4 w-24 rounded" />
                </div>
                <Skeleton className="h-5 w-20 rounded" />
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <Skeleton className="h-7 w-28 rounded" />
            <Skeleton className="h-5 w-28 rounded" />
          </div>
          <div className="border-t border-beige">
            {lowSupplies.map((id) => (
              <div
                className="flex items-baseline justify-between gap-4 border-b border-beige py-3"
                key={id}
              >
                <Skeleton className="h-5 w-40 rounded" />
                <Skeleton className="h-5 w-28 rounded" />
              </div>
            ))}
          </div>
        </section>
      </LoadingRegion>
    </StaffPage>
  );
}
