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
  const seen = new Set<string>();
  const keys = Object.keys(labels) as (keyof typeof labels)[];
  for (const line of text.split("\n").map((value) => value.trim())) {
    if (!line) continue;
    // Cada etiqueta cuenta una vez: lo que venga después es parte de la nota.
    const key = keys.find(
      (name) => !seen.has(name) && line.startsWith(`${labels[name]}:`),
    );
    if (key) {
      seen.add(key);
      contact[key] = line.slice(labels[key].length + 1).trim();
    } else notes.push(line);
  }
  contact.note = notes.join("\n");
  return contact;
}

export function formatContact({ phone, address, hours, note }: Contact) {
  const fields = { phone, address, hours };
  // Las tres etiquetas se escriben siempre, aunque estén vacías: así una nota
  // que empiece igual no se lee como campo.
  return [
    ...(Object.keys(labels) as (keyof typeof labels)[]).map((key) =>
      `${labels[key]}: ${fields[key].replace(/\s+/g, " ").trim()}`.trim(),
    ),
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
  if (openMinute > 59 || closeMinute > 59) return;
  const opens = open * 60 + openMinute;
  const closes = close * 60 + closeMinute;
  if (opens >= closes || closes > 24 * 60) return;
  return { opens, closes };
}
