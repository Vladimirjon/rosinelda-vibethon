import { parseHours } from "../../server/site/contact";

function clock(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

export function OpenHours({ hours, now }: { hours: string; now: Date }) {
  const range = parseHours(hours);
  if (!range) return <p>{hours}</p>;

  // Ibarra usa UTC-5 durante todo el año.
  const current =
    ((now.getUTCHours() + 24 - 5) % 24) * 60 + now.getUTCMinutes();
  const open = current >= range.opens && current < range.closes;
  return (
    <p>
      {hours}
      <br />
      {open
        ? `Abierto ahora, hasta las ${clock(range.closes)}`
        : `Cerrado ahora, abrimos ${current < range.opens ? "" : "mañana "}a las ${clock(range.opens)}`}
    </p>
  );
}
