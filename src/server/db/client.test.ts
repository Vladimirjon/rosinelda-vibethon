import { sql } from "drizzle-orm";
import { expect, test, vi } from "vitest";
import { getDatabase } from "./client";

test("consulta libSQL local", async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");

  try {
    const database = getDatabase();
    try {
      await expect(database.get(sql`select 1 as resultado`)).resolves.toEqual({
        resultado: 1,
      });
    } finally {
      database.$client.close();
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
