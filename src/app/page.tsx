import { ArrowDown, ArrowUpRight, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { BrandLogo } from "../components/brand/logo";
import { ScoopDrop, scoopsFrom } from "../components/brand/scoop-drop";
import { SkipLink } from "../components/skip-link";
import { formatUsd } from "../server/money";
import { readFlavorOfDay } from "../server/panel";
import { readSite, type SiteProduct } from "../server/site";
import { quoteSiteBuilder, readSiteBuilder } from "../server/site/builder";
import { parseContact, parseHours } from "../server/site/contact";
import { siteUrl } from "../server/site/url";
import { IceCreamBuilder } from "./sitio/ice-cream-builder";
import { SiteMenu } from "./sitio/menu";
import { OpenHours } from "./sitio/open-hours";
import "./sitio/site.css";

// Coordenadas de la ficha de Google Maps, 12 de diciembre de 2026.
const coordinates = "0.342831,-78.1209187";
const directions = `https://www.google.com/maps/dir/?api=1&destination=${coordinates}`;
const reviews =
  "https://www.google.com/maps/search/?api=1&query=Rosinelda+Ibarra";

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

function HeroPhotos({ items }: { items: SiteProduct[] }) {
  if (items.length === 0) return null;
  return (
    <div className="hero-art" data-count={items.length}>
      {items.map(
        ({ id, imageUrl, name }, index) =>
          imageUrl && (
            <div
              className={`hero-photo hero-photo-${index + 1} site-photo`}
              key={id}
            >
              <Image
                alt={name}
                fill
                preload={index === 0}
                sizes={
                  index === 0
                    ? "(min-width: 800px) 440px, 76vw"
                    : "(min-width: 800px) 200px, 39vw"
                }
                src={imageUrl}
              />
            </div>
          ),
      )}
    </div>
  );
}

function Promotions({
  promos,
}: {
  promos: Awaited<ReturnType<typeof readSite>>["promos"];
}) {
  if (promos.length === 0) return null;
  return (
    <section aria-labelledby="promociones" className="site-promos">
      <div className="site-container promo-layout">
        <h2 className="site-heading site-reveal" id="promociones" tabIndex={-1}>
          Promociones
        </h2>
        <ul className="promo-list">
          {promos.map(({ id, title, body }) => (
            <li className="site-reveal" key={id}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

async function Favorites({
  builderId,
  cone,
  flavors,
}: {
  builderId: number;
  cone: SiteProduct;
  flavors: SiteProduct[];
}) {
  if (flavors.length === 0) return null;
  const prices = await Promise.all(
    flavors.map(({ id }) =>
      quoteSiteBuilder(builderId, [
        { productId: cone.id, qty: 1 },
        { productId: id, qty: 1 },
      ]),
    ),
  );
  return (
    <section
      aria-labelledby="favoritos"
      className="site-container site-section favorite-layout"
    >
      <div className="site-reveal">
        <h2 className="site-heading" id="favoritos">
          Lo que más piden
        </h2>
        <p className="site-intro">Una bola de helado en barquillo.</p>
        <a className="site-link site-text-link" href="#armar">
          Arma tu helado <ArrowDown aria-hidden="true" size={18} />
        </a>
      </div>
      <ul className="favorite-list">
        {flavors.map(({ id, name }, index) => (
          <li className="favorite-card site-reveal" key={id}>
            {cone.imageUrl && (
              <Image
                alt=""
                className="favorite-photo"
                height={112}
                src={cone.imageUrl}
                width={112}
              />
            )}
            <h3>{name}</h3>
            <p className="site-price">
              {prices[index] === null
                ? "Consulta en el local"
                : formatUsd(prices[index])}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Contact({
  contact,
  photo,
}: {
  contact: ReturnType<typeof parseContact>;
  photo?: string;
}) {
  return (
    <footer className="site-contact">
      <div className="site-container site-section">
        <h2 className="site-heading site-reveal" id="contacto" tabIndex={-1}>
          Visítanos
        </h2>
        <div className="visit-grid">
          {photo && (
            <div className="visit-photo site-reveal site-photo">
              <Image
                alt=""
                fill
                sizes="(min-width: 800px) 560px, 92vw"
                src={photo}
              />
            </div>
          )}
          <div className="visit-place site-reveal">
            {contact.address && (
              <p className="visit-address">{contact.address}</p>
            )}
            <div className="contact-links">
              <a className="accent-button" href={directions}>
                <MapPin aria-hidden="true" size={18} /> Cómo llegar
              </a>
              <a className="site-link site-text-link" href={reviews}>
                Ver reseñas en Google{" "}
                <ArrowUpRight aria-hidden="true" size={18} />
              </a>
            </div>
          </div>
          <div className="visit-hours site-reveal">
            {contact.hours && (
              <OpenHours hours={contact.hours} now={new Date()} />
            )}
            {contact.phone && (
              <a
                className="site-link site-text-link"
                href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
              >
                <Phone aria-hidden="true" size={18} /> {contact.phone}
              </a>
            )}
            {contact.note && <p className="site-note">{contact.note}</p>}
          </div>
        </div>
      </div>
      <div className="site-container site-footer">
        <Link className="site-link" href="/ingresar">
          Ingresar
        </Link>
      </div>
    </footer>
  );
}

export default async function Home() {
  await connection();
  const [site, builder, flavorOfDay] = await Promise.all([
    readSite(),
    readSiteBuilder(),
    readFlavorOfDay(),
  ]);
  const { shop, promos, featured, menu, flavors, extras } = site;
  const contact = parseContact(shop.contactText);
  const city = cityOf(contact.address);
  const photos = menu
    .flatMap(({ items }) => items)
    .filter(({ imageUrl }) => imageUrl);
  const heroItems = [
    ...new Set([
      photos.find(({ name }) => name === "Copa Rosinelda"),
      photos.find(({ name }) => name === "Granizado natural"),
      photos.find(({ name }) => name === "Ensalada de frutas"),
      ...featured,
      ...photos,
    ]),
  ]
    .filter((item) => item !== undefined)
    .slice(0, 3);
  const categories = new Map(menu.map(({ name, items }) => [name, [...items]]));
  for (const item of [...flavors, ...extras]) {
    if (item.kind === "BUILDER") continue;
    const group = categories.get(item.category);
    if (group) group.push(item);
    else categories.set(item.category, [item]);
  }
  const containers = extras.filter(
    ({ kind }) => kind === "CONE" || kind === "CUP",
  );
  const toppings = extras.filter(({ kind }) => kind === "TOPPING");
  const cone = containers.find(
    ({ kind, name }) => kind === "CONE" && /barquillo/i.test(name),
  );
  // La entrevista identifica la mora y la guanábana en barquillo.
  const favorites = flavors.filter(({ name }) =>
    /^(mora|guanábana)$/i.test(name),
  );
  const canBuild = builder && containers.length > 0 && flavors.length > 0;

  return (
    <div className="public-site">
      <SkipLink />
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON escapado, sin etiquetas
        dangerouslySetInnerHTML={{ __html: structuredData(site) }}
        type="application/ld+json"
      />
      <header className="site-header">
        <div className="site-container site-header-inner">
          <Link
            aria-label={`${shop.name}, inicio`}
            className="site-logo"
            href="/"
          >
            <BrandLogo className="h-[68px] w-auto" />
          </Link>
          <nav aria-label="Sitio público" className="site-nav">
            <a className="site-link" href="#carta">
              Carta
            </a>
            {promos.length > 0 && (
              <a className="site-link" href="#promociones">
                Promos
              </a>
            )}
            {canBuild && (
              <a className="site-link site-nav-builder" href="#armar">
                Arma tu helado
              </a>
            )}
            <a className="site-link" href="#contacto">
              Visítanos
            </a>
          </nav>
        </div>
      </header>
      <main id="contenido" tabIndex={-1}>
        <section aria-labelledby="portada" className="site-hero">
          <div className="site-container hero-layout">
            <div className="hero-copy">
              <h1 className="hero-title" id="portada">
                El placer
                <br />
                de saborear
              </h1>
              <p className="hero-intro">
                Heladería, frutería y cafetería{city && ` en ${city}`}. Desde
                1988.
              </p>
              <div className="hero-actions">
                <a className="accent-button" href="#carta">
                  Ver la carta <ArrowDown aria-hidden="true" size={18} />
                </a>
                {canBuild && (
                  <a className="site-link site-text-link" href="#armar">
                    Arma tu helado
                  </a>
                )}
              </div>
            </div>
            <HeroPhotos items={heroItems} />
          </div>
        </section>
        <Promotions promos={promos} />
        {flavorOfDay && (
          <section
            aria-labelledby="helado-del-dia"
            className="site-container daily-flavor site-reveal"
          >
            <ScoopDrop
              cone
              scoops={scoopsFrom([flavorOfDay], { [flavorOfDay.id]: 1 })}
              size={96}
            />
            <div>
              <h2 id="helado-del-dia">Helado del día</h2>
              <p className="daily-flavor-name">{flavorOfDay.name}</p>
              <p>El sabor más pedido de los últimos 7 días.</p>
            </div>
            {builder && (
              <a className="accent-button" href="#armar">
                Arma el tuyo
              </a>
            )}
          </section>
        )}
        {builder && cone && (
          <Favorites builderId={builder.id} cone={cone} flavors={favorites} />
        )}
        <SiteMenu
          groups={[...categories].map(([name, items]) => ({ name, items }))}
        />
        {canBuild && (
          <section aria-labelledby="armar" className="site-builder">
            <div className="site-container site-section">
              <div className="site-reveal">
                <h2 className="site-heading" id="armar" tabIndex={-1}>
                  Arma tu helado
                </h2>
                <p className="site-intro">
                  Combina tus sabores y consulta el precio.
                </p>
              </div>
              <IceCreamBuilder
                basePriceCents={builder.basePriceCents}
                containers={containers}
                flavors={flavors}
                limits={builder}
                toppings={toppings}
              />
            </div>
          </section>
        )}
        {shop.about && (
          <section
            aria-labelledby="historia"
            className="site-container site-section story-layout"
          >
            <h2 className="site-heading site-reveal" id="historia">
              Nuestra historia
            </h2>
            <p className="story-text site-reveal">{shop.about}</p>
          </section>
        )}
      </main>
      <Contact
        contact={contact}
        photo={
          (
            photos.find(({ name }) => name === "Copa amor") ??
            photos.find(({ name }) => !heroItems.some((i) => i.name === name))
          )?.imageUrl ?? undefined
        }
      />
    </div>
  );
}
