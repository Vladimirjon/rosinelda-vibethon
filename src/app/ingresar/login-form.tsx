"use client";

import { useActionState, useState } from "react";
import { login } from "./actions";

const fieldClassName =
  "block min-h-12 w-full rounded-lg border border-marron-claro bg-blanco px-3 text-[17px]";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, "");
  const [username, setUsername] = useState("");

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
          onChange={(event) => setUsername(event.target.value)}
          required
          value={username}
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
      {error && !pending && (
        <p
          role="alert"
          className="staff-shake rounded-lg border border-beige bg-amarillo px-3 py-2"
        >
          {error}
        </p>
      )}
      <button
        className="accent-button staff-entry-button justify-self-start"
        aria-busy={pending}
        disabled={pending}
        type="submit"
      >
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
