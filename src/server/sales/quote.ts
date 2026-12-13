import { createHash } from "node:crypto";
import { and, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import type { createDatabase } from "../db/client";
import { products, settings } from "../db/schema";
import { calculateTotals } from "../money";

export type SalesDb = Awaited<ReturnType<typeof createDatabase>>;
export type SalesTx = Parameters<Parameters<SalesDb["transaction"]>[0]>[0];

const MAX_LINES = 50;
const MAX_OPTIONS_PER_LINE = 20;
const MAX_QTY = 999;

const itemSchema = z.object({
  productId: z.int().positive(),
  qty: z.int().min(1).max(MAX_QTY),
});

const cartLines = z
  .array(
    itemSchema.extend({
      options: z.array(itemSchema).max(MAX_OPTIONS_PER_LINE).optional(),
    }),
  )
  .max(MAX_LINES);

function normalizeCart(lines: z.input<typeof cartLines>) {
  return lines.map(({ productId, qty, options = [] }) => {
    const quantities = new Map<number, number>();
    for (const option of options) {
      const units = (quantities.get(option.productId) ?? 0) + option.qty;
      quantities.set(option.productId, itemSchema.shape.qty.parse(units));
    }
    return {
      productId,
      qty,
      options: [...quantities]
        .sort(([a], [b]) => a - b)
        .map(([productId, qty]) => ({ productId, qty })),
    };
  });
}

export const rewardCartSchema = cartLines.transform(normalizeCart);
export const cartSchema = cartLines
  .min(1, "El carrito está vacío.")
  .transform(normalizeCart);

export type CartLine = z.input<typeof cartSchema>[number];

/** Descuento sobre el pedido, en porcentaje entero. */
export const discountSchema = z.int().min(0).max(100).default(0);

export function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export class CartCatalogError extends Error {}

type Product = typeof products.$inferSelect;

function validateOptions(
  product: Product,
  options: readonly { product: Product; qty: number }[],
  config: typeof settings.$inferSelect,
) {
  if (product.kind === "SIMPLE" && !options.length) return;
  if (product.kind !== "BUILDER") {
    throw new CartCatalogError(
      "Las opciones se venden dentro de un helado armado.",
    );
  }

  let containers = 0;
  let scoops = 0;
  let toppings = 0;
  for (const { product: option, qty } of options) {
    switch (option.kind) {
      case "CONE":
      case "CUP":
        containers += qty;
        break;
      case "FLAVOR":
        scoops += qty;
        break;
      case "TOPPING":
        toppings += qty;
        break;
      default:
        throw new CartCatalogError(
          "El producto no es una opción del constructor.",
        );
    }
  }
  if (containers !== 1) {
    throw new CartCatalogError("Selecciona exactamente un cono o una copa.");
  }
  if (scoops < 1 || scoops > config.maxFlavorScoops) {
    throw new CartCatalogError(
      `Selecciona de 1 a ${config.maxFlavorScoops} bolas.`,
    );
  }
  if (toppings > config.maxToppings) {
    throw new CartCatalogError(
      `Selecciona hasta ${config.maxToppings} toppings.`,
    );
  }
}

export async function readQuote(
  db: Pick<SalesDb, "select">,
  lines: z.output<typeof cartSchema>,
  discountPercent = 0,
  redeemReward = false,
) {
  const ids = [
    ...new Set(
      lines.flatMap(({ productId, options }) => [
        productId,
        ...options.map((option) => option.productId),
      ]),
    ),
  ];
  const rows = await db
    .select({ config: settings, product: products })
    .from(settings)
    .leftJoin(
      products,
      and(
        redeemReward
          ? or(
              inArray(products.id, ids),
              eq(products.id, settings.rewardProductId),
            )
          : inArray(products.id, ids),
        eq(products.active, true),
      ),
    )
    .where(eq(settings.id, 1));
  const config = rows[0]?.config;
  if (!config) throw new Error("Falta la configuración de ventas.");

  const catalog = new Map<number, Product>();
  for (const { product } of rows) {
    if (product) catalog.set(product.id, product);
  }
  function getProduct(id: number) {
    const product = catalog.get(id);
    if (!product)
      throw new CartCatalogError(`El producto ${id} no está disponible.`);
    return product;
  }

  const paidLines = lines.map(({ productId, qty, options }) => {
    const product = getProduct(productId);
    const selected = options.map(({ productId, qty }) => ({
      product: getProduct(productId),
      qty,
    }));
    validateOptions(product, selected, config);
    const optionCost = selected.reduce(
      (sum, { product, qty }) => sum + product.priceCents * qty,
      0,
    );
    return {
      productId,
      qty,
      name: product.name,
      unitPriceCents: product.priceCents,
      amountCents: (product.priceCents + optionCost) * qty,
      // Se redondea por línea: la factura suma exactamente lo que se guarda.
      discountCents: Math.round(
        ((product.priceCents + optionCost) * qty * discountPercent) / 100,
      ),
      options: selected.map(({ product, qty }) => ({
        productId: product.id,
        qty,
        name: product.name,
        unitPriceCents: product.priceCents,
      })),
    };
  });
  const reward = redeemReward
    ? catalog.get(config.rewardProductId ?? 0)
    : undefined;
  if (redeemReward && reward?.kind !== "SIMPLE" && reward?.kind !== "FLAVOR") {
    throw new CartCatalogError("El helado de premio no está disponible.");
  }
  const quotedLines = reward
    ? [
        ...paidLines,
        {
          productId: reward.id,
          qty: 1,
          name: reward.name,
          unitPriceCents: reward.priceCents,
          amountCents: reward.priceCents,
          discountCents: reward.priceCents,
          options: [],
          isReward: true as const,
        },
      ]
    : paidLines;
  const vatBps = config.vatBps;
  const totals = calculateTotals(
    quotedLines.map(({ amountCents, discountCents }) => ({
      grossCents: amountCents,
      discountCents,
    })),
    vatBps,
  );
  const quote = {
    lines: quotedLines,
    ...totals,
    discountCents: quotedLines.reduce(
      (sum, line) => sum + line.discountCents,
      0,
    ),
    vatBps,
    quoteHash: hash({ lines: quotedLines, vatBps }),
  };
  return {
    quote,
    config,
    needsKitchen: [...catalog.values()].some((product) => product.needsKitchen),
  };
}

export async function quoteCart(
  db: SalesDb,
  lines: readonly CartLine[],
  discountPercent?: number,
  redeemReward = false,
) {
  const percent = discountSchema.parse(discountPercent);
  const cart = (redeemReward ? rewardCartSchema : cartSchema).parse(lines);
  return (await readQuote(db, cart, percent, redeemReward)).quote;
}
