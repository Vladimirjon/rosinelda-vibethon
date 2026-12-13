import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLogo } from "../../components/brand/logo";
import { SkipLink } from "../../components/skip-link";
import { getCurrentUser } from "../../server/auth";
import { LoginForm } from "./login-form";
import { staffHome } from "./staff-home";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(staffHome(user.role));

  return (
    <>
      <SkipLink />
      <main
        className="staff-sign-in grid min-h-dvh place-items-center bg-blanco px-5 py-12 text-marron"
        id="contenido"
        tabIndex={-1}
      >
        <section className="grid w-full max-w-md gap-5 border-t border-beige pt-6">
          <BrandLogo alt="La Rosinelda" className="h-auto w-24" />
          <h1 className="font-serif text-4xl leading-tight">Iniciar sesión</h1>
          <LoginForm />
          <Link
            className="site-link justify-self-start px-0 underline-offset-4 hover:underline"
            href="/"
          >
            Volver al inicio
          </Link>
        </section>
      </main>
    </>
  );
}
