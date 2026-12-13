import Link from "next/link";
import { StaffPage } from "../../components/staff/staff-page";
import { requireAdmin } from "../../server/auth";
import { formatRestockLabel } from "../../server/inventory/meta";
import { formatUsd } from "../../server/money";
import { type PanelRange, readPanelData } from "../../server/panel";
import { SalesBars } from "./sales-bars";

const ranges = [
  { value: "hoy", label: "Hoy" },
  { value: "7d", label: "7 días" },
  { value: "30d", label: "30 días" },
] as const;

function selectedRange(value?: string): PanelRange {
  return value === "7d" || value === "30d" ? value : "hoy";
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ rango?: string }>;
}) {
  const user = await requireAdmin();
  const params = await searchParams;
  const data = await readPanelData(selectedRange(params.rango));

  return (
    <StaffPage path="/admin" user={user}>
      <div className="staff-content grid min-w-0 gap-6">
        <nav aria-label="Periodo de ventas" className="staff-segments">
          {ranges.map(({ value, label }) => (
            <Link
              aria-current={data.range === value ? "page" : undefined}
              className="category-tab"
              href={`/admin?rango=${value}`}
              key={value}
            >
              {label}
            </Link>
          ))}
        </nav>

        <section aria-label="Resumen de ventas" className="grid gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-2">
            <p className="max-w-full font-serif text-4xl leading-none text-marron tabular-nums md:text-5xl">
              {formatUsd(data.totalCents)}
            </p>
            <p className="flex flex-wrap gap-x-3 text-[17px] text-marron tabular-nums">
              <span>
                {data.invoiceCount}{" "}
                {data.invoiceCount === 1 ? "factura" : "facturas"}
              </span>
              <span>Ticket promedio: {formatUsd(data.averageTicketCents)}</span>
            </p>
          </div>
          <p className="text-[17px] text-marron-claro">
            {data.invoiceCount
              ? "Total vendido"
              : "No hay ventas con factura vigente en este periodo."}
          </p>
        </section>

        <section aria-labelledby="pagos-titulo" className="grid gap-2">
          <h2
            className="font-serif text-2xl leading-tight text-marron"
            id="pagos-titulo"
          >
            Por forma de pago
          </h2>
          {data.invoiceCount ? (
            <ul className="border-t border-beige">
              {data.payments.map(({ label, amountCents }) => {
                const proportion = data.totalCents
                  ? (amountCents / data.totalCents) * 100
                  : 0;
                return (
                  <li
                    className="grid gap-2 border-b border-beige py-3 sm:grid-cols-[minmax(120px,1fr)_minmax(0,2fr)_auto] sm:items-center sm:gap-4"
                    key={label}
                  >
                    <span className="text-[17px] text-marron">{label}</span>
                    <span aria-hidden="true" className="h-1 w-full bg-beige">
                      <span
                        className="block h-full bg-marron"
                        style={{ width: `${proportion}%` }}
                      />
                    </span>
                    <span className="text-right text-[17px] text-marron tabular-nums">
                      {formatUsd(amountCents)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="border-t border-beige py-4 text-[17px] text-marron-claro">
              No hay pagos que mostrar en este periodo.
            </p>
          )}
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <SalesBars
            rows={data.hours
              .filter(({ count }) => count > 0)
              .map(({ hour, count }) => ({
                id: hour,
                label: `${String(hour).padStart(2, "0")}:00`,
                value: count,
              }))}
            title="Ventas por hora"
          />
          <SalesBars
            rows={data.flavors.map(({ id, name, units }) => ({
              id,
              label: name,
              value: units,
            }))}
            title="Unidades por sabor"
          />
        </div>

        <section aria-labelledby="productos-titulo" className="grid gap-2">
          <h2
            className="font-serif text-2xl leading-tight text-marron"
            id="productos-titulo"
          >
            Productos más vendidos
          </h2>
          {data.products.length ? (
            <ul className="border-t border-beige">
              {data.products.map(({ key, name, units, amountCents }) => (
                <li
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-beige py-3"
                  key={key}
                >
                  <div className="min-w-0">
                    <p className="text-[17px] font-semibold text-marron wrap-anywhere">
                      {name}
                    </p>
                    <p className="text-[15px] text-marron-claro tabular-nums">
                      {units} {units === 1 ? "unidad" : "unidades"}
                    </p>
                  </div>
                  <p className="text-right text-[17px] text-marron tabular-nums">
                    {formatUsd(amountCents)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-t border-beige py-4 text-[17px] text-marron-claro">
              No hay productos vendidos en este periodo.
            </p>
          )}
        </section>

        <section aria-labelledby="reponer-titulo" className="grid gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              className="font-serif text-2xl leading-tight text-marron"
              id="reponer-titulo"
            >
              Reponer
            </h2>
            <Link
              className="inline-flex min-h-12 min-w-12 items-center text-[17px] font-semibold text-marron underline-offset-4 hover:underline"
              href="/admin/inventario"
            >
              Ver inventario
            </Link>
          </div>
          {data.lowSupplies.length ? (
            <ul className="border-t border-beige">
              {data.lowSupplies.map(({ id, name, stockQty, minQty, unit }) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-beige py-3 text-[17px] text-marron"
                  key={id}
                >
                  <span className="min-w-0 wrap-anywhere">{name}</span>
                  <span className="text-right text-marron-claro tabular-nums">
                    {formatRestockLabel(stockQty, minQty, unit)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-t border-beige py-4 text-[17px] text-marron-claro">
              No hay insumos en el mínimo o por debajo.
            </p>
          )}
        </section>
      </div>
    </StaffPage>
  );
}
