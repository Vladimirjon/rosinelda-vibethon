import { expect, test } from "vitest";
import { calculateTotals, formatUsd } from ".";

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
});
