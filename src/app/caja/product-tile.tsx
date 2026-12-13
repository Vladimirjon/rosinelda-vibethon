"use client";

import Image from "next/image";
import { useState } from "react";
import { hasProductImage } from "../../server/catalog/meta";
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
  const price = formatUsd(product.priceCents);

  return (
    <button
      aria-label={
        isBuilder
          ? `Armar ${product.name}, desde ${price}`
          : `Agregar ${product.name}, ${price}`
      }
      className="counter-product relative flex min-w-0 cursor-pointer flex-col rounded-xl bg-blanco text-left"
      data-added={inCartQty > 0}
      data-photo={showImage}
      onClick={() => onSelect(product)}
      type="button"
    >
      <span className="relative grid aspect-[4/3] w-full shrink-0 place-items-center overflow-hidden rounded-t-[11px] bg-blanco">
        {showImage ? (
          <Image
            alt=""
            className="rounded-t-[11px] object-cover"
            fill
            onError={() => setImageFailed(true)}
            sizes="(min-width: 1280px) 190px, (min-width: 640px) 28vw, 47vw"
            src={product.imageUrl}
          />
        ) : (
          <span className="counter-product-name relative px-3 py-4 text-center font-serif text-xl leading-tight text-balance">
            {product.name}
          </span>
        )}
      </span>
      {inCartQty > 0 && (
        <span
          aria-hidden="true"
          className="product-quantity absolute top-2 right-2 grid min-h-8 min-w-8 place-items-center rounded-full border-2 border-blanco bg-amarillo px-1 text-sm font-bold tabular-nums"
          key={inCartQty}
        >
          {inCartQty}
        </span>
      )}

      <span className="flex w-full flex-1 flex-col justify-end gap-1 px-3 py-2.5">
        {showImage && (
          <span className="text-base leading-tight font-semibold">
            {product.name}
          </span>
        )}
        <span className="flex flex-wrap items-baseline gap-x-1.5 font-serif text-2xl leading-tight tabular-nums">
          {isBuilder && (
            <span className="font-sans text-sm font-semibold">Desde</span>
          )}
          {price}
        </span>
      </span>
    </button>
  );
}
