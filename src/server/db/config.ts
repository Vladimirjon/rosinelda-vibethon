import { z } from "zod";

const urlSchema = z.url();

export function getDatabaseCredentials() {
  const url =
    process.env.TURSO_DATABASE_URL ||
    (process.env.NODE_ENV === "production" ? undefined : "file:./local.db");

  return {
    url: urlSchema.parse(url),
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  };
}
