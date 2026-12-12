import { StaffPage } from "../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../components/ui/skeleton";

const filters = ["todas", "vigentes", "anuladas"];
const rows = ["f1", "f2", "f3", "f4", "f5", "f6"];

export default function InvoicesLoading() {
  return (
    <StaffPage path="/facturas">
      <LoadingRegion className="grid max-w-5xl gap-5 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-12 min-w-0 flex-1 basis-40 rounded-lg" />
          <Skeleton className="h-12 w-28 rounded-lg" />
        </div>

        <div className="flex gap-4 py-2">
          {filters.map((id) => (
            <Skeleton className="h-6 w-20 rounded" key={id} />
          ))}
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
