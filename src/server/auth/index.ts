import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte, or } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDatabase } from "../db/client";
import { sessions, users } from "../db/schema";
import { verifyPassword } from "./password";

const cookieName = "rosinelda_session";
const sessionDuration = 8 * 60 * 60 * 1000;
const attemptWindow = 60_000;
const maxAttempts = 5;
const maxTrackedNames = 1024;
// shortcut: El límite vive en una instancia. Centralizarlo si se necesita un límite global.
const attempts = new Map<string, { count: number; until: number }>();

function sessionHash(token?: string) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return undefined;
  return createHash("sha256").update(token).digest("hex");
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  } as const;
}

export async function signIn(username: string, password: string) {
  const name = username.trim().toLowerCase();
  if (!name || name.length > 128 || !password || password.length > 1024) {
    return "invalid";
  }

  const now = Date.now();
  let attempt = attempts.get(name);
  if (!attempt || attempt.until <= now) {
    if (attempts.size >= maxTrackedNames && !attempt) {
      for (const [key, entry] of attempts) {
        if (entry.until <= now) attempts.delete(key);
      }
      if (attempts.size >= maxTrackedNames) {
        const oldest = attempts.keys().next();
        if (!oldest.done) attempts.delete(oldest.value);
      }
    }
    attempt = { count: 0, until: now + attemptWindow };
    attempts.set(name, attempt);
  }
  if (attempt.count >= maxAttempts) return "limited";
  attempt.count += 1;

  const db = await getDatabase();
  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(and(eq(users.username, name), eq(users.active, true)))
    .limit(1);
  const valid = await verifyPassword(password, user?.passwordHash);
  if (!user || !valid) return "invalid";

  const jar = await cookies();
  const previousHash = sessionHash(jar.get(cookieName)?.value);
  const token = randomBytes(32).toString("hex");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + sessionDuration);
  await db.batch([
    db
      .delete(sessions)
      .where(
        or(
          lte(sessions.expiresAt, issuedAt),
          previousHash ? eq(sessions.tokenHash, previousHash) : undefined,
        ),
      ),
    db.insert(sessions).values({
      tokenHash: createHash("sha256").update(token).digest("hex"),
      userId: user.id,
      expiresAt,
    }),
  ]);
  jar.set(cookieName, token, { ...cookieOptions(), expires: expiresAt });
  if (attempts.get(name) === attempt) attempts.delete(name);
  return "ok";
}

export async function signOut() {
  const jar = await cookies();
  const tokenHash = sessionHash(jar.get(cookieName)?.value);
  try {
    if (tokenHash) {
      const db = await getDatabase();
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    }
  } catch {
    // Si falla la base, el cierre local continúa.
  } finally {
    jar.set(cookieName, "", { ...cookieOptions(), maxAge: 0 });
  }
}

export async function getCurrentUser() {
  const tokenHash = sessionHash((await cookies()).get(cookieName)?.value);
  if (!tokenHash) return null;

  const db = await getDatabase();
  const [user] = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, new Date()),
        eq(users.active, true),
      ),
    )
    .limit(1);

  return user ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/ingresar");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}
