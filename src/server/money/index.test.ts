import { expect, test } from "vitest";
import { calculateTotals, formatUsd, formatUsdInput, parseUsdToCents } from ".";

test("redondea el IVA una vez para dos líneas de cuatro centavos", () => {
  expect(calculateTotals([{ grossCents: 4 }, { grossCents: 4 }], 1500)).toEqual(
    {
      subtotalCents: 7,
      vatCents: 1,
      totalCents: 8,
    },
  );
});

test("extrae el IVA después del descuento y redondea la mitad hacia arriba", () => {
  expect(
    calculateTotals([{ grossCents: 5, discountCents: 2 }], 10_000),
  ).toEqual({
    subtotalCents: 1,
    vatCents: 2,
    totalCents: 3,
  });
});

test("rechaza centavos fraccionarios, descuentos excesivos y tasas inválidas", () => {
  expect(() => calculateTotals([{ grossCents: 0.5 }], 1500)).toThrow(
    RangeError,
  );
  expect(() =>
    calculateTotals([{ grossCents: 3, discountCents: 4 }], 1500),
  ).toThrow(RangeError);
  expect(() => calculateTotals([], 10_001)).toThrow(RangeError);
});

test("formatea dólares con punto y dos decimales sin perder centavos", () => {
  expect(formatUsd(0)).toBe("$0.00");
  expect(formatUsd(-105)).toBe("-$1.05");
  expect(formatUsd(Number.MAX_SAFE_INTEGER)).toBe("$90071992547409.91");
  expect(formatUsdInput(0)).toBe("0.00");
  expect(formatUsdInput(325)).toBe("3.25");
});

test("convierte precios en dólares con punto o coma a centavos exactos", () => {
  expect(parseUsdToCents("3.25")).toBe(325);
  expect(parseUsdToCents("3,25")).toBe(325);
  expect(parseUsdToCents(" 19.99 ")).toBe(1999);
  expect(parseUsdToCents("0.14")).toBe(14);
  expect(parseUsdToCents("3.5")).toBe(350);
  expect(parseUsdToCents("3,5")).toBe(350);
  expect(parseUsdToCents("0")).toBe(0);
  expect(parseUsdToCents(".50")).toBe(50);
  expect(parseUsdToCents(",5")).toBe(50);
  expect(parseUsdToCents("10")).toBe(1000);
});

test("rechaza precios vacíos, negativos, con más de dos decimales o texto", () => {
  expect(parseUsdToCents("")).toBeNull();
  expect(parseUsdToCents("   ")).toBeNull();
  expect(parseUsdToCents("-3.25")).toBeNull();
  expect(parseUsdToCents("3.255")).toBeNull();
  expect(parseUsdToCents("3.")).toBeNull();
  expect(parseUsdToCents(".")).toBeNull();
  expect(parseUsdToCents("1,200.50")).toBeNull();
  expect(parseUsdToCents("$3.25")).toBeNull();
  expect(parseUsdToCents("abc")).toBeNull();
});
