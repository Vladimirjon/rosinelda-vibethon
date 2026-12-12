import { StaffPage } from "../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../components/ui/skeleton";

const categoryTabs = ["todas", "copas", "conos", "bebidas", "postres"];
const tiles = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
const orderLines = ["l1", "l2", "l3"];

export default function CashierLoading() {
  return (
    <StaffPage path="/caja">
      <LoadingRegion className="lg:grid lg:min-h-[calc(100dvh-112px)] lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-w-0 px-4 pt-5 pb-28 md:px-8 md:pb-24 lg:px-10 lg:pb-10">
          <div className="grid gap-4">
            <Skeleton className="h-12 w-full max-w-md rounded-lg" />
            <div className="flex gap-4 overflow-hidden border-b border-beige pb-3">
              {categoryTabs.map((tab) => (
                <Skeleton className="h-6 w-20 shrink-0 rounded" key={tab} />
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4">
            {tiles.map((id) => (
              <div className="grid gap-2" key={id}>
                <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
                <Skeleton className="h-5 w-4/5 rounded" />
                <Skeleton className="h-5 w-16 rounded" />
              </div>
            ))}
          </div>
        </section>

        <aside className="hidden border-l border-beige bg-blanco p-5 lg:flex lg:flex-col">
          <div className="grid gap-2 border-b border-beige pb-4">
            <Skeleton className="h-7 w-24 rounded" />
            <Skeleton className="h-4 w-32 rounded" />
          </div>
          <div className="grid gap-4 py-5">
            {orderLines.map((id) => (
              <div className="flex items-center justify-between gap-3" key={id}>
                <div className="grid flex-1 gap-1.5">
                  <Skeleton className="h-5 w-3/4 rounded" />
                  <Skeleton className="h-4 w-1/3 rounded" />
                </div>
                <Skeleton className="h-5 w-14 rounded" />
              </div>
            ))}
          </div>
          <div className="mt-auto grid gap-3 border-t border-beige pt-4">
            <div className="flex justify-between">
              <Skeleton className="h-6 w-20 rounded" />
              <Skeleton className="h-7 w-24 rounded" />
            </div>
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        </aside>
      </LoadingRegion>
    </StaffPage>
  );
}
