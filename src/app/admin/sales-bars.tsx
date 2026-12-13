export function SalesBars({
  title,
  rows,
}: {
  title: string;
  rows: { id: number; label: string; value: number }[];
}) {
  const max = rows.reduce((largest, { value }) => Math.max(largest, value), 0);

  return (
    <section aria-label={title} className="grid content-start gap-2">
      <h2 className="font-serif text-2xl leading-tight">{title}</h2>
      {max ? (
        <ul className="border-t border-beige">
          {rows.map(({ id, label, value }) => (
            <li
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 border-b border-beige py-2 text-base tabular-nums"
              key={id}
            >
              <span className="wrap-anywhere">{label}</span>
              <span aria-hidden="true" className="h-2 bg-beige">
                <span
                  className="block h-full bg-marron"
                  style={{ width: `${(value / max) * 100}%` }}
                />
              </span>
              <span className="min-w-[3ch] text-right">{value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-beige py-4 text-marron-claro">
          Sin datos en este periodo.
        </p>
      )}
    </section>
  );
}
