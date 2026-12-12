const colors = new Map([
  ["copas", "amarillo"],
  ["favoritos", "amarillo"],
  ["bebidas", "celeste"],
  ["helados", "celeste"],
]);

export function categoryColor(name: string) {
  return colors.get(name.trim().toLocaleLowerCase("es-EC")) ?? "beige";
}
