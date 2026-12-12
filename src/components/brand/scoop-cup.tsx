// El Vibe Pack: una bola que cae a la copa. Todo es CSS; con movimiento
// reducido la bola aparece quieta (ver globals.css).
const colors = [
  "var(--color-amarillo)",
  "var(--color-marron-claro)",
  "var(--color-blanco)",
  "var(--color-marron)",
  "var(--color-celeste)",
];

export function scoopColor(index: number) {
  return colors[index % colors.length];
}

export type Scoop = { id: number; color: string };

export function ScoopCup({
  scoops,
  className,
}: {
  scoops: readonly Scoop[];
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={["scoop-cup", className].filter(Boolean).join(" ")}
    >
      {scoops.map((scoop) => (
        <span className="scoop" key={scoop.id} style={{ color: scoop.color }} />
      ))}
      <span className="scoop-bowl" />
    </span>
  );
}
