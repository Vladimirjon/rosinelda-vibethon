"use server";

import { quoteSiteBuilder, readSiteBuilder } from "../../server/site/builder";
import type { CartOption } from "../caja/cart";

export async function quoteIceCream(options: CartOption[]) {
  const builder = await readSiteBuilder();
  return builder ? quoteSiteBuilder(builder.id, options) : null;
}
