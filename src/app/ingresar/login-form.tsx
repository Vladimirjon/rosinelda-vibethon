"use client";

import { useActionState } from "react";
import { login } from "./actions";

const fieldClassName =
  "block min-h-12 w-full rounded-xl border border-marron-claro bg-blanco px-3 text-[17px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marron";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, "");

  return (
    <form action={action} className="grid gap-4 text-[17px]">
      <label className="grid gap-1" htmlFor="username">
        Usuario
        <input
          autoCapitalize="none"
          autoComplete="username"
          className={fieldClassName}
          id="username"
          maxLength={128}
          name="username"
          required
        />
      </label>
      <label className="grid gap-1" htmlFor="password">
        Contraseña
        <input
          autoComplete="current-password"
          className={fieldClassName}
          id="password"
          maxLength={1024}
          name="password"
          required
          type="password"
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-amarillo px-3 py-2">
          {error}
        </p>
      )}
      <button
        className="min-h-12 rounded-xl bg-rojo px-4 font-semibold text-blanco focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marron"
        disabled={pending}
        type="submit"
      >
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
