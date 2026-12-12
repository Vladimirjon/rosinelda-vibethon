"use client";

import { useState } from "react";
import {
  type Scoop,
  ScoopCup,
  scoopColor,
} from "../../components/brand/scoop-cup";

const MAX_SCOOPS = 3;

export function FlavorCup({
  flavors,
}: {
  flavors: readonly { id: number; name: string }[];
}) {
  const [scoops, setScoops] = useState<(Scoop & { name: string })[]>([]);

  function drop(name: string, index: number) {
    setScoops((current) => [
      // Con la copa llena empieza una nueva.
      ...(current.length < MAX_SCOOPS ? current : []),
      {
        id: (current.at(-1)?.id ?? 0) + 1,
        name,
        color: scoopColor(index),
      },
    ]);
  }

  return (
    <div className="mt-4 flex flex-col-reverse items-start gap-6 sm:flex-row sm:items-end">
      <ul className="min-w-0 flex-1">
        {flavors.map((flavor, index) => (
          <li key={flavor.id}>
            <button
              className="flex min-h-14 cursor-pointer items-center gap-3 text-left font-serif text-3xl leading-tight decoration-2 underline-offset-8 wrap-anywhere hover:underline md:text-4xl"
              onClick={() => drop(flavor.name, index)}
              type="button"
            >
              <span
                aria-hidden="true"
                className="size-5 shrink-0 rounded-full border border-marron"
                style={{ background: scoopColor(index) }}
              />
              {flavor.name}
            </button>
          </li>
        ))}
      </ul>
      <div className="grid justify-items-center gap-2 self-center sm:self-end">
        <ScoopCup className="[--cup:150px]" scoops={scoops} />
        <p aria-live="polite" className="max-w-40 text-center text-[16px]">
          {scoops.length
            ? scoops.map(({ name }) => name).join(", ")
            : "Toca un sabor"}
        </p>
      </div>
    </div>
  );
}
