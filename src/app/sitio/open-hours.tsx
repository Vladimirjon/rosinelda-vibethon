import { Clock3 } from "lucide-react";
import { parseHours } from "../../server/site/contact";

// La barra va de 6:00 a 22:00: cubre antes de abrir y después de cerrar.
const START = 6 * 60;
const SPAN = 16 * 60;

function guayaquilMinutes(now: Date) {
  return (now.getUTCHours() * 60 + now.getUTCMinutes() + 24 * 60 - 300) % 1440;
}

function clock(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

const position = (minutes: number) =>
  `${Math.min(100, Math.max(0, ((minutes - START) / SPAN) * 100))}%`;

export function OpenHours({
  compact,
  hours,
  now,
}: {
  compact?: boolean;
  hours: string;
  now: Date;
}) {
  const range = parseHours(hours);
  if (!range) return <p className="mt-3 text-base">{hours}</p>;
  const current = guayaquilMinutes(now);
  const open = current >= range.opens && current < range.closes;

  const status = open
    ? `Abierto hasta las ${clock(range.closes)}`
    : `Abrimos a las ${clock(range.opens)}`;
  if (compact) {
    return (
      <p className="mt-3 flex items-center gap-2 text-base font-semibold">
        <Clock3 aria-hidden="true" size={18} />
        {status}
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      <p className="font-serif text-3xl leading-tight md:text-4xl">{status}</p>
      <div
        aria-hidden="true"
        className="relative mt-1 h-4 rounded-full bg-blanco"
      >
        <span
          className="absolute inset-y-0 rounded-full bg-amarillo"
          style={{
            left: position(range.opens),
            right: `calc(100% - ${position(range.closes)})`,
          }}
        />
        <span
          className="absolute -inset-y-2 w-1 -translate-x-1/2 rounded-full bg-marron"
          style={{ left: position(current) }}
        />
      </div>
      <p className="text-[17px]">{hours}</p>
    </div>
  );
}
