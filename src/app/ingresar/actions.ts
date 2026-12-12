"use server";

import { redirect } from "next/navigation";
import { getCurrentUser, signIn, signOut } from "../../server/auth";
import { staffHome } from "./staff-home";

export async function login(_error: string, formData: FormData) {
  const username = formData.get("username");
  const password = formData.get("password");
  if (typeof username !== "string" || typeof password !== "string") {
    return "Ingresa tu usuario y contraseña.";
  }

  let result: Awaited<ReturnType<typeof signIn>>;
  let destination = "/ingresar";
  try {
    result = await signIn(username, password);
    if (result === "ok") {
      const user = await getCurrentUser().catch(() => null);
      if (user) destination = staffHome(user.role);
    }
  } catch {
    return "No se pudo iniciar sesión. Intenta de nuevo.";
  }

  if (result === "limited") {
    return "Demasiados intentos. Espera un minuto e intenta de nuevo.";
  }
  if (result === "invalid") return "Usuario o contraseña incorrectos.";

  redirect(destination);
}

export async function logout() {
  await signOut();
  redirect("/ingresar");
}
