"use server";

import { redirect } from "next/navigation";
import { signIn, signOut } from "../../server/auth";

export async function login(_error: string, formData: FormData) {
  const username = formData.get("username");
  const password = formData.get("password");
  if (typeof username !== "string" || typeof password !== "string") {
    return "Ingresa tu usuario y contraseña.";
  }

  let result: Awaited<ReturnType<typeof signIn>>;
  try {
    result = await signIn(username, password);
  } catch {
    return "No se pudo iniciar sesión. Intenta de nuevo.";
  }

  if (result === "limited") {
    return "Demasiados intentos. Espera un minuto e intenta de nuevo.";
  }
  if (result === "invalid") return "Usuario o contraseña incorrectos.";

  redirect("/ingresar");
}

export async function logout() {
  await signOut();
  redirect("/ingresar");
}
