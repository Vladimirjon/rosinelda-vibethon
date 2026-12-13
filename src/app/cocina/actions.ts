"use server";

import { z } from "zod";
import { requireUser } from "../../server/auth";
import { getDatabase } from "../../server/db/client";
import {
  advanceKitchenOrder,
  type KitchenState,
} from "../../server/sales/kitchen";

const transition = z.object({
  id: z.uuid(),
  expected: z.enum(["PREPARING", "READY"]),
});

export async function advanceOrder(id: string, expected: KitchenState) {
  await requireUser();
  const input = transition.safeParse({ id, expected });
  if (!input.success) return false;
  return advanceKitchenOrder(
    await getDatabase(),
    input.data.id,
    input.data.expected,
  );
}
