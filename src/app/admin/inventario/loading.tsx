import { StaffPage } from "../../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../../components/ui/skeleton";

const supplies = ["i1", "i2", "i3", "i4", "i5", "i6"];

export default function InventoryLoading() {
  return (
    <StaffPage path="/admin/inventario">
      <LoadingRegion className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Skeleton className="h-12 w-full rounded-lg sm:min-w-[220px] sm:max-w-sm sm:flex-1" />
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-12 w-28 rounded-lg" />
            <Skeleton className="h-12 w-36 rounded-lg" />
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <Skeleton className="h-7 w-28 rounded" />
          <Skeleton className="h-4 w-44 rounded" />
        </div>

        <div className="border-t border-beige">
          {supplies.map((id) => (
            <div
              className="grid gap-3 border-b border-beige py-4 md:grid-cols-[minmax(0,1.15fr)_minmax(200px,1fr)_auto] md:items-center md:gap-x-6"
              key={id}
            >
              <div className="grid gap-1.5">
                <Skeleton className="h-5 w-44 max-w-full rounded" />
                <Skeleton className="h-4 w-32 rounded" />
              </div>
              <div className="grid gap-2">
                <div className="flex justify-between gap-3">
                  <Skeleton className="h-5 w-20 rounded" />
                  <Skeleton className="h-4 w-24 rounded" />
                </div>
                <Skeleton className="h-2 w-full rounded" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-12 w-24 rounded-lg" />
                <Skeleton className="h-12 w-20 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </LoadingRegion>
    </StaffPage>
  );
}
