"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { formatUsd } from "../../server/money";
import { IceCream, ScoopPhoto } from "./ice-cream";
import { SiteVideo } from "./site-video";

/** Cada plato muestra una foto, una bola, un cono armado o solo su nombre. */
export type MenuDish = {
  key: string;
  name: string;
  priceCents: number;
  imageUrl?: string | null;
  video?: string;
  scoop?: string;
  cone?: { flavor?: string };
};
export type MenuGroup = { name: string; dishes: MenuDish[] };

function Dish({ dish, lead }: { dish: MenuDish; lead: boolean }) {
  const { name, priceCents, imageUrl, video, scoop, cone } = dish;
  return (
    <li
      className="dish"
      data-kind={scoop ? "scoop" : cone ? "cone" : "photo"}
      data-lead={lead && Boolean(imageUrl)}
    >
      {(scoop || cone || imageUrl) && (
        <div className="dish-photo">
          {scoop ? (
            <ScoopPhoto name={scoop} />
          ) : cone ? (
            <IceCream
              scoops={cone.flavor ? [{ key: 0, name: cone.flavor }] : []}
            />
          ) : (
            imageUrl && (
              <Image
                alt=""
                fill
                sizes={lead ? "(min-width: 900px) 36rem, 80vw" : "20rem"}
                src={imageUrl}
              />
            )
          )}
          {video && <SiteVideo src={`/sitio/${video}.mp4`} />}
        </div>
      )}
      <p className="line">
        <span>{name}</span>
        <span className="price">{formatUsd(priceCents)}</span>
      </p>
    </li>
  );
}

export function SiteMenu({ groups }: { groups: MenuGroup[] }) {
  const [selected, setSelected] = useState(0);
  const [ends, setEnds] = useState({ start: true, end: false });
  const tabs = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);

  const shelf = () =>
    board.current?.querySelector<HTMLElement>(
      "[role=tabpanel]:not([hidden]) .shelf",
    );

  useEffect(() => {
    const row =
      board.current?.querySelectorAll<HTMLElement>(".shelf")[selected];
    if (!row) return;
    row.scrollTo({ left: 0, behavior: "instant" });
    const read = () =>
      setEnds({
        start: row.scrollLeft < 8,
        end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 8,
      });
    read();
    row.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      row.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [selected]);

  function move(direction: number) {
    const row = shelf();
    row?.scrollBy({
      left: direction * row.clientWidth * 0.7,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  function choose(index: number) {
    setSelected(index);
    const row = tabs.current;
    const tab = row?.querySelectorAll<HTMLElement>("[role=tab]")[index];
    // Centra la pestaña sin mover la página.
    if (row && tab)
      row.scrollTo({
        left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2,
        behavior: "instant",
      });
    return tab;
  }

  function onKeyDown(event: KeyboardEvent) {
    const last = groups.length - 1;
    const next = {
      ArrowRight: selected === last ? 0 : selected + 1,
      ArrowLeft: selected === 0 ? last : selected - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    choose(next)?.focus({ preventScroll: true });
  }

  return (
    <section aria-labelledby="carta" className="site-menu">
      <div className="site-wrap menu-head">
        <h2 className="site-title" id="carta" tabIndex={-1}>
          <span className="mark">La carta</span>
        </h2>
        {groups.length > 0 && (
          <>
            <div
              aria-label="Categorías de la carta"
              className="menu-tabs"
              onKeyDown={onKeyDown}
              ref={tabs}
              role="tablist"
            >
              {groups.map(({ name }, index) => (
                <button
                  aria-controls={`carta-panel-${index}`}
                  aria-selected={index === selected}
                  id={`carta-tab-${index}`}
                  key={name}
                  onClick={() => choose(index)}
                  role="tab"
                  tabIndex={index === selected ? 0 : -1}
                  type="button"
                >
                  <span className="mark">{name}</span>
                </button>
              ))}
            </div>
            <div className="menu-arrows" hidden={ends.start && ends.end}>
              <button
                aria-label="Ver platos anteriores"
                disabled={ends.start}
                onClick={() => move(-1)}
                type="button"
              >
                <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
              </button>
              <button
                aria-label="Ver más platos"
                disabled={ends.end}
                onClick={() => move(1)}
                type="button"
              >
                <ChevronRight aria-hidden="true" strokeWidth={1.75} />
              </button>
            </div>
          </>
        )}
      </div>
      {groups.length === 0 && (
        <p className="site-wrap">Todavía no hay productos en la carta.</p>
      )}
      <div ref={board}>
        {groups.map(({ name, dishes }, index) => (
          <div
            aria-labelledby={`carta-tab-${index}`}
            hidden={index !== selected}
            id={`carta-panel-${index}`}
            key={name}
            role="tabpanel"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: el patrón de pestañas pide un panel enfocable
            tabIndex={0}
          >
            <ul className="shelf">
              {dishes.map((dish, position) => (
                <Dish dish={dish} key={dish.key} lead={position === 0} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
