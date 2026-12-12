// El contacto vive en settings.contact_text como líneas "Etiqueta: valor".
// El panel las escribe y el sitio las lee. Las líneas sin etiqueta son notas.
const labels = {
  phone: "Teléfono",
  address: "Dirección",
  hours: "Horario",
} as const;

export type Contact = {
  phone: string;
  address: string;
  hours: string;
  note: string;
};

export function parseContact(text: string): Contact {
  const contact: Contact = { phone: "", address: "", hours: "", note: "" };
  const notes: string[] = [];
  const keys = Object.keys(labels) as (keyof typeof labels)[];
  for (const line of text.split("\n").map((value) => value.trim())) {
    if (!line) continue;
    const key = keys.find((name) => line.startsWith(`${labels[name]}:`));
    if (key) contact[key] = line.slice(labels[key].length + 1).trim();
    else notes.push(line);
  }
  contact.note = notes.join("\n");
  return contact;
}

export function formatContact({ phone, address, hours, note }: Contact) {
  const fields = { phone, address, hours };
  return [
    ...(Object.keys(labels) as (keyof typeof labels)[]).flatMap((key) => {
      const value = fields[key].replace(/\s+/g, " ").trim();
      return value ? [`${labels[key]}: ${value}`] : [];
    }),
    note.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}

/** "9:00 a 19:00" en minutos desde medianoche; undefined si no se entiende. */
export function parseHours(hours: string) {
  const match = /(\d{1,2}):(\d{2})\s+a\s+(\d{1,2}):(\d{2})/.exec(hours);
  if (!match) return;
  const [open, openMinute, close, closeMinute] = match.slice(1).map(Number);
  const opens = open * 60 + openMinute;
  const closes = close * 60 + closeMinute;
  if (opens >= closes || closes > 24 * 60) return;
  return { opens, closes };
}
