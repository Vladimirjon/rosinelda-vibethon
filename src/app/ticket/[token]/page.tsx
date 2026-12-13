import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandLogo } from "../../../components/brand/logo";
import { readTicket } from "../../../server/invoices";
import {
  formatFolio,
  formatIssuedAt,
  groupInvoiceExtras,
} from "../../../server/invoices/format";
import { formatUsd } from "../../../server/money";

export const metadata: Metadata = {
  title: "Ticket | La Rosinelda",
  robots: { index: false, follow: false },
};

export default async function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ticket = await readTicket(token);
  if (!ticket) notFound();

  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8 sm:px-8">
      <header className="grid gap-2">
        <BrandLogo className="h-auto w-16" />
        <h1 className="font-serif text-3xl">
          Ticket #{formatFolio(ticket.number)}
        </h1>
        <time dateTime={ticket.issuedAt.toISOString()}>
          {formatIssuedAt(ticket.issuedAt)}
        </time>
        <p className="font-semibold">{ticket.voidAt ? "Anulada" : "Vigente"}</p>
      </header>
      <ul aria-label="Productos" className="border-t border-beige">
        {ticket.lines.map(({ id, name, qty, extras }) => (
          <li className="border-b border-beige py-3 wrap-anywhere" key={id}>
            <p className="font-semibold">
              {qty} × {name}
            </p>
            {extras.length > 0 && (
              <dl className="mt-1 grid gap-0.5 text-sm leading-snug">
                {groupInvoiceExtras(extras).map(({ label, text }) => (
                  <div className="flex flex-wrap gap-x-1" key={label}>
                    <dt className="text-marron-claro">{label}:</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap justify-between gap-2 font-serif text-xl tabular-nums">
        <span>Total</span>
        <span>{formatUsd(ticket.totalCents)}</span>
      </p>
    </main>
  );
}
