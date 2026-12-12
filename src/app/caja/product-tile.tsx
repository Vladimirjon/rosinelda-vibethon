"use client";

import Image from "next/image";
import { useState } from "react";
import { hasProductImage, productInitial } from "../../server/catalog/meta";
import { formatUsd } from "../../server/money";
import type { PosProduct } from "./types";

export function ProductTile({
  product,
  inCartQty,
  onSelect,
}: {
  product: PosProduct;
  inCartQty: number;
  onSelect: (product: PosProduct) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = hasProductImage(product.imageUrl) && !imageFailed;
  const isBuilder = product.kind === "BUILDER";

  return (
    <button
      aria-label={
        isBuilder
          ? `Armar ${product.name}, desde ${formatUsd(product.priceCents)}`
          : `Agregar ${product.name}, ${formatUsd(product.priceCents)}`
      }
      className="group flex min-h-40 w-full cursor-pointer flex-col items-center rounded-2xl bg-blanco px-2 py-2.5 text-center transition-transform duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
      onClick={() => onSelect(product)}
      type="button"
    >
      <div className="relative size-24 shrink-0 sm:size-28">
        <div className="size-full overflow-hidden rounded-full bg-beige">
          {showImage ? (
            <Image
              alt=""
              className="size-full object-cover transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              height={112}
              onError={() => setImageFailed(true)}
              sizes="(min-width: 640px) 112px, 96px"
              src={product.imageUrl}
              width={112}
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-full place-items-center font-serif text-4xl leading-none text-marron"
            >
              {productInitial(product.name)}
            </span>
          )}
        </div>

        {inCartQty > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 grid size-8 place-items-center rounded-full border-2 border-blanco bg-amarillo text-[14px] font-bold text-marron tabular-nums"
          >
            {inCartQty}
          </span>
        )}
      </div>

      <span className="mt-2.5 line-clamp-2 w-full text-[16px] leading-snug font-semibold text-marron group-hover:underline group-hover:underline-offset-4">
        {product.name}
      </span>

      <span className="mt-0.5 text-[16px] font-semibold text-marron-claro tabular-nums">
        {isBuilder
          ? `Desde ${formatUsd(product.priceCents)}`
          : formatUsd(product.priceCents)}
      </span>
    </button>
  );
}
