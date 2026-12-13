import { MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { categoryColor } from "../components/brand/category-color";
import { BrandLogo } from "../components/brand/logo";
import { SkipLink } from "../components/skip-link";
import { formatUsd } from "../server/money";
import { readSite, type SiteProduct } from "../server/site";
import { parseContact, parseHours } from "../server/site/contact";
import { siteUrl } from "../server/site/url";
import { FlavorCup } from "./sitio/flavor-cup";
import { OpenHours } from "./sitio/open-hours";
import "./sitio/site.css";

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
  "aspect-[5/6] rounded-t-[46%] rounded-b-xl",
  "aspect-[5/3] rounded-[2rem]",
  "aspect-[5/3] rounded-[2rem]",
];

const fruit = ["fresa", "frambuesa", "cereza", "kiwi"];

function HeroPhotos({ items }: { items: SiteProduct[] }) {
  if (items.length === 0) return null;

  return (
    <div className="hero-art">
      {items.map(
        ({ id, imageUrl, name }, index) =>
          imageUrl && (
            <div className={`hero-photo hero-photo-${index + 1}`} key={id}>
              <Image
                alt={name}
                className="object-cover"
                fill
                preload={index === 0}
                sizes={
                  index === 0
                    ? "(min-width: 1024px) 450px, 65vw"
                    : "(min-width: 1024px) 200px, 34vw"
                }
                src={imageUrl}
              />
            </div>
          ),
      )}
      {fruit.map((name) => (
        <Image
          alt=""
          className={`hero-fruit hero-fruit-${name}`}
          height={120}
          key={name}
          src={`/brand/fruta-${name}.webp`}
          width={120}
        />
      ))}
    </div>
  );
}

function Featured({ items }: { items: SiteProduct[] }) {
  return (
    <section
      aria-labelledby="favoritos"
      className="site-container site-section"
    >
      <h2 className="site-heading" id="favoritos">
        Favoritos
      </h2>
      <ul className="mt-6 grid items-start gap-x-8 gap-y-6 sm:grid-cols-[1.25fr_1fr]">
        {items.map((item, index) => (
          <li
            className={index === 0 ? "sm:row-span-2" : "sm:ml-6"}
            key={item.id}
          >
            <div
              className={`relative overflow-hidden bg-amarillo/30 ${photoShapes[index]}`}
            >
              <Image
                alt=""
                className="object-cover"
                fill
                sizes="(min-width: 768px) 520px, 92vw"
                src={item.imageUrl ?? ""}
              />
            </div>
            <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 border-b border-amarillo pb-2 text-xl leading-tight font-semibold">
              <span className="min-w-0">{item.name}</span>
              <span className="shrink-0 tabular-nums">
                {formatUsd(item.priceCents)}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PriceRow({ item, family }: { item: SiteProduct; family: string }) {
  return (
    <li className="flex min-h-14 items-center gap-3 border-b border-beige/60 px-2 py-2">
      {item.imageUrl ? (
        <Image
          alt=""
          className="size-16 shrink-0 rounded-full object-cover"
          height={64}
          src={item.imageUrl}
          width={64}
        />
      ) : (
        <span
          aria-hidden="true"
          className="size-16 shrink-0 rounded-full bg-(--family)"
          data-family={categoryColor(family)}
        />
      )}
      <span className="min-w-0 flex-1 text-lg">{item.name}</span>
      <span className="shrink-0 text-xl font-semibold tabular-nums">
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
  const city = cityOf(contact.address);
  const availablePhotos = menu
    .flatMap(({ items }) => items)
    .filter(
      (item) => item.imageUrl && !featured.some(({ id }) => id === item.id),
    );
  const mainPhoto = availablePhotos.find(({ name }) =>
    name.startsWith("Copa "),
  );
  const granizado = availablePhotos.find(({ name }) =>
    name.startsWith("Granizado"),
  );
  const fruitSalad = availablePhotos.find(
    ({ name }) => name === "Ensalada de frutas",
  );
  const heroItems = [
    ...new Set([mainPhoto, granizado, fruitSalad, ...availablePhotos]),
  ]
    .filter((item) => item !== undefined)
    .slice(0, 3);
  const directions = contact.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${shop.name} ${contact.address}`)}`
    : null;
  const now = new Date();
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
      <header className="site-container flex items-center justify-between gap-1 py-1.5">
        <BrandLogo
          alt={shop.name}
          className="h-auto w-14 shrink-0 sm:w-[72px] md:w-24"
        />
        <nav
          aria-label="Sitio público"
          className="flex items-center text-[17px] font-semibold max-sm:[&>.site-link]:px-1 sm:gap-3"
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
        <section className="bg-celeste">
          <div className="site-container hero-layout">
            <div className="min-w-0">
              <h1 className="hero-title">
                El placer
                <br className="hidden sm:block" /> de saborear
              </h1>
              <p className="mt-4 max-w-[33ch] text-xl leading-snug md:text-[22px]">
                {shop.name}, heladería, frutería y cafetería
                {city && ` en ${city}`} desde 1988
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 md:mt-7">
                <a className="primary-button" href="#carta">
                  Ver la carta
                </a>
                {directions && (
                  <a
                    className="site-link gap-2 font-semibold underline underline-offset-4"
                    href={directions}
                  >
                    <MapPin aria-hidden="true" size={18} /> Cómo llegar
                  </a>
                )}
              </div>
              {contact.hours && (
                <OpenHours compact hours={contact.hours} now={now} />
              )}
            </div>
            <HeroPhotos items={heroItems} />
          </div>
        </section>

        {featured.length > 0 && <Featured items={featured} />}

        {promos.length > 0 && (
          <section aria-labelledby="promociones" className="bg-amarillo">
            <div className="site-container site-section grid items-start gap-5 lg:grid-cols-[minmax(max-content,1fr)_minmax(0,2fr)]">
              <h2 className="site-heading" id="promociones" tabIndex={-1}>
                Promociones
              </h2>
              <ul className="grid gap-5 divide-y divide-marron/30">
                {promos.map((promo) => (
                  <li className="min-w-0 pb-4 last:pb-0" key={promo.id}>
                    <h3 className="font-serif text-2xl leading-tight">
                      {promo.title}
                    </h3>
                    <p className="mt-1 max-w-[52ch] text-lg">{promo.body}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section
          aria-labelledby="carta"
          className="site-container site-section"
        >
          <h2 className="site-heading" id="carta" tabIndex={-1}>
            Carta
          </h2>
          {menu.length === 0 && (
            <p className="mt-3 text-[17px]">
              Todavía no hay productos en la carta.
            </p>
          )}
          <div className="mt-6 gap-10 lg:columns-2">
            {menu.map(({ name, items }) => (
              <div className="mb-8 break-inside-avoid" key={name}>
                <h3
                  className="rounded-md bg-(--family) px-3 py-2 font-serif text-[22px]"
                  data-family={categoryColor(name)}
                >
                  {name}
                </h3>
                <ul>
                  {items.map((item) => (
                    <PriceRow family={name} item={item} key={item.id} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {(flavors.length > 0 || extras.length > 0) && (
          <section aria-labelledby="sabores" className="bg-beige/30">
            <div className="site-container site-section grid gap-9 lg:grid-cols-[1.45fr_1fr]">
              <div className="min-w-0">
                <h2 className="site-heading" id="sabores">
                  Sabores
                </h2>
                <FlavorCup
                  flavors={flavors.map(({ id, name }) => ({ id, name }))}
                />
              </div>
              {extras.length > 0 && (
                <div className="min-w-0 md:pt-2">
                  <h3 className="font-serif text-2xl">Arma tu helado</h3>
                  <ul className="mt-2">
                    {extras.map((item) => (
                      <PriceRow
                        family={item.category}
                        item={item}
                        key={item.id}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {shop.about && (
          <section
            aria-labelledby="historia"
            className="site-container site-section grid gap-4 lg:grid-cols-[1fr_2fr]"
          >
            <h2 className="site-heading" id="historia">
              Nuestra historia
            </h2>
            <p className="max-w-[32ch] text-[clamp(1.375rem,3vw,2rem)] leading-snug whitespace-pre-line wrap-anywhere">
              {shop.about}
            </p>
          </section>
        )}
      </main>

      <footer className="bg-celeste/30">
        <div className="site-container site-section grid gap-7 lg:grid-cols-2">
          <div className="min-w-0">
            <h2 className="site-heading" id="contacto" tabIndex={-1}>
              Contacto
            </h2>
            <div className="mt-2 grid justify-items-start text-lg wrap-anywhere">
              {contact.phone && (
                <a
                  className="site-link -ml-2 gap-2"
                  href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                >
                  <Phone aria-hidden="true" className="shrink-0" size={18} />
                  Llamar al {contact.phone}
                </a>
              )}
              {directions && (
                <a className="site-link -ml-2 gap-2" href={directions}>
                  <MapPin aria-hidden="true" className="shrink-0" size={18} />
                  {contact.address}
                </a>
              )}
              {contact.note && (
                <p className="mt-2 max-w-[48ch] whitespace-pre-line">
                  {contact.note}
                </p>
              )}
            </div>
          </div>
          {contact.hours && <OpenHours hours={contact.hours} now={now} />}
        </div>
      </footer>
    </>
  );
}
