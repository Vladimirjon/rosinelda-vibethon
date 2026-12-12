import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLogo } from "../../../components/brand/logo";
import { StaffPage } from "../../../components/staff/staff-page";
import { buttonClassName } from "../../../components/ui/button";
import { requireUser } from "../../../server/auth";
import { paymentLabels, readInvoice } from "../../../server/invoices";
import { formatFolio, formatIssuedAt } from "../../../server/invoices/format";
import { formatUsd } from "../../../server/money";
import { PrintButton } from "./print-button";
import { VoidForm } from "./void-form";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ folio: string }>;
}) {
  const user = await requireUser();
  const { folio } = await params;
  if (!/^[1-9]\d{0,8}$/.test(folio)) notFound();
  const data = await readInvoice(Number(folio));
  if (!data) notFound();
  const { invoice, lines } = data;
  const vat = `${invoice.vatBps / 100} %`;
  const totals = [
    ...(invoice.discountCents
      ? [{ label: "Descuento aplicado", cents: -invoice.discountCents }]
      : []),
    { label: "Subtotal sin IVA", cents: invoice.subtotalCents },
    { label: `IVA ${vat}`, cents: invoice.vatCents },
  ];

  return (
    <StaffPage path="/facturas" user={user}>
      <div className="grid max-w-3xl gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12 print:max-w-none print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link className={buttonClassName("ghost")} href="/facturas">
            <ArrowLeft aria-hidden="true" size={20} />
            Facturas
          </Link>
          <PrintButton />
        </div>

        <article className="grid gap-5 border-t-8 border-amarillo pt-5">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <BrandLogo alt="" className="size-14 object-contain" />
              <p className="min-w-0 wrap-anywhere">
                <span className="block font-serif text-2xl leading-tight">
                  {invoice.issuerName}
                </span>
                <span className="block text-[15px]">
                  RUC {invoice.issuerDemoRuc}
                </span>
              </p>
            </div>
            <div className="text-right tabular-nums max-sm:text-left">
              <h2 className="font-serif text-3xl leading-tight">
                Factura {formatFolio(invoice.number)}
              </h2>
              <p className="text-[15px]">{formatIssuedAt(invoice.issuedAt)}</p>
            </div>
          </header>

          {invoice.voidAt && (
            <p className="border-y-2 border-marron py-3 text-[17px] wrap-anywhere">
              <strong>Anulada</strong> el {formatIssuedAt(invoice.voidAt)} por{" "}
              {data.voidedBy}. Motivo: {invoice.voidReason}
            </p>
          )}

          <p className="text-[17px] wrap-anywhere">
            Cliente: <strong>{invoice.buyerName}</strong>
            {invoice.buyerDemoDocument && `, ${invoice.buyerDemoDocument}`}
          </p>

          <table className="w-full border-collapse text-[17px] tabular-nums">
            <thead>
              <tr className="border-b-2 border-marron text-left text-[15px]">
                <th className="py-2 pr-3 font-semibold">Cantidad</th>
                <th className="py-2 pr-3 font-semibold">Producto</th>
                <th className="py-2 pr-3 text-right font-semibold max-sm:hidden">
                  Precio
                </th>
                <th className="py-2 text-right font-semibold">Importe</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr className="border-b border-beige align-top" key={line.id}>
                  <td className="py-3 pr-3">{line.qty}</td>
                  <td className="py-3 pr-3 wrap-anywhere">
                    {line.name}
                    {line.extras.length > 0 && (
                      <span className="block text-[15px] text-marron-claro">
                        {line.extras
                          .map(({ name, qty }) =>
                            qty > 1 ? `${qty} de ${name}` : name,
                          )
                          .join(", ")}
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-3 text-right max-sm:hidden">
                    {formatUsd(line.unitCents)}
                  </td>
                  <td className="py-3 text-right">
                    {formatUsd(line.amountCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto grid w-full max-w-xs gap-1 text-[17px] tabular-nums">
            {totals.map(({ label, cents }) => (
              <div className="flex justify-between gap-4" key={label}>
                <dt>{label}</dt>
                <dd>{formatUsd(cents)}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 border-t-2 border-marron pt-2 font-serif text-3xl">
              <dt>Total</dt>
              <dd>{formatUsd(invoice.totalCents)}</dd>
            </div>
          </dl>

          <p className="text-[16px] wrap-anywhere">
            Pago: {paymentLabels[data.method]}
            {data.cashReceivedCents !== null &&
              `, recibido ${formatUsd(data.cashReceivedCents)}, vuelto ${formatUsd(data.cashReceivedCents - invoice.totalCents)}`}
            {data.transferReference && `, referencia ${data.transferReference}`}
          </p>
          <p className="text-[14px] text-marron-claro">
            Documento de demostración, sin validez tributaria.
          </p>
        </article>

        {user.role === "ADMIN" && !invoice.voidAt && (
          <div className="print:hidden">
            <VoidForm folio={invoice.number} />
          </div>
        )}
      </div>
    </StaffPage>
  );
}
