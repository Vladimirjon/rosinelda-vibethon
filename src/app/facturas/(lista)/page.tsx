import { Search, X } from "lucide-react";
import Link from "next/link";
import { StaffPage } from "../../../components/staff/staff-page";
import { Button, buttonClassName } from "../../../components/ui/button";
import { controlClassName } from "../../../components/ui/field";
import { requireUser } from "../../../server/auth";
import {
  INVOICE_LIST_LIMIT,
  invoiceFilters,
  listInvoices,
  paymentLabels,
} from "../../../server/invoices";
import { formatFolio, formatIssuedAt } from "../../../server/invoices/format";
import { formatUsd } from "../../../server/money";

const periods = [
  { value: "hoy", label: "Hoy" },
  { value: "ayer", label: "Ayer" },
  { value: "7d", label: "Últimos 7 días" },
  { value: "", label: "Todas" },
] as const;

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const filters = invoiceFilters(await searchParams);
  const { q, estado, medio, periodo, desde, hasta, start, end } = filters;
  const { rows, count, totalCents } = await listInvoices(filters);
  const filtered = Boolean(q || estado !== "todas" || medio || start || end);

  return (
    <StaffPage path="/facturas" user={user}>
      <div className="staff-content grid gap-5">
        <search className="grid gap-3">
          <nav aria-label="Periodo de facturas" className="staff-segments">
            {periods.map(({ value, label }) => (
              <Link
                aria-current={
                  periodo === value || (!value && !start && !end)
                    ? "page"
                    : undefined
                }
                className="category-tab"
                href={{
                  pathname: "/facturas",
                  query: { q, estado, medio, periodo: value || undefined },
                }}
                key={label}
              >
                {label}
              </Link>
            ))}
          </nav>
          <form
            action="/facturas"
            className="invoice-filters"
            key={JSON.stringify([q, estado, medio, periodo, desde, hasta])}
          >
            <label className="grid min-w-0 gap-1">
              Número o cliente
              <input
                className={controlClassName(false)}
                defaultValue={q}
                maxLength={64}
                name="q"
                type="search"
              />
            </label>
            <label className="grid min-w-0 gap-1">
              Desde
              <input
                className={controlClassName(false, "px-2")}
                defaultValue={desde}
                name="desde"
                type="date"
              />
            </label>
            <label className="grid min-w-0 gap-1">
              Hasta
              <input
                className={controlClassName(false, "px-2")}
                defaultValue={hasta}
                name="hasta"
                type="date"
              />
            </label>
            <label className="grid min-w-0 gap-1">
              Estado
              <select
                name="estado"
                className={controlClassName(false)}
                defaultValue={estado}
              >
                <option value="todas">Todos</option>
                <option value="vigentes">Vigente</option>
                <option value="anuladas">Anulada</option>
              </select>
            </label>
            <label className="grid min-w-0 gap-1">
              Medio de pago
              <select
                name="medio"
                className={controlClassName(false)}
                defaultValue={medio ?? ""}
              >
                <option value="">Todos</option>
                {Object.entries(paymentLabels).map(([method, label]) => (
                  <option key={method} value={method}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {periodo && (
                <input name="periodo" type="hidden" value={periodo} />
              )}
              <Button type="submit" variant="accent">
                <Search aria-hidden="true" size={18} />
                Aplicar filtros
              </Button>
              {filtered && (
                <Link className={buttonClassName("ghost")} href="/facturas">
                  <X aria-hidden="true" size={18} />
                  Quitar filtros
                </Link>
              )}
            </div>
          </form>
        </search>

        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-serif text-xl">
            {count} {count === 1 ? "factura" : "facturas"}
          </h2>
          <p className="text-base tabular-nums">
            Total sin anuladas <strong>{formatUsd(totalCents)}</strong>
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="border-t border-beige py-8 text-[17px]">
            {filtered
              ? "No hay coincidencias. Cambia las fechas o elige Quitar filtros."
              : "Todavía no hay facturas. Se crean al cobrar en la caja."}
          </p>
        ) : (
          <ol className="border-t border-beige">
            {rows.map((row) => (
              <li className="border-b border-beige" key={row.number}>
                <Link
                  className="group grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-3 md:grid-cols-[7.5rem_minmax(0,1fr)_auto_8rem] md:gap-x-6"
                  href={`/facturas/${row.number}`}
                >
                  <span className="font-serif text-2xl leading-tight tabular-nums underline-offset-4 group-hover:underline">
                    {formatFolio(row.number)}
                  </span>
                  <span className="min-w-0 text-[17px] wrap-anywhere max-md:col-start-1 max-md:row-start-2">
                    {row.buyerName}
                    <span className="block text-sm text-marron-claro">
                      {paymentLabels[row.method]}
                    </span>
                  </span>
                  <span className="text-[15px] text-marron-claro tabular-nums max-md:col-start-1 max-md:row-start-3">
                    {formatIssuedAt(row.issuedAt)}
                  </span>
                  <span className="grid justify-items-end text-right tabular-nums max-md:col-start-2 max-md:row-span-3 max-md:row-start-1">
                    <span
                      className={`text-[19px] font-semibold ${row.voidAt ? "text-marron-claro line-through" : ""}`}
                    >
                      {formatUsd(row.totalCents)}
                    </span>
                    {row.voidAt && (
                      <span className="text-[14px] font-semibold">Anulada</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
        {count > INVOICE_LIST_LIMIT && (
          <p className="text-[15px] text-marron-claro">
            Se muestran las {INVOICE_LIST_LIMIT} más recientes. Busca por número
            para ver una anterior.
          </p>
        )}
      </div>
    </StaffPage>
  );
}
