"use client";

import { Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Button, buttonClassName } from "../../../components/ui/button";
import { controlClassName } from "../../../components/ui/field";
import { StatusNotice } from "../../../components/ui/status-notice";
import {
  PRODUCT_KIND_LABELS,
  type ProductKind,
} from "../../../server/catalog/meta";
import { formatUsd } from "../../../server/money";
import { toggleProductActiveAction } from "./actions";
import { ProductAvatar } from "./product-avatar";

export type CatalogItem = {
  id: number;
  categoryId: number;
  categoryName: string;
  name: string;
  kind: ProductKind;
  priceCents: number;
  imageUrl: string;
  active: boolean;
  needsKitchen: boolean;
};

type StatusFilter = "active" | "all";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function CatalogList({
  products,
  initialSaved = false,
}: {
  products: readonly CatalogItem[];
  initialSaved?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("active");
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
    tone: "success" | "warning";
  } | null>(
    initialSaved
      ? { id: 1, message: "Cambios guardados", tone: "success" }
      : null,
  );
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  const activeCount = useMemo(
    () => products.filter((item) => item.active).length,
    [products],
  );

  const grouped = useMemo(() => {
    const term = normalizeSearch(query);
    const groups = new Map<string, CatalogItem[]>();

    for (const item of products) {
      if (filter === "active" && !item.active) continue;
      if (term && !normalizeSearch(item.name).includes(term)) continue;

      const list = groups.get(item.categoryName);
      if (list) {
        list.push(item);
      } else {
        groups.set(item.categoryName, [item]);
      }
    }

    return [...groups.entries()];
  }, [products, query, filter]);

  function handleToggle(productId: number, nextActive: boolean) {
    setPendingId(productId);
    startTransition(async () => {
      try {
        const result = await toggleProductActiveAction(productId, nextActive);
        if (result.ok) {
          setNotice({
            id: Date.now(),
            message: "Cambios guardados",
            tone: "success",
          });
        } else {
          setNotice({
            id: Date.now(),
            message: result.error,
            tone: "warning",
          });
        }
      } catch {
        setNotice({
          id: Date.now(),
          message: "No se pudo actualizar el estado del producto.",
          tone: "warning",
        });
      } finally {
        setPendingId(null);
      }
    });
  }

  return (
    <div className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
      {notice && (
        <StatusNotice
          autoDismissMs={notice.tone === "success" ? 6000 : undefined}
          key={notice.id}
          message={notice.message}
          onDismiss={() => setNotice(null)}
          tone={notice.tone}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 max-lg:basis-full">
          <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-marron-claro"
              size={20}
            />
            <input
              aria-label="Buscar producto por nombre"
              className={controlClassName(false, "pr-12 pl-11")}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nombre"
              type="search"
              value={query}
            />
            {query && (
              <button
                aria-label="Limpiar búsqueda"
                className="absolute top-0 right-0 inline-flex size-12 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-beige"
                onClick={() => setQuery("")}
                type="button"
              >
                <X aria-hidden="true" size={18} />
              </button>
            )}
          </div>

          <fieldset
            aria-label="Filtrar por estado"
            className="inline-flex overflow-hidden rounded-lg border border-marron-claro"
          >
            <button
              aria-pressed={filter === "active"}
              className={`min-h-12 min-w-12 cursor-pointer whitespace-nowrap px-4 text-[16px] font-semibold transition-colors duration-150 motion-reduce:transition-none ${
                filter === "active"
                  ? "bg-marron text-blanco"
                  : "bg-blanco text-marron hover:bg-beige"
              }`}
              onClick={() => setFilter("active")}
              type="button"
            >
              Activos ({activeCount})
            </button>
            <button
              aria-pressed={filter === "all"}
              className={`min-h-12 min-w-12 cursor-pointer whitespace-nowrap border-l border-marron-claro px-4 text-[16px] font-semibold transition-colors duration-150 motion-reduce:transition-none ${
                filter === "all"
                  ? "bg-marron text-blanco"
                  : "bg-blanco text-marron hover:bg-beige"
              }`}
              onClick={() => setFilter("all")}
              type="button"
            >
              Todos ({products.length})
            </button>
          </fieldset>
        </div>

        <Link
          className={buttonClassName("primary")}
          href="/admin/catalogo/nuevo"
        >
          <Plus aria-hidden="true" size={20} />
          Nuevo producto
        </Link>
      </div>

      {grouped.length === 0 ? (
        <div className="grid justify-items-start gap-3 border-t border-beige py-8">
          <p className="text-[17px] text-marron">
            {query.trim()
              ? `No hay productos que coincidan con "${query.trim()}".`
              : filter === "active"
                ? "No hay productos activos en el catálogo."
                : "Todavía no hay productos en el catálogo."}
          </p>
          {(query.trim() || filter === "active") && products.length > 0 && (
            <Button
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              variant="secondary"
            >
              Ver todos los productos
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-8">
          {grouped.map(([categoryName, items]) => {
            const headingId = `categoria-${items[0].categoryId}`;
            return (
              <section
                aria-labelledby={headingId}
                className="grid gap-2"
                key={categoryName}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    className="font-serif text-2xl leading-tight text-marron"
                    id={headingId}
                  >
                    {categoryName}
                  </h2>
                  <p className="text-[14px] text-marron-claro tabular-nums">
                    {items.length}{" "}
                    {items.length === 1 ? "producto" : "productos"}
                  </p>
                </div>

                <ul className="border-t border-beige">
                  {items.map((item) => {
                    const isPending = pendingId === item.id;
                    return (
                      <li
                        className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-beige py-3.5 md:grid-cols-[56px_minmax(0,1fr)_76px_84px_auto] md:gap-x-4"
                        key={item.id}
                      >
                        <ProductAvatar
                          imageUrl={item.imageUrl}
                          name={item.name}
                        />

                        <div className="min-w-0">
                          <p
                            className={`text-[17px] leading-snug font-semibold wrap-anywhere ${
                              item.active ? "text-marron" : "text-marron-claro"
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-[14px] text-marron-claro">
                            {PRODUCT_KIND_LABELS[item.kind]}
                          </p>
                        </div>

                        <p
                          className={`text-right text-[17px] font-semibold tabular-nums md:order-4 ${
                            item.active ? "text-marron" : "text-marron-claro"
                          }`}
                        >
                          {formatUsd(item.priceCents)}
                        </p>

                        <div className="col-span-3 flex flex-wrap items-center justify-between gap-2 md:contents">
                          <p
                            className={`text-[15px] md:order-3 ${
                              item.active
                                ? "text-marron"
                                : "font-semibold text-marron-claro"
                            }`}
                          >
                            {item.active ? "Activo" : "Inactivo"}
                          </p>

                          <div className="flex items-center gap-1 md:order-5 md:gap-2">
                            <Link
                              aria-label={`Editar ${item.name}`}
                              className={buttonClassName(
                                "ghost",
                                "px-3 text-[16px]",
                              )}
                              href={`/admin/catalogo/${item.id}`}
                            >
                              Editar
                            </Link>
                            <Button
                              aria-label={`${item.active ? "Desactivar" : "Activar"} ${item.name}`}
                              className="px-3 text-[16px]"
                              disabled={isPending}
                              onClick={() =>
                                handleToggle(item.id, !item.active)
                              }
                              variant="secondary"
                            >
                              {isPending
                                ? "Guardando..."
                                : item.active
                                  ? "Desactivar"
                                  : "Activar"}
                            </Button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
