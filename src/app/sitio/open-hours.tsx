import { Clock3 } from "lucide-react";
import { parseHours } from "../../server/site/contact";

function clock(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

export function OpenHours({ hours, now }: { hours: string; now: Date }) {
  const range = parseHours(hours);
  if (!range) return <p>{hours}</p>;

  // Ibarra usa UTC-5 durante todo el año.
  const hour = (now.getUTCHours() + 24 - 5) % 24;
  const current = hour * 60 + now.getUTCMinutes();
  const opening = clock(range.opens);
  const status =
    current < range.opens
      ? `Cerrado ahora, abrimos a las ${opening}`
      : current < range.closes
        ? `Abierto ahora, hoy hasta las ${clock(range.closes)}`
        : `Cerrado ahora, abrimos mañana a las ${opening}`;

  return (
    <div className="site-hours">
      <Clock3 aria-hidden="true" size={24} />
      <div>
        <p className="site-hours-status">{status}</p>
        <p>{hours}</p>
      </div>
    </div>
  );
}
