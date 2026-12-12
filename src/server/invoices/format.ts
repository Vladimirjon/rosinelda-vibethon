const dateTime = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatIssuedAt(date: Date) {
  return dateTime.format(date);
}

export function formatFolio(folio: number) {
  return String(folio).padStart(6, "0");
}
