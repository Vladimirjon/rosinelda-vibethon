import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { getDatabaseCredentials } from "./config";
import * as schema from "./schema";

export async function createDatabase() {
  const client = createClient(getDatabaseCredentials());
  try {
    await client.execute("PRAGMA foreign_keys = ON");
    const { rows } = await client.execute("PRAGMA foreign_keys");
    if (rows[0]?.foreign_keys !== 1) {
      throw new Error("La conexión requiere claves foráneas activas.");
    }
    return drizzle(client, { schema });
  } catch (error) {
    client.close();
    throw error;
  }
}

let database: ReturnType<typeof createDatabase> | undefined;

export function getDatabase() {
  database ??= createDatabase().catch((error) => {
    database = undefined;
    throw error;
  });
  return database;
}
