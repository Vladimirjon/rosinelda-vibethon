import qrcode from "qrcode-generator";
import { siteUrl } from "../../../server/site/url";

export function TicketQr({ token }: { token: string }) {
  const href = `/ticket/${encodeURIComponent(token)}`;
  const qr = qrcode(0, "M");
  qr.addData(new URL(href, siteUrl).href);
  qr.make();

  const size = qr.getModuleCount();
  const modules: string[] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (qr.isDark(row, column)) modules.push(`M${column} ${row}h1v1h-1z`);
    }
  }

  return (
    <a
      className="flex w-fit flex-wrap items-center gap-2 text-sm font-semibold underline underline-offset-4 print:break-inside-avoid print:no-underline"
      href={href}
    >
      <svg
        aria-hidden="true"
        className="size-28 shrink-0"
        shapeRendering="crispEdges"
        viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      >
        <rect fill="#FFFFFF" height={size + 8} width={size + 8} x={-4} y={-4} />
        <path d={modules.join("")} fill="#61340E" />
      </svg>
      Consultar ticket
    </a>
  );
}
