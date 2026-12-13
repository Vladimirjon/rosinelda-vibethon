import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLogo } from "../../../components/brand/logo";
import { StaffPage } from "../../../components/staff/staff-page";
import { buttonClassName } from "../../../components/ui/button";
import { StatusNotice } from "../../../components/ui/status-notice";
import { requireUser } from "../../../server/auth";
import { getDatabase } from "../../../server/db/client";
import { settings } from "../../../server/db/schema";
import { paymentLabels, readInvoice } from "../../../server/invoices";
import {
  formatFolio,
  formatIssuedAt,
  groupInvoiceExtras,
} from "../../../server/invoices/format";
import { formatUsd } from "../../../server/money";
import { parseContact } from "../../../server/site/contact";
import { PrintButton } from "./print-button";
import { TicketQr } from "./ticket-qr";
import { VoidForm } from "./void-form";

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ folio: string }>;
  searchParams: Promise<{ anulada?: string }>;
}) {
  const user = await requireUser();
  const { folio } = await params;
  if (!/^[1-9]\d{0,8}$/.test(folio)) notFound();
  const data = await readInvoice(Number(folio));
  if (!data) notFound();

  const { invoice, lines } = data;
  const showVoidNotice = invoice.voidAt && (await searchParams).anulada === "1";
  const db = await getDatabase();
  const shop = await db
    .select({ contactText: settings.contactText })
    .from(settings)
    .where(eq(settings.id, 1))
    .get();
  const { address, phone } = parseContact(shop?.contactText ?? "");
  const totals = [
    ...(invoice.discountCents
      ? [{ label: "Descuento aplicado", cents: -invoice.discountCents }]
      : []),
    { label: "Subtotal sin IVA", cents: invoice.subtotalCents },
    { label: `IVA ${invoice.vatBps / 100} %`, cents: invoice.vatCents },
  ];
  const cash = data.cashReceivedCents;
  const fields = [
    { label: "Cliente", value: invoice.buyerName },
    {
      label: "Identificación",
      value: invoice.buyerDemoDocument ?? "Sin identificación",
    },
    { label: "Forma de pago", value: paymentLabels[data.method] },
    ...(data.transferReference
      ? [{ label: "Referencia", value: data.transferReference }]
      : []),
  ];

  return (
    <StaffPage path="/facturas" user={user}>
      {showVoidNotice && (
        <StatusNotice autoDismissMs={4500} message="Factura anulada" />
      )}
      <div className="invoice-desk">
        <aside aria-label="Acciones de la factura" className="invoice-actions">
          <div className="invoice-actions-main">
            <Link
              className={buttonClassName("ghost", "justify-self-start")}
              href="/facturas"
            >
              <ArrowLeft aria-hidden="true" size={20} />
              Volver a facturas
            </Link>
            <PrintButton />
          </div>
          {user.role === "ADMIN" && !invoice.voidAt && (
            <div className="invoice-void">
              <VoidForm folio={invoice.number} />
            </div>
          )}
        </aside>
        <article aria-labelledby="invoice-number" className="invoice-paper">
          <header className="invoice-letterhead">
            <div className="grid min-w-0 gap-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
              <BrandLogo className="h-auto w-16" />
              <div className="min-w-0">
                <p className="font-serif text-[22px] leading-tight wrap-anywhere">
                  {invoice.issuerName}
                </p>
                <address className="mt-1 text-sm leading-snug not-italic wrap-anywhere">
                  <p>RUC {invoice.issuerDemoRuc}</p>
                  {address && <p>{address}</p>}
                  {phone && <p>Teléfono {phone}</p>}
                </address>
              </div>
            </div>
            <div className="grid content-start gap-1 self-start border-l border-beige pl-3 text-sm">
              <h2 className="text-base font-semibold" id="invoice-number">
                Factura
                <span className="mt-1 block font-serif text-[clamp(1.1875rem,3vw,2rem)] leading-tight font-normal wrap-anywhere">
                  N.º {formatFolio(invoice.number)}
                </span>
              </h2>
              <time
                className="text-pretty"
                dateTime={invoice.issuedAt.toISOString()}
              >
                {formatIssuedAt(invoice.issuedAt)}
              </time>
            </div>
          </header>

          {invoice.voidAt && (
            <div className="flex flex-wrap items-center gap-4 border-y border-beige py-3 wrap-anywhere">
              <strong className="-rotate-6 rounded-sm border-2 border-marron px-2 py-1 font-serif text-xl font-normal">
                Anulada
              </strong>
              <p className="min-w-0 flex-1 text-sm">
                {formatIssuedAt(invoice.voidAt)} por {data.voidedBy}.
                <br />
                Motivo: {invoice.voidReason}
              </p>
            </div>
          )}

          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-y border-beige py-2 sm:grid-cols-3">
            {fields.map(({ label, value }) => (
              <div
                className="min-w-0 wrap-anywhere first:col-span-2 sm:first:col-span-1"
                key={label}
              >
                <dt className="text-sm text-marron-claro">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <table className="invoice-lines">
            <thead>
              <tr>
                <th scope="col">Cant.</th>
                <th scope="col">Descripción</th>
                <th scope="col">P. unitario</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.qty}</td>
                  <td>
                    <span className="font-semibold">{line.name}</span>
                    {line.extras.length > 0 && (
                      <dl className="mt-0.5 grid gap-0.5 text-sm leading-snug">
                        {groupInvoiceExtras(line.extras).map(
                          ({ label, text }) => (
                            <div className="flex flex-wrap gap-x-1" key={label}>
                              <dt className="text-marron-claro">{label}:</dt>
                              <dd>{text}</dd>
                            </div>
                          ),
                        )}
                      </dl>
                    )}
                  </td>
                  <td>{formatUsd(line.unitCents)}</td>
                  <td>{formatUsd(line.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="invoice-totals">
            {totals.map(({ label, cents }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{formatUsd(cents)}</dd>
              </div>
            ))}
            <div className="mt-1 rounded-md bg-amarillo px-2 py-1.5 font-serif text-[22px]">
              <dt>Total</dt>
              <dd>{formatUsd(invoice.totalCents)}</dd>
            </div>
            {cash !== null && (
              <>
                <div className="mt-1">
                  <dt>Recibido</dt>
                  <dd>{formatUsd(cash)}</dd>
                </div>
                <div>
                  <dt>Vuelto</dt>
                  <dd>{formatUsd(cash - invoice.totalCents)}</dd>
                </div>
              </>
            )}
          </dl>

          <TicketQr token={invoice.qrToken} />

          <footer className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-beige pt-3">
            <p className="font-serif text-sm">El placer de saborear</p>
            <p className="text-sm text-marron-claro">
              Documento de demostración, sin validez tributaria
            </p>
          </footer>
        </article>
      </div>
    </StaffPage>
  );
}
