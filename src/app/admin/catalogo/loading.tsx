import { StaffPage } from "../../../components/staff/staff-page";
import { LoadingRegion, Skeleton } from "../../../components/ui/skeleton";

const groups = [
  { id: "g1", items: ["a1", "a2", "a3"] },
  { id: "g2", items: ["b1", "b2", "b3"] },
];

export default function CatalogLoading() {
  return (
    <StaffPage path="/admin/catalogo">
      <LoadingRegion className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 max-lg:basis-full">
            <Skeleton className="h-12 min-w-[220px] flex-1 rounded-lg sm:max-w-sm" />
            <div className="staff-segments">
              <Skeleton className="h-12 w-20 rounded-lg" />
              <Skeleton className="h-12 w-20 rounded-lg" />
            </div>
          </div>
          <Skeleton className="h-12 w-40 rounded-lg" />
        </div>

        <div className="grid gap-8">
          {groups.map(({ id, items }) => (
            <section className="grid gap-2" key={id}>
              <div className="flex items-baseline justify-between gap-2">
                <Skeleton className="h-7 w-36 rounded" />
                <Skeleton className="h-4 w-20 rounded" />
              </div>
              <div className="border-t border-beige">
                {items.map((item) => (
                  <div
                    className="grid gap-3 border-b border-beige py-3 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center md:gap-6"
                    key={item}
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-12 shrink-0 rounded-full" />
                      <div className="grid flex-1 gap-1.5">
                        <Skeleton className="h-5 w-44 max-w-full rounded" />
                        <Skeleton className="h-4 w-28 rounded" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-16 rounded" />
                    <div className="flex gap-2">
                      <Skeleton className="size-12 rounded-lg" />
                      <Skeleton className="h-12 w-20 rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </LoadingRegion>
    </StaffPage>
  );
}
