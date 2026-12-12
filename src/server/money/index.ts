export function calculateTotals(
  lines: readonly { grossCents: number; discountCents?: number }[],
  vatBps: number,
) {
  if (!Number.isInteger(vatBps) || vatBps < 0 || vatBps > 10_000) {
    throw new RangeError("Tasa de IVA inválida.");
  }

  let totalCents = 0;
  for (const { grossCents, discountCents = 0 } of lines) {
    if (
      !Number.isSafeInteger(grossCents) ||
      !Number.isSafeInteger(discountCents) ||
      discountCents < 0 ||
      grossCents < discountCents
    ) {
      throw new RangeError("Monto de línea inválido.");
    }
    totalCents += grossCents - discountCents;
  }
  if (!Number.isSafeInteger(totalCents)) {
    throw new RangeError("Total fuera de rango.");
  }

  const rate = BigInt(vatBps);
  const divisor = BigInt(10_000) + rate;
  const vatCents = Number(
    (BigInt(totalCents) * rate + divisor / BigInt(2)) / divisor,
  );

  return { subtotalCents: totalCents - vatCents, vatCents, totalCents };
}

export function formatUsd(cents: number) {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError("Monto en centavos inválido.");
  }

  const amount = BigInt(Math.abs(cents));
  const dollars = amount / BigInt(100);
  const remainder = String(amount % BigInt(100)).padStart(2, "0");
  return `${cents < 0 ? "-" : ""}$${dollars}.${remainder}`;
}
