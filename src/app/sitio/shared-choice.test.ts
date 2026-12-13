import { describe, expect, it } from "vitest";
import { decodeChoice, encodeChoice } from "./shared-choice";

const option = (id: number) => ({ id, name: `Opción ${id}`, priceCents: 100 });
const catalog = {
  containers: [option(6), option(7)],
  flavors: [option(1), option(3), option(5)],
  toppings: [option(10), option(11)],
  limits: { maxFlavorScoops: 3, maxToppings: 2 },
};

describe("helado compartido por QR", () => {
  it("vuelve a armar el mismo helado, con las bolas en orden", () => {
    const choice = {
      containerId: 7,
      scoops: [5, 1, 5].map((id, key) => ({ id, key })),
      toppings: [11],
    };
    expect(encodeChoice(choice)).toBe("7_5-1-5_11");
    expect(decodeChoice(encodeChoice(choice), catalog)).toEqual(choice);
  });

  it("acepta un helado sin toppings", () => {
    expect(decodeChoice("6_1_", catalog)?.toppings).toEqual([]);
  });

  it.each([
    ["envase desconocido", "99_1_"],
    ["sabor desconocido", "6_1-99_"],
    ["topping desconocido", "6_1_99"],
    ["más bolas que el máximo", "6_1-1-1-1_"],
    ["topping repetido", "6_1_10-10"],
    ["sin bolas", "6__"],
    ["campos de menos", "6"],
    ["campos de más", "6_1__1"],
    ["separadores vacíos", "6_-1_"],
    ["texto cualquiera", "<script>"],
    ["vacío", ""],
  ])("rechaza: %s", (_, value) => {
    expect(decodeChoice(value, catalog)).toBeNull();
  });
});
