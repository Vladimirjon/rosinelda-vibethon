import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { SkipLink } from "../components/skip-link";
import { readFlavorOfDay } from "../server/panel";
import { REWARD_POINTS } from "../server/sales/points";
import { readSite, type SiteProduct } from "../server/site";
import { quoteSiteBuilder, readSiteBuilder } from "../server/site/builder";
import { parseContact, parseHours } from "../server/site/contact";
import { siteUrl } from "../server/site/url";
import { ScoopPhoto } from "./sitio/ice-cream";
import { IceCreamBuilder } from "./sitio/ice-cream-builder";
import { type MenuDish, SiteMenu } from "./sitio/menu";
import { OpenHours } from "./sitio/open-hours";
import { SiteHeader, type SiteNavItem } from "./sitio/site-header";
import { SiteMotion } from "./sitio/site-motion";
import { SiteQr } from "./sitio/site-qr";
import { SiteVideo } from "./sitio/site-video";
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

type Site = Awaited<ReturnType<typeof readSite>>;

function Hero({ city, canBuild }: { city: string; canBuild: boolean }) {
  return (
    <section aria-labelledby="portada" className="hero">
      <Image
        alt=""
        className="hero-place"
        fill
        preload
        sizes="100vw"
        src="/sitio/local.webp"
      />
      <div className="hero-inner site-wrap">
        <div className="hero-copy">
          <h1 id="portada">
            <span className="sr-only">El placer de saborear</span>
            <svg aria-hidden="true" viewBox="0 0 1000 404">
              <defs>
                <path d="M6 160 C 230 104, 480 100, 900 172" id="ola-1" />
                <path d="M6 366 C 270 306, 580 306, 1000 380" id="ola-2" />
              </defs>
              <text>
                <textPath href="#ola-1">El placer</textPath>
              </text>
              <text>
                <textPath href="#ola-2">de saborear</textPath>
              </text>
            </svg>
          </h1>
          <p>Heladería, frutería y cafetería{city && ` en ${city}`}.</p>
          <div className="hero-actions">
            <a className="site-button" href="#carta">
              Ver la carta
            </a>
            {canBuild && (
              <a className="text-link" href="#armar">
                Arma tu helado
              </a>
            )}
          </div>
        </div>
        <div className="hero-star">
          <Image
            alt="Copa Rosinelda, con frutas y tres helados"
            height={1304}
            preload
            sizes="(min-width: 900px) 46rem, 92vw"
            src="/sitio/copa-rosinelda.webp"
            width={1200}
          />
        </div>
      </div>
      <Image
        alt=""
        className="hero-cherry"
        height={318}
        sizes="80px"
        src="/brand/fruta-cereza.webp"
        width={138}
      />
    </section>
  );
}

const stampFlavors = ["Mora", "Vainilla", "Naranjilla", "Guanábana", "Tomate"];

// El premio sale del programa de puntos de la caja y de la configuración.
function Promotions({
  promos,
  reward,
  canBuild,
}: {
  promos: Site["promos"];
  reward?: SiteProduct;
  canBuild: boolean;
}) {
  if (promos.length === 0 && !reward) return null;
  return (
    <section aria-labelledby="promociones" className="promos">
      <div className="site-wrap">
        <h2 className="site-title" id="promociones" tabIndex={-1}>
          <span className="mark">Promociones</span>
        </h2>
        {reward && (
          <div className="stamps">
            <p>
              A las {REWARD_POINTS} compras, {reward.name} gratis
            </p>
            <div aria-hidden="true" className="stamps-row">
              {Array.from({ length: REWARD_POINTS }, (_, index) => (
                <ScoopPhoto
                  // biome-ignore lint/suspicious/noArrayIndexKey: sellos fijos, sin orden que cambie
                  key={index}
                  name={stampFlavors[index % stampFlavors.length]}
                />
              ))}
            </div>
          </div>
        )}
        {promos.length > 0 && (
          <ul className="promo-list">
            {promos.map(({ id, title, body }) => (
              <li key={id}>
                <h3>
                  <a
                    className="text-link"
                    href={canBuild && /arma/i.test(title) ? "#armar" : "#carta"}
                  >
                    {title}
                  </a>
                </h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Contact({ contact }: { contact: ReturnType<typeof parseContact> }) {
  return (
    <footer className="visit">
      <div className="site-wrap visit-grid">
        <div>
          <h2 className="site-title" id="contacto" tabIndex={-1}>
            <span className="mark">Visítanos</span>
          </h2>
          {contact.address && <p>{contact.address}</p>}
          <a className="site-button" href={directions}>
            Cómo llegar
          </a>
        </div>
        <div className="visit-facts">
          {contact.hours && (
            <OpenHours hours={contact.hours} now={new Date()} />
          )}
          {contact.note && <p className="visit-note">{contact.note}</p>}
          {contact.phone && (
            <a
              className="text-link"
              href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
            >
              {contact.phone}
            </a>
          )}
          <a className="text-link" href={reviews}>
            Reseñas en Google
          </a>
        </div>
        <div className="visit-qr">
          <SiteQr
            href={new URL("/#carta", siteUrl).href}
            label="Código QR que abre la carta"
          />
          <p>La carta en tu celular</p>
        </div>
      </div>
      <div className="site-wrap site-end">
        <Link className="text-link" href="/ingresar">
          Ingresar
        </Link>
      </div>
    </footer>
  );
}

// Los sabores, conos y toppings van con los helados: juntos se entienden.
const scoopTab = "Helados";
const favoritesTab = "Favoritos";

// Video del material del local que muestra cada plato.
const videos: Readonly<Record<string, string>> = {
  "Copa amor": "copas",
  "Copa Frisky": "frisky",
  "Helados de palo": "helados",
  "Frozen de sabores": "bebidas",
  "Latte frío": "cafeteria",
  Waffle: "postres",
};

const toDish = (item: SiteProduct): MenuDish => ({
  key: String(item.id),
  name: item.name,
  priceCents: item.priceCents,
  imageUrl: item.imageUrl,
  video:
    item.imageUrl && Object.hasOwn(videos, item.name)
      ? videos[item.name]
      : undefined,
});

/** Lo más pedido según la entrevista: mora y guanábana en barquillo. */
async function favoriteCones(
  builderId: number,
  cone: SiteProduct,
  flavors: SiteProduct[],
): Promise<MenuDish[]> {
  const picks = ["Mora", "Guanábana"].flatMap(
    (name) => flavors.find((flavor) => flavor.name === name) ?? [],
  );
  const cones = await Promise.all(
    picks.map(async ({ id, name }) => ({
      key: `cono-${id}`,
      name: `${name} en barquillo`,
      priceCents: await quoteSiteBuilder(builderId, [
        { productId: cone.id, qty: 1 },
        { productId: id, qty: 1 },
      ]),
      cone: { flavor: name },
    })),
  );
  return cones.flatMap(({ priceCents, ...rest }) =>
    priceCents === null ? [] : [{ ...rest, priceCents }],
  );
}

export default async function Home() {
  await connection();
  const [site, builder, flavorOfDay] = await Promise.all([
    readSite(),
    readSiteBuilder(),
    readFlavorOfDay(),
  ]);
  const { shop, promos, menu, flavors, extras } = site;
  const contact = parseContact(shop.contactText);

  const containers = extras.filter(
    ({ kind }) => kind === "CONE" || kind === "CUP",
  );
  const cones = containers.filter(({ kind }) => kind === "CONE");
  const toppings = extras.filter(({ kind }) => kind === "TOPPING");
  const cone = cones.find(({ name }) => /barquillo/i.test(name));
  const canBuild = Boolean(
    builder && containers.length > 0 && flavors.length > 0,
  );

  const groups = menu.map(({ name, items }) => ({
    name,
    dishes: items.map(toDish),
  }));
  const groupOf = (name: string) => {
    const found = groups.find((group) => group.name === name);
    if (found) return found;
    const added = { name, dishes: [] as MenuDish[] };
    groups.push(added);
    return added;
  };
  for (const cup of containers.filter(({ kind }) => kind === "CUP"))
    groupOf(cup.category).dishes.push(toDish(cup));
  if (flavors.length + cones.length + toppings.length > 0)
    groupOf(scoopTab).dishes.push(
      ...flavors.map((item) => ({
        ...toDish(item),
        name: `Bola de ${item.name.toLocaleLowerCase("es-EC")}`,
        scoop: item.name,
      })),
      ...cones.map((item) => ({ ...toDish(item), cone: {} })),
      ...toppings.map(toDish),
    );
  if (builder && cone) {
    const picks = await favoriteCones(builder.id, cone, flavors);
    if (picks.length > 0) groupOf(favoritesTab).dishes.push(...picks);
  }
  // Primero el plato con video: abre la vitrina de cada categoría.
  for (const { dishes } of groups)
    dishes.sort((a, b) => Number(Boolean(b.video)) - Number(Boolean(a.video)));
  const order = ["Copas", favoritesTab, scoopTab];
  const rank = (name: string) => order.indexOf(name) + 1 || order.length + 1;
  groups.sort((a, b) => rank(a.name) - rank(b.name));

  const reward = [...menu.flatMap(({ items }) => items), ...flavors].find(
    ({ id }) => id === shop.rewardProductId,
  );
  const nav: SiteNavItem[] = [{ id: "carta", label: "Carta" }];
  if (canBuild) nav.push({ id: "armar", label: "Arma tu helado" });
  if (promos.length > 0 || reward)
    nav.push({ id: "promociones", label: "Promos" });
  nav.push({ id: "contacto", label: "Visítanos" });

  return (
    <div className="public-site">
      <SkipLink />
      <SiteMotion />
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON escapado, sin etiquetas
        dangerouslySetInnerHTML={{ __html: structuredData(site) }}
        type="application/ld+json"
      />
      <SiteHeader items={nav} name={shop.name} />
      <main id="contenido" tabIndex={-1}>
        <Hero canBuild={canBuild} city={cityOf(contact.address)} />
        <SiteMenu groups={groups.filter(({ dishes }) => dishes.length > 0)} />
        {canBuild && builder && (
          <section aria-labelledby="armar" className="make">
            <IceCreamBuilder
              basePriceCents={builder.basePriceCents}
              containers={containers}
              flavorOfDay={flavorOfDay?.name}
              flavors={flavors}
              limits={builder}
              toppings={toppings}
            />
          </section>
        )}
        <Promotions canBuild={canBuild} promos={promos} reward={reward} />
        {shop.about && (
          <section aria-labelledby="historia" className="story">
            <SiteVideo className="story-video" src="/sitio/historia.mp4" />
            <p aria-hidden="true" className="story-year">
              1988
            </p>
            <div className="site-wrap story-copy">
              <h2 className="sr-only" id="historia">
                Nuestra historia
              </h2>
              <p>{shop.about}</p>
            </div>
          </section>
        )}
      </main>
      <Contact contact={contact} />
    </div>
  );
}
