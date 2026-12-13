import { StaffPage } from "../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../components/ui/skeleton";
import { getCurrentUser } from "../../server/auth";

const categoryTabs = ["todas", "copas", "conos", "bebidas", "postres"];
const tiles = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];

export default async function CashierLoading() {
  const user = await getCurrentUser();
  return (
    <StaffPage path="/caja" user={user ?? undefined}>
      <LoadingRegion className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,28%)]">
        <section className="min-w-0 px-4 pt-4 pb-24 md:px-6 lg:pb-8">
          <div className="grid gap-4">
            <div className="grid gap-2 border-b border-beige pb-4">
              <Skeleton className="h-7 w-48 rounded" />
              <Skeleton className="h-5 w-60 max-w-full rounded" />
            </div>
            <div className="grid gap-2">
              <Skeleton className="h-6 w-32 rounded" />
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-12 w-28 rounded-lg" />
                <Skeleton className="h-12 w-40 rounded-lg" />
              </div>
            </div>
            <Skeleton className="h-12 w-full max-w-md rounded-lg lg:hidden" />
            <div className="staff-segments">
              {categoryTabs.map((tab) => (
                <Skeleton className="h-12 w-16 shrink-0 rounded-lg" key={tab} />
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {tiles.map((id) => (
              <div
                className="grid gap-2 rounded-xl border border-beige pb-3"
                key={id}
              >
                <Skeleton className="aspect-[4/3] w-full rounded-t-xl" />
                <Skeleton className="mx-3 h-5 w-4/5 rounded" />
                <Skeleton className="mx-3 h-7 w-16 rounded" />
              </div>
            ))}
          </div>
        </section>

        <aside className="hidden border-l border-beige bg-blanco p-5 lg:flex lg:flex-col">
          <div className="grid gap-2 border-b border-beige pb-4">
            <Skeleton className="h-7 w-24 rounded" />
            <Skeleton className="h-4 w-32 rounded" />
          </div>
          <div className="my-3 grid gap-2 rounded-xl bg-beige/20 p-4">
            <Skeleton className="size-6 rounded" />
            <Skeleton className="h-5 w-36 rounded" />
            <Skeleton className="h-5 w-48 max-w-full rounded" />
          </div>
        </aside>
      </LoadingRegion>
    </StaffPage>
  );
}
