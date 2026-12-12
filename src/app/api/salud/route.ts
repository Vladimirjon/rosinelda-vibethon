import { sql } from "drizzle-orm";
import { getDatabase } from "../../../server/db/client";

export async function GET() {
  try {
    const database = await getDatabase();
    await database.get(sql`select 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
