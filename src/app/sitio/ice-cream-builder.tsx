"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { ScoopDrop, scoopsFrom } from "../../components/brand/scoop-drop";
import { formatUsd } from "../../server/money";
import type { SiteProduct } from "../../server/site";
import {
  adjustOptionCount,
  type BuilderDraft,
  builderDraftToOptions,
  countMapUnits,
  emptyBuilderDraft,
  isBuilderDraftReady,
} from "../caja/cart";
import { quoteIceCream } from "./actions";

type Option = Pick<SiteProduct, "id" | "name" | "priceCents">;
type Counts = BuilderDraft["flavors"];
type Limits = Parameters<typeof isBuilderDraftReady>[1];

function OptionGroup({
  title,
  items,
  counts,
  limit,
  onChange,
}: {
  title: string;
  items: Option[];
  counts: Counts;
  limit: number;
  onChange: (id: number, delta: number) => void;
}) {
  const selected = countMapUnits(counts);
  return (
    <fieldset className="builder-group">
      <legend>{title}</legend>
      <p className="builder-limit">
        {selected} de {limit}
      </p>
      <ul>
        {items.map((item) => {
          const qty = counts[item.id] ?? 0;
          return (
            <li
              className="builder-option"
              data-selected={qty > 0}
              key={item.id}
            >
              <div>
                <span>{item.name}</span>
                <span className="builder-unit">
                  {formatUsd(item.priceCents)}
                </span>
              </div>
              <div className="builder-stepper">
                <button
                  aria-label={`Quitar ${item.name}`}
                  disabled={qty === 0}
                  onClick={() => onChange(item.id, -1)}
                  type="button"
                >
                  <Minus aria-hidden="true" size={18} />
                </button>
                <span>{qty}</span>
                <button
                  aria-label={`Agregar ${item.name}`}
                  disabled={selected >= limit}
                  onClick={() => onChange(item.id, 1)}
                  type="button"
                >
                  <Plus aria-hidden="true" size={18} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function summary(items: Option[], counts: Counts, empty: string) {
  return (
    items
      .filter(({ id }) => counts[id] > 0)
      .map(({ id, name }) => `${counts[id]} × ${name}`)
      .join(", ") || empty
  );
}

export function IceCreamBuilder({
  basePriceCents,
  containers,
  flavors,
  toppings,
  limits,
}: {
  basePriceCents: number;
  containers: Option[];
  flavors: Option[];
  toppings: Option[];
  limits: Limits;
}) {
  const [draft, setDraft] = useState(() => emptyBuilderDraft());
  const [attempt, setAttempt] = useState(0);
  const [quote, setQuote] = useState<{
    draft: BuilderDraft;
    attempt: number;
    cents: number | null;
  }>();
  const ready = isBuilderDraftReady(draft, limits);
  const current =
    quote?.draft === draft && quote.attempt === attempt ? quote : undefined;

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const finish = (cents: number | null) => {
      if (active) setQuote({ draft, attempt, cents });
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
  }, [draft, ready, attempt]);

  function change(kind: "flavors" | "toppings", id: number, delta: number) {
    const limit =
      kind === "flavors" ? limits.maxFlavorScoops : limits.maxToppings;
    setDraft((previous) => ({
      ...previous,
      [kind]: adjustOptionCount(previous[kind], id, delta, limit),
    }));
  }

  return (
    <div className="builder-layout">
      <div className="builder-choices">
        <fieldset className="builder-group">
          <legend>Cono o copa</legend>
          <div className="builder-containers">
            {containers.map((item) => (
              <label className="builder-container" key={item.id}>
                <input
                  checked={draft.containerId === item.id}
                  name="ice-cream-container"
                  onChange={() =>
                    setDraft((previous) => ({
                      ...previous,
                      containerId: item.id,
                    }))
                  }
                  type="radio"
                  value={item.id}
                />
                <span>{item.name}</span>
                <span className="builder-unit">
                  {formatUsd(item.priceCents)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <OptionGroup
          counts={draft.flavors}
          items={flavors}
          limit={limits.maxFlavorScoops}
          onChange={(id, delta) => change("flavors", id, delta)}
          title="Bolas de helado"
        />
        {limits.maxToppings > 0 && toppings.length > 0 && (
          <OptionGroup
            counts={draft.toppings}
            items={toppings}
            limit={limits.maxToppings}
            onChange={(id, delta) => change("toppings", id, delta)}
            title="Toppings"
          />
        )}
      </div>
      <aside aria-labelledby="resumen-helado" className="builder-summary">
        <h3 id="resumen-helado">Tu helado</h3>
        <ScoopDrop
          cone={/cono/i.test(
            containers.find(({ id }) => id === draft.containerId)?.name ?? "",
          )}
          scoops={scoopsFrom(flavors, draft.flavors)}
        />
        <dl>
          <div>
            <dt>Presentación</dt>
            <dd>
              {containers.find(({ id }) => id === draft.containerId)?.name ??
                "Elige cono o copa"}
            </dd>
          </div>
          <div>
            <dt>Sabores</dt>
            <dd>
              {summary(flavors, draft.flavors, "Elige al menos un sabor")}
            </dd>
          </div>
          <div>
            <dt>Toppings</dt>
            <dd>{summary(toppings, draft.toppings, "Sin toppings")}</dd>
          </div>
        </dl>
        <p className="builder-total-label" id="total-helado">
          Total
        </p>
        <output aria-labelledby="total-helado" className="builder-total">
          {!ready ? (
            "Elige cono o copa y un sabor"
          ) : !current ? (
            "Calculando…"
          ) : current.cents === null ? (
            "Total no disponible"
          ) : (
            <span className="site-price number-pop" key={current.cents}>
              {formatUsd(current.cents)}
            </span>
          )}
        </output>
        {basePriceCents > 0 && current && current.cents !== null && (
          <p className="builder-unit">
            Incluye {formatUsd(basePriceCents)} de base.
          </p>
        )}
        {ready && current?.cents === null && (
          <button
            className="site-link"
            onClick={() => setAttempt((value) => value + 1)}
            type="button"
          >
            Reintentar
          </button>
        )}
        <p className="builder-in-person">Pide tu combinación en el local.</p>
      </aside>
    </div>
  );
}
