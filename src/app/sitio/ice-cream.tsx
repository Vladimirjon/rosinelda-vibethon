import Image from "next/image";

// Fotos recortadas del material del local (bola, barquillo y copa). Cada sabor
// tiene su color real; un sabor nuevo del catálogo usa la bola de vainilla.
const flavorArt: readonly [RegExp, string][] = [
  [/mora/i, "mora"],
  [/naranjilla/i, "naranjilla"],
  [/guan[aá]bana/i, "guanabana"],
  [/tomate/i, "tomate"],
];

function artOf(name: string) {
  return flavorArt.find(([pattern]) => pattern.test(name))?.[1] ?? "vainilla";
}

export function scoopPhoto(name: string) {
  return `/sitio/helado-${artOf(name)}.webp`;
}

function toppingPhoto(name: string) {
  if (/chocolate/i.test(name)) return "/sitio/sobre-chocolate.webp";
  if (/granola/i.test(name)) return "/sitio/sobre-granola.webp";
  return null;
}

function Scoop({
  name,
  toppings,
  sizes,
}: {
  name: string;
  toppings: readonly string[];
  sizes: string;
}) {
  return (
    <>
      <Image
        alt=""
        height={527}
        sizes={sizes}
        src={scoopPhoto(name)}
        width={520}
      />
      {toppings.map((topping) => {
        const src = toppingPhoto(topping);
        return (
          src && (
            <Image
              alt=""
              className="scoop-topping"
              height={527}
              key={topping}
              sizes={sizes}
              src={src}
              width={520}
            />
          )
        );
      })}
    </>
  );
}

/** Una bola suelta, con su topping si lo lleva. */
export function ScoopPhoto({
  name,
  topping,
}: {
  name: string;
  topping?: string;
}) {
  return (
    <span aria-hidden="true" className="scoop">
      <Scoop name={name} sizes="200px" toppings={topping ? [topping] : []} />
    </span>
  );
}

// Izquierda y arriba de cada bola, en porcentaje de la escena.
const places = {
  cone: [
    [32.2, 33.2],
    [32.2, 17.9],
    [32.2, 2.6],
  ],
  cup: [
    [16.2, 37.7],
    [43.6, 37.7],
    [30.1, 21.5],
  ],
  single: [[27.8, 34]],
} as const;

/** Un helado armado con fotos. Es decorativo: el texto lo describe aparte. */
export function IceCream({
  cone = true,
  scoops,
  toppings = [],
}: {
  cone?: boolean;
  scoops: readonly { key: string | number; name: string }[];
  toppings?: readonly string[];
}) {
  const single = !cone && scoops.length < 2;
  const layout = cone ? places.cone : single ? places.single : places.cup;
  const shown = scoops.slice(0, layout.length);
  return (
    <div
      aria-hidden="true"
      className="ice-cream"
      data-base={cone ? "cone" : single ? "single" : "cup"}
      data-scoops={shown.length}
    >
      {!cone && (
        <Image
          alt=""
          className="ice-cream-cup"
          height={605}
          sizes="600px"
          src="/sitio/vidrio-atras.webp"
          width={900}
        />
      )}
      {shown.map(({ key, name }, index) => (
        <div
          className="ice-cream-scoop"
          key={key}
          style={{ left: `${layout[index][0]}%`, top: `${layout[index][1]}%` }}
        >
          <div className="scoop">
            <Scoop
              name={name}
              sizes="260px"
              toppings={index === shown.length - 1 ? toppings : []}
            />
          </div>
        </div>
      ))}
      {cone ? (
        <Image
          alt=""
          className="ice-cream-cone"
          height={739}
          sizes="220px"
          src="/sitio/cono.webp"
          width={420}
        />
      ) : (
        // La copa se llena con los dos primeros sabores, de lado a lado.
        [shown[0], shown[1]].map((scoop, side) => {
          if (side === 1 && !scoop) return null;
          return (
            <Image
              alt=""
              className="ice-cream-cup"
              data-side={side === 1 ? "right" : undefined}
              height={605}
              // biome-ignore lint/suspicious/noArrayIndexKey: dos lados fijos
              key={side}
              sizes="600px"
              src={`/sitio/vidrio-${scoop ? artOf(scoop.name) : "vacia"}.webp`}
              width={900}
            />
          );
        })
      )}
    </div>
  );
}
