import { createHash } from "node:crypto";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { login, logout } from "../../app/ingresar/actions";
import { getDatabase } from "../db/client";
import { sessions, users } from "../db/schema";
import { requireAdmin, requireUser, signIn } from ".";
import * as passwords from "./password";

const { jar } = vi.hoisted(() => ({
  jar: { get: vi.fn(), set: vi.fn() },
}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (path: string) => {
    throw new Error(`Redirección a ${path}`);
  },
}));

let db: Awaited<ReturnType<typeof getDatabase>>;
const password = "contraseña de prueba";

beforeAll(async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "file::memory:");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
  vi.stubEnv("NODE_ENV", "production");
  db = await getDatabase();
  await migrate(db, { migrationsFolder: "drizzle" });
  await db.insert(users).values([
    {
      username: "cajero",
      passwordHash: await passwords.hashPassword(password),
      role: "CASHIER",
      active: true,
    },
    {
      username: "admin",
      passwordHash: await passwords.hashPassword(password),
      role: "ADMIN",
      active: true,
    },
  ]);
});

beforeEach(async () => {
  vi.resetAllMocks();
  await db.delete(sessions);
});

afterAll(() => {
  db?.$client.close();
  vi.unstubAllEnvs();
});

test("el formulario rechaza una contraseña incorrecta y no crea sesión", async () => {
  const formData = new FormData();
  formData.set("username", "cajero");
  formData.set("password", "incorrecta");

  await expect(login("", formData)).resolves.toBe(
    "Usuario o contraseña incorrectos.",
  );
  expect(jar.set).not.toHaveBeenCalled();
  await expect(db.select().from(sessions)).resolves.toEqual([]);
});

test("un cajero pasa requireUser y no pasa requireAdmin", async () => {
  await expect(signIn(" CAJERO ", password)).resolves.toBe("ok");
  const [name, token, options] = jar.set.mock.calls[0];
  expect(name).toBe("rosinelda_session");
  expect(options).toMatchObject({
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    expires: expect.any(Date),
  });
  const [session] = await db.select().from(sessions);
  expect(session.tokenHash).toBe(
    createHash("sha256").update(token).digest("hex"),
  );
  expect(session.expiresAt).toEqual(options.expires);

  jar.get.mockReturnValue({ value: token });
  await expect(requireUser()).resolves.toMatchObject({ role: "CASHIER" });
  await expect(requireAdmin()).rejects.toThrow("404");
});

test("una sesión vencida no vale", async () => {
  await expect(signIn("admin", password)).resolves.toBe("ok");
  const [, token] = jar.set.mock.calls[0];
  jar.get.mockReturnValue({ value: token });
  await expect(requireAdmin()).resolves.toMatchObject({ role: "ADMIN" });

  await db.update(sessions).set({ expiresAt: new Date(0) });
  await expect(requireUser()).rejects.toThrow("Redirección a /ingresar");
});

test("cerrar sesión borra la fila y el token previo deja de valer", async () => {
  await expect(signIn("cajero", password)).resolves.toBe("ok");
  const [name, token] = jar.set.mock.calls[0];
  jar.get.mockReturnValue({ value: token });

  await expect(logout()).rejects.toThrow("Redirección a /ingresar");
  expect(jar.set).toHaveBeenLastCalledWith(
    name,
    "",
    expect.objectContaining({ path: "/", maxAge: 0 }),
  );
  await expect(db.select().from(sessions)).resolves.toEqual([]);
  await expect(requireUser()).rejects.toThrow("Redirección a /ingresar");
});

test("limita intentos consecutivos con el mismo usuario normalizado", async () => {
  for (let count = 0; count < 5; count += 1) {
    await expect(signIn("desconocido", password)).resolves.toBe("invalid");
  }
  await expect(signIn(" DESCONOCIDO ", password)).resolves.toBe("limited");
  expect(jar.set).not.toHaveBeenCalled();
}, 30_000);

test("permite ingresar con una cuenta válida cuando se llena el mapa de intentos", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
  const verifyPassword = passwords.verifyPassword;
  const verify = vi
    .spyOn(passwords, "verifyPassword")
    .mockImplementation((value, hash) =>
      hash ? verifyPassword(value, hash) : Promise.resolve(false),
    );

  try {
    for (let index = 0; index < 1024; index += 1) {
      await expect(
        signIn(`usuario-inexistente-${index}`, password),
      ).resolves.toBe("invalid");
    }
    await expect(signIn("cajero", password)).resolves.toBe("ok");
  } finally {
    verify.mockRestore();
    now.mockRestore();
  }
});

test("cerrar sesión limpia la cookie y redirige si falla el borrado", async () => {
  await expect(signIn("cajero", password)).resolves.toBe("ok");
  const [name, token] = jar.set.mock.calls[0];
  jar.get.mockReturnValue({ value: token });
  const execute = vi
    .spyOn(db.$client, "execute")
    .mockRejectedValueOnce(new Error("Falló el borrado"));

  try {
    await expect(logout()).rejects.toThrow("Redirección a /ingresar");
    expect(execute).toHaveBeenCalledOnce();
    expect(jar.set).toHaveBeenLastCalledWith(
      name,
      "",
      expect.objectContaining({ path: "/", maxAge: 0 }),
    );
  } finally {
    execute.mockRestore();
  }
});
