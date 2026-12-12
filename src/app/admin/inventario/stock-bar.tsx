import { stockBarMetrics } from "../../../server/inventory/meta";

export function StockBar({
  stockQty,
  minQty,
}: {
  stockQty: number;
  minQty: number;
}) {
  const { stockPct, minPct, low } = stockBarMetrics(stockQty, minQty);

  return (
    <div
      aria-hidden="true"
      className={`relative h-2.5 w-full overflow-hidden rounded-sm border bg-blanco ${
        low ? "border-marron" : "border-beige"
      }`}
    >
      <div
        className={`h-full transition-[width] duration-150 motion-reduce:transition-none ${
          low
            ? stockPct > 0
              ? "border-r border-marron bg-amarillo"
              : "bg-amarillo"
            : "bg-marron"
        }`}
        style={{ width: `${stockPct}%` }}
      />
      <span
        className={`absolute top-0 bottom-0 w-0.5 ${
          !low && minPct <= stockPct ? "bg-blanco" : "bg-marron"
        }`}
        style={{
          left: `clamp(0px, calc(${minPct}% - 1px), calc(100% - 2px))`,
        }}
      />
    </div>
  );
}
