import { BrandLogo } from "../../components/brand/logo";
import { getCurrentUser } from "../../server/auth";
import { logout } from "./actions";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getCurrentUser();

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-8">
      <section className="grid w-full max-w-sm gap-5 rounded-3xl border border-beige p-6 sm:p-8">
        <div className="justify-self-center">
          <BrandLogo />
        </div>
        <h1 className="text-center font-serif text-4xl leading-[1.05]">
          {user ? "Sesión activa" : "Iniciar sesión"}
        </h1>
        {user ? (
          <form action={logout} className="grid gap-4 text-[17px]">
            <p className="break-all text-center text-marron-claro">
              {user.username}
            </p>
            <button
              className="min-h-12 rounded-xl bg-rojo px-4 font-semibold text-blanco focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marron"
              type="submit"
            >
              Cerrar sesión
            </button>
          </form>
        ) : (
          <LoginForm />
        )}
      </section>
    </main>
  );
}
