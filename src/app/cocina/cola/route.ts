import { getCurrentUser } from "../../../server/auth";
import { getDatabase } from "../../../server/db/client";
import { listKitchenOrders } from "../../../server/sales/kitchen";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  if (!(await getCurrentUser())) {
    return new Response(null, { status: 401, headers });
  }
  const orders = await listKitchenOrders(await getDatabase());
  return Response.json({ orders, checkedAt: Date.now() }, { headers });
}
