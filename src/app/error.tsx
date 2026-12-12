"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { BrandLogo } from "../components/brand/logo";
import { Button, buttonClassName } from "../components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  // reset solo vuelve a pintar: refresh pide otra vez los datos al servidor.
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-blanco px-5 py-12 text-marron">
      <div className="grid w-full max-w-md gap-5 border-t-8 border-amarillo pt-8">
        <BrandLogo alt="La Rosinelda" className="h-auto w-24" />
        <h1 className="font-serif text-4xl leading-[1.05] md:text-5xl">
          Algo salió mal
        </h1>
        <p className="text-[17px] leading-[1.55] text-marron-claro">
          No pudimos cargar esta pantalla. Intenta de nuevo.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button onClick={retry} variant="primary">
            Reintentar
          </Button>
          <Link className={buttonClassName("secondary")} href="/">
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
