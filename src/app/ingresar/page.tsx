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
        className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-2 md:grid-rows-1"
        id="contenido"
        tabIndex={-1}
      >
        <div className="grid place-items-center bg-amarillo px-5 py-8 md:p-12">
          <BrandLogo
            alt="La Rosinelda"
            className="h-auto w-32 md:w-full md:max-w-72"
          />
        </div>
        <div className="grid items-start justify-items-center px-5 py-10 md:items-center md:px-10">
          <section className="grid w-full max-w-sm gap-7">
            <h1 className="font-serif text-4xl leading-[1.05] md:text-[40px]">
              Iniciar sesión
            </h1>
            <LoginForm />
          </section>
        </div>
      </main>
    </>
  );
}
