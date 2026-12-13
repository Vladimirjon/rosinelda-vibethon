// Vibe Pack: la bola que cae a la copa. Todo es CSS (globals.css); con
// movimiento reducido la bola aparece quieta.
const FLAVOR_COLORS: readonly [RegExp, string][] = [
  [/mora/i, "var(--color-marron)"],
  [/naranjilla/i, "var(--color-amarillo)"],
  [/guan/i, "var(--color-blanco)"],
  [/tomate/i, "var(--color-marron-claro)"],
];

export type Scoop = { id: string; color: string };

export function scoopsFrom(
  flavors: readonly { id: number; name: string }[],
  counts: Readonly<Record<number, number>>,
): Scoop[] {
  return flavors.flatMap(({ id, name }) =>
    Array.from({ length: counts[id] ?? 0 }, (_, index) => ({
      id: `${id}-${index}`,
      color:
        FLAVOR_COLORS.find(([pattern]) => pattern.test(name))?.[1] ??
        "var(--color-beige)",
    })),
  );
}

export function ScoopDrop({
  scoops,
  cone = false,
  size = 112,
}: {
  scoops: readonly Scoop[];
  cone?: boolean;
  size?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="scoop-drop"
      data-cone={cone}
      style={{ "--cup": `${size}px` } as React.CSSProperties}
    >
      {scoops.slice(-3).map((scoop) => (
        <span
          className="scoop-ball"
          key={scoop.id}
          style={{ color: scoop.color }}
        />
      ))}
      <span className="scoop-holder" />
    </span>
  );
}
