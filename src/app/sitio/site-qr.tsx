import qrcode from "qrcode-generator";

/** Código QR generado en la aplicación, sin servicios externos. */
export function SiteQr({ href, label }: { href: string; label: string }) {
  const qr = qrcode(0, "M");
  qr.addData(href);
  qr.make();
  const size = qr.getModuleCount();
  const dots: string[] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (qr.isDark(row, column)) dots.push(`M${column} ${row}h1v1h-1z`);
    }
  }
  return (
    <svg
      aria-label={label}
      className="site-qr"
      role="img"
      shapeRendering="crispEdges"
      viewBox={`-3 -3 ${size + 6} ${size + 6}`}
    >
      <rect fill="#ffffff" height={size + 6} width={size + 6} x={-3} y={-3} />
      <path d={dots.join("")} fill="#61340e" />
    </svg>
  );
}
