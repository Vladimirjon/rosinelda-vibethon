import { Search } from "lucide-react";
import Link from "next/link";
import { StaffPage } from "../../components/staff/staff-page";
import { Button } from "../../components/ui/button";
import { controlClassName } from "../../components/ui/field";
import { requireUser } from "../../server/auth";
import {
  INVOICE_LIST_LIMIT,
  type InvoiceFilter,
  listInvoices,
} from "../../server/invoices";
import { formatFolio, formatIssuedAt } from "../../server/invoices/format";
import { formatUsd } from "../../server/money";

const filters = [
  { value: "todas", label: "Todas" },
  { value: "vigentes", label: "Vigentes" },
  { value: "anuladas", label: "Anuladas" },
] as const;

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const filter: InvoiceFilter =
    params.estado === "vigentes" || params.estado === "anuladas"
      ? params.estado
      : "todas";
  const rows = await listInvoices(query, filter);

  return (
    <StaffPage path="/facturas" user={user}>
      <div className="grid max-w-5xl gap-5 px-5 py-6 md:px-8 md:py-8 lg:px-12">
        <search>
          <form action="/facturas" className="flex flex-wrap gap-3">
            {filter !== "todas" && (
              <input name="estado" type="hidden" value={filter} />
            )}
            <input
              aria-label="Buscar por número de factura o cliente"
              className={controlClassName(false, "min-w-0 flex-1 basis-56")}
              defaultValue={query}
              key={query}
              name="q"
              placeholder="Número o cliente"
              type="search"
            />
            <Button type="submit">
              <Search aria-hidden="true" size={20} />
              Buscar
            </Button>
          </form>
        </search>

        <nav aria-label="Estado de las facturas" className="flex gap-2">
          {filters.map(({ value, label }) => (
            <Link
              aria-current={filter === value ? "page" : undefined}
              className="inline-flex min-h-12 min-w-12 items-center justify-center px-3 text-[17px] underline-offset-8 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline"
              href={{
                pathname: "/facturas",
                query: {
                  ...(value === "todas" ? {} : { estado: value }),
                  ...(query ? { q: query } : {}),
                },
              }}
              key={value}
            >
              {label}
            </Link>
          ))}
        </nav>

        {rows.length === 0 ? (
          <p className="border-t border-beige py-8 text-[17px]">
            {query || filter !== "todas"
              ? "Ninguna factura coincide con la búsqueda."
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
        {rows.length === INVOICE_LIST_LIMIT && (
          <p className="text-[15px] text-marron-claro">
            Se muestran las {INVOICE_LIST_LIMIT} más recientes. Busca por número
            para ver una anterior.
          </p>
        )}
      </div>
    </StaffPage>
  );
}
