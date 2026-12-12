import { StaffPage } from "../../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../../components/ui/skeleton";

const items = ["i1", "i2", "i3", "i4"];

export default function InvoiceDetailLoading() {
  return (
    <StaffPage path="/facturas">
      <LoadingRegion className="grid max-w-3xl gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-12 w-28 rounded-lg" />
          <Skeleton className="h-12 w-32 rounded-lg" />
        </div>

        <div className="grid gap-5 border-t-8 border-amarillo pt-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-14 rounded-full" />
              <div className="grid gap-2">
                <Skeleton className="h-7 w-40 rounded" />
                <Skeleton className="h-4 w-32 rounded" />
              </div>
            </div>
            <div className="grid justify-items-end gap-2 max-sm:justify-items-start">
              <Skeleton className="h-8 w-44 rounded" />
              <Skeleton className="h-4 w-36 rounded" />
            </div>
          </div>

          <Skeleton className="h-5 w-56 rounded" />

          <div className="grid gap-0">
            <div className="grid grid-cols-[4rem_minmax(0,1fr)_5rem] gap-3 border-b-2 border-marron/25 pb-2">
              <Skeleton className="h-4 w-12 rounded" />
              <Skeleton className="h-4 w-24 rounded" />
              <Skeleton className="ml-auto h-4 w-16 rounded" />
            </div>
            {items.map((id) => (
              <div
                className="grid grid-cols-[4rem_minmax(0,1fr)_5rem] items-center gap-3 border-b border-beige py-3"
                key={id}
              >
                <Skeleton className="h-5 w-8 rounded" />
                <Skeleton className="h-5 w-3/4 rounded" />
                <Skeleton className="ml-auto h-5 w-16 rounded" />
              </div>
            ))}
          </div>

          <div className="ml-auto grid w-full max-w-xs gap-2">
            <div className="flex justify-between gap-4">
              <Skeleton className="h-5 w-32 rounded" />
              <Skeleton className="h-5 w-16 rounded" />
            </div>
            <div className="flex justify-between gap-4">
              <Skeleton className="h-5 w-20 rounded" />
              <Skeleton className="h-5 w-16 rounded" />
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t-2 border-marron/25 pt-2">
              <Skeleton className="h-7 w-20 rounded" />
              <Skeleton className="h-8 w-24 rounded" />
            </div>
          </div>

          <Skeleton className="h-5 w-64 max-w-full rounded" />
        </div>
      </LoadingRegion>
    </StaffPage>
  );
}
