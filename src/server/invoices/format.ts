export const shopTimeZone = "America/Guayaquil";

const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: shopTimeZone,
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatIssuedAt(date: Date) {
  return dateTime.format(date);
}

export function formatFolio(folio: number) {
  return String(folio).padStart(6, "0");
}

export function groupInvoiceExtras(
  extras: readonly { name: string; qty: number; kind?: string }[],
) {
  const format = ({ name, qty }: { name: string; qty: number }) =>
    qty > 1 ? `${qty} de ${name}` : name;
  const groups = [
    {
      label: "Recipiente",
      items: extras.filter(({ kind }) => kind === "CONE" || kind === "CUP"),
    },
    {
      label: "Sabores",
      items: extras.filter(({ kind }) => kind === "FLAVOR"),
    },
    {
      label: "Toppings",
      items: extras.filter(({ kind }) => kind === "TOPPING"),
    },
    {
      label: "Opciones",
      items: extras.filter(
        ({ kind }) =>
          kind !== "CONE" &&
          kind !== "CUP" &&
          kind !== "FLAVOR" &&
          kind !== "TOPPING",
      ),
    },
  ];
  return groups
    .filter(({ items }) => items.length > 0)
    .map(({ label, items }) => ({
      label,
      text: items.map(format).join(", "),
    }));
}

const shopHourFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: shopTimeZone,
  hour: "2-digit",
  hourCycle: "h23",
});

export function shopHour(date: Date) {
  return Number(shopHourFormatter.format(date));
}

const shopCalendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: shopTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function shopDate(date: Date) {
  return shopCalendar.format(date);
}

export function shopDayStart(date: Date) {
  return new Date(`${shopDate(date)}T00:00:00-05:00`);
}

export function shopMidnight(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const date = new Date(`${day}T00:00:00-05:00`);
  if (Number.isFinite(date.getTime()) && shopDate(date) === day) return date;
}

export function shiftShopDay(date: Date, days: number) {
  const shifted = new Date(date);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted;
}
