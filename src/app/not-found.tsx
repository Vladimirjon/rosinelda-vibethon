import Link from "next/link";
import { BrandLogo } from "../components/brand/logo";
import { buttonClassName } from "../components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-blanco px-5 py-12 text-marron">
      <div className="grid w-full max-w-md gap-5 border-t-8 border-amarillo pt-8">
        <BrandLogo alt="La Rosinelda" className="h-auto w-24" />
        <h1 className="font-serif text-4xl leading-[1.05] md:text-5xl">
          No encontramos esta página
        </h1>
        <p className="text-[17px] leading-[1.55] text-marron-claro">
          Revisa la dirección o vuelve a un lugar conocido.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link className={buttonClassName("primary")} href="/">
            Ir al inicio
          </Link>
          <Link className={buttonClassName("secondary")} href="/caja">
            Ir a la caja
          </Link>
        </div>
      </div>
    </main>
  );
}
