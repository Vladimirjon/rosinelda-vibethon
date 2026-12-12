import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { BrandLogo } from "../components/brand/logo";
import { SkipLink } from "../components/skip-link";
import { formatUsd } from "../server/money";
import { readSite, type SiteProduct } from "../server/site";
import { parseContact, parseHours } from "../server/site/contact";
import { siteUrl } from "../server/site/url";
import { OpenHours } from "./sitio/open-hours";

// La dirección termina con la ciudad: "Yacucalle, Ibarra".
function cityOf(address: string) {
  return address.split(",").at(-1)?.trim() ?? "";
}

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const { shop, featured } = await readSite();
  const city = cityOf(parseContact(shop.contactText).address);
  const title = `${shop.name}: heladería${city ? ` en ${city}` : ""} desde 1988`;
  const image = featured[0]?.imageUrl;
  return {
    title,
    description: shop.about,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "es_EC",
      url: "/",
      siteName: shop.name,
      title,
      description: shop.about,
      images: image ? [{ url: image, alt: featured[0].name }] : undefined,
    },
  };
}

function structuredData(site: Awaited<ReturnType<typeof readSite>>) {
  const { shop, featured } = site;
  const { phone, address, hours } = parseContact(shop.contactText);
  const range = parseHours(hours);
  const time = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "IceCreamShop",
    name: shop.name,
    description: shop.about,
    url: siteUrl,
    image: featured.map(({ imageUrl }) => imageUrl),
    telephone: phone || undefined,
    address: address
      ? {
          "@type": "PostalAddress",
          streetAddress: address,
          addressLocality: cityOf(address),
          addressCountry: "EC",
        }
      : undefined,
    openingHours: range
      ? `Mo-Su ${time(range.opens)}-${time(range.closes)}`
      : undefined,
    priceRange: "$",
  }).replace(/</g, "\\u003c");
}

const photoShapes = [
  "aspect-[4/5] rounded-t-full rounded-b-[48px]",
  "aspect-square rounded-full",
  "aspect-[5/4] rounded-[48px]",
];

function Featured({ items }: { items: SiteProduct[] }) {
  return (
    <ul className="mx-auto grid max-w-4xl items-start gap-x-10 gap-y-10 px-6 py-14 sm:grid-cols-[1.35fr_1fr] md:py-20">
      {items.map((item, index) => (
        <li
          className={`min-w-0 ${index === 0 ? "sm:row-span-2" : ""} ${index === 2 ? "sm:pl-6" : ""}`}
          key={item.id}
        >
          <div className={`relative overflow-hidden ${photoShapes[index]}`}>
            <Image
              alt={item.name}
              className="object-cover"
              fill
              sizes="(min-width: 640px) 480px, 100vw"
              src={item.imageUrl ?? ""}
            />
          </div>
          <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 font-serif text-2xl leading-snug">
            <span className="min-w-0 wrap-anywhere">{item.name}</span>
            <span className="tabular-nums">{formatUsd(item.priceCents)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function PriceRow({ item }: { item: SiteProduct }) {
  return (
    <li className="flex min-h-16 items-center gap-4 border-b border-beige py-2">
      {item.imageUrl ? (
        <Image
          alt={item.name}
          className="size-16 shrink-0 rounded-full object-cover"
          height={128}
          src={item.imageUrl}
          width={128}
        />
      ) : (
        <span aria-hidden="true" className="w-16 shrink-0" />
      )}
      <span className="min-w-0 flex-1 text-[19px] wrap-anywhere">
        {item.name}
      </span>
      <span className="text-[19px] font-semibold tabular-nums">
        {formatUsd(item.priceCents)}
      </span>
    </li>
  );
}

export default async function Home() {
  await connection();
  const site = await readSite();
  const { shop, promos, featured, menu, flavors, extras } = site;
  const contact = parseContact(shop.contactText);
  const hero = featured[0]?.imageUrl;
  const sections = [
    { href: "#carta", label: "Carta" },
    ...(promos.length ? [{ href: "#promociones", label: "Promos" }] : []),
    { href: "#contacto", label: "Contacto" },
  ];

  return (
    <>
      <SkipLink />
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON escapado, sin etiquetas
        dangerouslySetInnerHTML={{ __html: structuredData(site) }}
        type="application/ld+json"
      />
      <header className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4 py-3 md:px-10">
        <BrandLogo alt={shop.name} className="h-auto w-12 md:w-14" />
        <nav
          aria-label="Sitio público"
          className="flex flex-wrap items-center gap-x-0.5 text-[17px] md:gap-x-5"
        >
          {sections.map(({ href, label }) => (
            <a className="site-link" href={href} key={href}>
              {label}
            </a>
          ))}
          <Link className="site-link text-marron-claro" href="/ingresar">
            Ingresar
          </Link>
        </nav>
      </header>
      <main id="contenido" tabIndex={-1}>
        <section className="overflow-hidden rounded-br-[96px] bg-amarillo md:rounded-br-[160px]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[1.1fr_1fr] md:px-10 md:py-20">
            <div className="min-w-0">
              <p className="text-xl">Heladería, frutería y cafetería</p>
              <h1 className="mt-5 font-serif text-[clamp(3rem,8vw,5.5rem)] leading-[1.02] tracking-[-0.03em] break-words">
                {shop.name}
              </h1>
              <p className="mt-4 text-xl">
                {cityOf(contact.address)
                  ? `${cityOf(contact.address)}, desde 1988`
                  : "Desde 1988"}
              </p>
              <a className="primary-button mt-8" href="#carta">
                Ver la carta
              </a>
            </div>
            {hero && (
              <div className="relative mx-auto aspect-square w-full max-w-md">
                <span className="absolute -right-[12%] -bottom-[8%] size-3/4 rounded-full bg-celeste" />
                <Image
                  alt={featured[0].name}
                  className="rounded-full border-8 border-blanco object-cover"
                  fill
                  preload
                  sizes="(min-width: 768px) 450px, 100vw"
                  src={hero}
                />
              </div>
            )}
          </div>
        </section>

        {featured.length > 1 && (
          <section aria-label="De la casa">
            <Featured items={featured} />
          </section>
        )}

        {promos.length > 0 && (
          <section aria-labelledby="promociones" className="bg-celeste">
            <div className="mx-auto max-w-6xl px-4 py-12 md:px-10">
              <h2
                className="font-serif text-4xl leading-tight md:text-5xl"
                id="promociones"
                tabIndex={-1}
              >
                Promociones
              </h2>
              <ul className="mt-8 grid gap-8 md:grid-cols-2">
                {promos.map((promo) => (
                  <li
                    className="min-w-0 border-l-4 border-marron pl-5 wrap-anywhere"
                    key={promo.id}
                  >
                    <h3 className="font-serif text-2xl leading-tight">
                      {promo.title}
                    </h3>
                    <p className="mt-2 max-w-[48ch] text-[18px]">
                      {promo.body}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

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
          {menu.length === 0 && (
            <p className="mt-5 text-[17px]">
              Todavía no hay productos en la carta.
            </p>
          )}
          <div className="mt-8 gap-16 md:columns-2">
            {menu.map(({ name, items }) => (
              <div className="mb-10 break-inside-avoid" key={name}>
                <h3 className="border-b-2 border-marron pb-2 font-serif text-2xl">
                  {name}
                </h3>
                <ul>
                  {items.map((item) => (
                    <PriceRow item={item} key={item.id} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {(flavors.length > 0 || extras.length > 0) && (
          <section aria-labelledby="sabores" className="bg-beige">
            <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 md:grid-cols-[1.4fr_1fr] md:px-10 md:py-20">
              <div className="min-w-0">
                <h2 className="text-xl font-semibold" id="sabores">
                  Sabores
                </h2>
                <ul className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-3">
                  {flavors.map((flavor) => (
                    <li
                      className="font-serif text-3xl leading-tight wrap-anywhere md:text-5xl"
                      key={flavor.id}
                    >
                      {flavor.name}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-semibold">Arma tu helado</h2>
                <ul className="mt-2">
                  {extras.map((item) => (
                    <li
                      className="flex justify-between gap-4 border-b border-marron/30 py-3 text-[18px]"
                      key={item.id}
                    >
                      <span className="min-w-0 wrap-anywhere">{item.name}</span>
                      <span className="tabular-nums">
                        {formatUsd(item.priceCents)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {shop.about && (
          <section className="mx-auto max-w-6xl px-4 py-14 md:px-10 md:py-24">
            <p className="max-w-[24ch] font-serif text-3xl leading-snug whitespace-pre-line wrap-anywhere md:text-5xl md:leading-snug">
              {shop.about}
            </p>
          </section>
        )}
      </main>

      <footer className="rounded-tl-[96px] bg-marron text-blanco md:rounded-tl-[160px]">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-2 md:px-10 md:py-20">
          <div className="min-w-0">
            <h2
              className="font-serif text-[30px] leading-tight"
              id="contacto"
              tabIndex={-1}
            >
              Contacto
            </h2>
            <div className="mt-3 grid justify-items-start text-[18px] wrap-anywhere">
              {contact.phone && (
                <a
                  className="site-link -ml-2"
                  href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                >
                  Llamar al {contact.phone}
                </a>
              )}
              {contact.address && (
                <a
                  className="site-link -ml-2"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${contact.address}`)}`}
                >
                  Cómo llegar: {contact.address}
                </a>
              )}
              {contact.note && (
                <p className="mt-2 max-w-[48ch] whitespace-pre-line">
                  {contact.note}
                </p>
              )}
            </div>
          </div>
          {contact.hours && (
            <OpenHours hours={contact.hours} now={new Date()} />
          )}
        </div>
      </footer>
    </>
  );
}
