"use client";

import { Link as LinkIcon, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { formatUsd } from "../../server/money";
import {
  type BuilderDraft,
  builderDraftToOptions,
  isBuilderDraftReady,
} from "../caja/cart";
import { quoteIceCream } from "./actions";
import { IceCream, ScoopPhoto } from "./ice-cream";
import {
  type Catalog,
  type Choice,
  decodeChoice,
  encodeChoice,
  type Option,
} from "./shared-choice";
import { SiteQr } from "./site-qr";

const isCone = (item?: Option) => item?.kind === "CONE";

export function IceCreamBuilder({
  basePriceCents,
  containers,
  flavors,
  toppings,
  limits,
  flavorOfDay,
}: Catalog & { basePriceCents: number; flavorOfDay?: string }) {
  // Empieza con un helado servido, no con una pantalla vacía.
  const [choice, setChoice] = useState<Choice>(() => ({
    containerId: (containers.find(isCone) ?? containers[0]).id,
    scoops: [
      {
        key: 0,
        id: (flavors.find(({ name }) => name === flavorOfDay) ?? flavors[0]).id,
      },
    ],
    toppings: [],
  }));
  const [attempt, setAttempt] = useState(0);
  const [quote, setQuote] = useState<{
    choice: Choice;
    attempt: number;
    cents: number | null;
  }>();
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState("");

  // Un QR o enlace compartido abre el helado ya armado.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("helado");
    const restored =
      shared && decodeChoice(shared, { containers, flavors, toppings, limits });
    if (restored) setChoice(restored);
  }, [containers, flavors, toppings, limits]);

  const draft = useMemo<BuilderDraft>(() => {
    const counts: Record<number, number> = {};
    for (const { id } of choice.scoops) counts[id] = (counts[id] ?? 0) + 1;
    return {
      containerId: choice.containerId,
      flavors: counts,
      toppings: Object.fromEntries(choice.toppings.map((id) => [id, 1])),
    };
  }, [choice]);
  const ready = isBuilderDraftReady(draft, limits);
  const current =
    quote?.choice === choice && quote.attempt === attempt ? quote : undefined;

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const finish = (cents: number | null) => {
      if (active) setQuote({ choice, attempt, cents });
    };
    const timer = window.setTimeout(() => {
      void quoteIceCream(builderDraftToOptions(draft)).then(finish, () =>
        finish(null),
      );
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [choice, draft, ready, attempt]);

  const container = containers.find(({ id }) => id === choice.containerId);
  const flavorName = (id: number) =>
    flavors.find((item) => item.id === id)?.name ?? "";
  const toppingNames = choice.toppings.map(
    (id) => toppings.find((item) => item.id === id)?.name ?? "",
  );

  // Con el helado completo, el sabor nuevo reemplaza a la última bola.
  function addScoop(id: number) {
    setChoice((previous) => ({
      ...previous,
      scoops: [
        ...previous.scoops.slice(0, limits.maxFlavorScoops - 1),
        { id, key: Math.max(-1, ...previous.scoops.map((s) => s.key)) + 1 },
      ],
    }));
  }

  function toggleTopping(id: number) {
    setChoice((previous) => ({
      ...previous,
      toppings: previous.toppings.includes(id)
        ? previous.toppings.filter((item) => item !== id)
        : [...previous.toppings, id].slice(-limits.maxToppings),
    }));
  }

  function shareLink() {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set("helado", encodeChoice(choice));
    url.hash = "armar";
    return url.href;
  }

  // En el teléfono se comparte el enlace; en computador se escanea el QR.
  async function share() {
    const url = shareLink();
    setLink(url);
    if (
      window.matchMedia("(pointer: coarse)").matches &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({ title: "Mi helado de La Rosinelda", url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      }
    }
    document.getElementById("helado-qr")?.showPopover();
  }

  return (
    <div className="builder site-wrap">
      <div className="builder-stage">
        <IceCream
          cone={isCone(container)}
          scoops={choice.scoops.map(({ key, id }) => ({
            key,
            name: flavorName(id),
          }))}
          toppings={toppingNames}
        />
      </div>
      <div className="builder-form">
        <h2 className="site-title" id="armar" tabIndex={-1}>
          <span className="mark">Arma tu helado</span>
        </h2>
        {flavorOfDay && (
          <p>
            El helado del día es de {flavorOfDay.toLocaleLowerCase("es-EC")}.
          </p>
        )}
        <p aria-live="polite" className="sr-only">
          {choice.scoops.map(({ id }) => flavorName(id)).join(", ")}
        </p>

        <fieldset className="builder-base">
          <legend className="sr-only">Cono o copa</legend>
          {containers.map(({ id, name, priceCents, kind }) => (
            <label className="pick" key={id}>
              <input
                checked={choice.containerId === id}
                name="ice-cream-container"
                onChange={() =>
                  setChoice((previous) => ({ ...previous, containerId: id }))
                }
                type="radio"
                value={id}
              />
              <Image
                alt=""
                className={kind === "CONE" ? "pick-cone" : "pick-cup"}
                height={kind === "CONE" ? 739 : 605}
                sizes="120px"
                src={
                  kind === "CONE"
                    ? "/sitio/cono.webp"
                    : "/sitio/vidrio-vacia.webp"
                }
                width={kind === "CONE" ? 420 : 900}
              />
              <span className="pick-text">
                <span className="mark">{name}</span>
                <span className="price">{formatUsd(priceCents)}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="builder-flavors">
          <legend className="sr-only">Sabores</legend>
          {flavors.map(({ id, name, priceCents }) => {
            const qty = draft.flavors[id] ?? 0;
            return (
              <button
                aria-label={`Agregar ${name}, ${formatUsd(priceCents)}`}
                className="pick"
                data-on={qty > 0}
                key={id}
                onClick={() => addScoop(id)}
                type="button"
              >
                <ScoopPhoto name={name} />
                <span className="pick-text">
                  <span className="mark">{name}</span>
                  <span className="price">{formatUsd(priceCents)}</span>
                </span>
              </button>
            );
          })}
        </fieldset>

        {limits.maxToppings > 0 && toppings.length > 0 && (
          <fieldset className="builder-base">
            <legend className="sr-only">Toppings</legend>
            {toppings.map(({ id, name, priceCents }) => (
              <button
                aria-pressed={choice.toppings.includes(id)}
                className="pick"
                data-on={choice.toppings.includes(id)}
                key={id}
                onClick={() => toggleTopping(id)}
                type="button"
              >
                <ScoopPhoto name="" topping={name} />
                <span className="pick-text">
                  <span className="mark">{name}</span>
                  <span className="price">{formatUsd(priceCents)}</span>
                </span>
              </button>
            ))}
          </fieldset>
        )}

        <div className="builder-end">
          <output aria-label="Total" className="builder-total">
            {!ready ? (
              formatUsd(0)
            ) : !current ? (
              <span className="builder-wait">Calculando</span>
            ) : current.cents === null ? (
              <button
                className="text-link"
                onClick={() => setAttempt((value) => value + 1)}
                type="button"
              >
                <RotateCcw aria-hidden="true" size={18} /> Reintentar
              </button>
            ) : (
              formatUsd(current.cents)
            )}
            {basePriceCents > 0 && (
              <small>Incluye {formatUsd(basePriceCents)} de base</small>
            )}
          </output>
          <button
            className="text-link"
            disabled={choice.scoops.length === 0}
            onClick={() =>
              setChoice((previous) => ({
                ...previous,
                scoops: previous.scoops.slice(0, -1),
              }))
            }
            type="button"
          >
            Quitar bola
          </button>
          <button
            className="site-button"
            disabled={!ready}
            onClick={share}
            type="button"
          >
            <span className="only-wide">Pasarlo a mi celular</span>
            <span className="only-phone">Compartir</span>
          </button>
        </div>
      </div>

      <div className="builder-share" id="helado-qr" popover="auto">
        {link && (
          <SiteQr href={link} label="Código QR con el helado que armaste" />
        )}
        <p className="builder-share-title">Tu helado en tu celular</p>
        <p>Escanéalo y enséñalo en la caja.</p>
        <button
          className="text-link"
          onClick={() =>
            void navigator.clipboard.writeText(link).then(
              () => setCopied(link),
              () => setCopied("error"),
            )
          }
          type="button"
        >
          <LinkIcon aria-hidden="true" size={18} strokeWidth={1.75} />
          <span aria-live="polite">
            {copied === "error"
              ? "No se pudo copiar. Usa este enlace:"
              : copied === link && link
                ? "Enlace copiado"
                : "Copiar enlace"}
          </span>
        </button>
        {copied === "error" && <p className="builder-link">{link}</p>}
        <button
          className="site-button"
          popoverTarget="helado-qr"
          popoverTargetAction="hide"
          type="button"
        >
          Listo
        </button>
      </div>
    </div>
  );
}
