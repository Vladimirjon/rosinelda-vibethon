import Link from "next/link";
import { connection } from "next/server";
import { BrandLogo } from "../components/brand/logo";
import { SkipLink } from "../components/skip-link";
import { readPublicSite } from "../server/db/area-reads";

export default async function Home() {
  await connection();
  const { shop, menu } = await readPublicSite();

  return (
    <>
      <SkipLink />
      <header className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4 py-3 md:px-10">
        <BrandLogo alt={shop.shopName} className="h-auto w-12 md:w-14" />
        <nav
          aria-label="Sitio público"
          className="flex flex-wrap items-center gap-x-0.5 text-[17px] md:gap-x-5"
        >
          <Link aria-current="page" className="site-link" href="/">
            Inicio
          </Link>
          <a className="site-link" href="#carta">
            Carta
          </a>
          <a className="site-link" href="#contacto">
            Contacto
          </a>
          <Link className="site-link text-marron-claro" href="/ingresar">
            Ingresar
          </Link>
        </nav>
      </header>
      <main id="contenido" tabIndex={-1}>
        <section className="bg-amarillo">
          <div className="mx-auto max-w-6xl px-4 py-14 md:px-10 md:py-24">
            <h1 className="max-w-[18ch] font-serif text-[clamp(3rem,7vw,5rem)] leading-[1.05] tracking-[-0.04em] wrap-anywhere">
              {shop.shopName}
            </h1>
            <p className="mt-4 text-xl">desde 1988</p>
            {shop.about && (
              <p className="mt-5 max-w-[62ch] text-[19px] leading-relaxed whitespace-pre-line wrap-anywhere">
                {shop.about}
              </p>
            )}
            <a className="primary-button mt-8" href="#carta">
              Ver la carta
            </a>
          </div>
        </section>
        <section
          aria-labelledby="carta"
          className="mx-auto max-w-6xl px-4 py-14 md:px-10 md:py-20"
        >
          <h2
            className="font-serif text-4xl leading-tight md:text-5xl"
            id="carta"
            tabIndex={-1}
          >
            Carta
          </h2>
          {menu.length > 0 ? (
            <ul className="mt-6 border-y border-beige">
              {menu.map(({ id, name, activeProducts }) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-beige py-4 last:border-b-0"
                  key={id}
                >
                  <span className="min-w-0 font-serif text-xl wrap-anywhere md:text-2xl">
                    {name}
                  </span>
                  <span className="text-[17px] text-marron-claro">
                    {activeProducts}{" "}
                    {activeProducts === 1
                      ? "producto activo"
                      : "productos activos"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-[17px]">
              Todavía no hay categorías en la carta.
            </p>
          )}
        </section>
      </main>
      <footer className="bg-marron text-blanco">
        <div className="mx-auto max-w-6xl px-4 py-10 md:px-10 md:py-14">
          <h2
            className="font-serif text-[30px] leading-tight"
            id="contacto"
            tabIndex={-1}
          >
            Contacto
          </h2>
          {shop.contactText && (
            <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed whitespace-pre-line wrap-anywhere">
              {shop.contactText}
            </p>
          )}
        </div>
      </footer>
    </>
  );
}
