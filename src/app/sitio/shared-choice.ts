import type { SiteProduct } from "../../server/site";

export type Option = Pick<SiteProduct, "id" | "name" | "priceCents"> & {
  kind?: string;
};
export type Choice = {
  containerId: number;
  scoops: { key: number; id: number }[];
  toppings: number[];
};
export type Catalog = {
  containers: Option[];
  flavors: Option[];
  toppings: Option[];
  limits: { maxFlavorScoops: number; maxToppings: number };
};

/** `copa_sabor-sabor_topping`: cabe en un QR y se valida contra el catálogo. */
export function encodeChoice({ containerId, scoops, toppings }: Choice) {
  return [
    containerId,
    scoops.map(({ id }) => id).join("-"),
    toppings.join("-"),
  ].join("_");
}

export function decodeChoice(
  value: string,
  { containers, flavors, toppings, limits }: Catalog,
): Choice | null {
  if (!/^\d+_\d+(-\d+)*_(\d+(-\d+)*)?$/.test(value)) return null;
  const [container, ...lists] = value.split("_");
  const [scoops = [], extras = []] = lists.map((list) =>
    list.split("-").filter(Boolean).map(Number),
  );
  const containerId = Number(container);
  const known = (items: Option[], ids: number[]) =>
    ids.every((id) => items.some((item) => item.id === id));
  if (
    !known(containers, [containerId]) ||
    !known(flavors, scoops) ||
    !known(toppings, extras) ||
    scoops.length === 0 ||
    scoops.length > limits.maxFlavorScoops ||
    extras.length > limits.maxToppings ||
    new Set(extras).size !== extras.length
  )
    return null;
  return {
    containerId,
    scoops: scoops.map((id, key) => ({ id, key })),
    toppings: extras,
  };
}
