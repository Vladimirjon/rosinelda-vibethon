"use client";

import { AlertTriangle, ClipboardList, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, buttonClassName } from "../../../components/ui/button";
import { controlClassName } from "../../../components/ui/field";
import { StatusNotice } from "../../../components/ui/status-notice";
import type { SupplyListItem } from "../../../server/inventory";
import {
  formatQtyUnit,
  formatRestockLabel,
  isLowStock,
} from "../../../server/inventory/meta";
import { ReceiptForm } from "./receipt-form";
import { StockBar } from "./stock-bar";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function InventoryList({
  supplies,
  initialSaved = false,
}: {
  supplies: readonly SupplyListItem[];
  initialSaved?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [receiptOpenId, setReceiptOpenId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
  } | null>(initialSaved ? { id: 1, message: "Cambios guardados" } : null);

  const lowCount = useMemo(
    () =>
      supplies.filter((item) => isLowStock(item.stockQty, item.minQty)).length,
    [supplies],
  );

  const visible = useMemo(() => {
    const term = normalizeSearch(query);
    if (!term) return supplies;
    return supplies.filter((item) => normalizeSearch(item.name).includes(term));
  }, [supplies, query]);

  return (
    <div className="grid gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
      {notice && (
        <StatusNotice
          autoDismissMs={6000}
          key={notice.id}
          message={notice.message}
          onDismiss={() => setNotice(null)}
          tone="success"
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="relative w-full sm:min-w-[220px] sm:max-w-sm sm:flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-marron-claro"
            size={20}
          />
          <input
            aria-label="Buscar insumo por nombre"
            className={controlClassName(false, "pr-12 pl-11")}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar insumo por nombre"
            type="search"
            value={query}
          />
          {query && (
            <button
              aria-label="Limpiar búsqueda"
              data-tooltip="Limpiar búsqueda"
              className="absolute top-0 right-0 inline-flex size-12 cursor-pointer items-center justify-center rounded-lg text-marron hover:bg-beige"
              onClick={() => setQuery("")}
              type="button"
            >
              <X aria-hidden="true" size={18} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            className={buttonClassName("secondary")}
            href="/admin/inventario/recetas"
          >
            <ClipboardList aria-hidden="true" size={20} />
            Recetas
          </Link>
          <Link
            className={buttonClassName("accent")}
            href="/admin/inventario/nuevo"
          >
            <Plus aria-hidden="true" size={20} />
            Nuevo insumo
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-2xl leading-tight text-marron">
          Insumos
        </h2>
        <p className="text-[15px] text-marron-claro tabular-nums">
          {supplies.length} {supplies.length === 1 ? "insumo" : "insumos"},{" "}
          {lowCount === 0 ? "todos sobre el mínimo" : `${lowCount} por reponer`}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="grid justify-items-start gap-3 border-t border-beige py-8">
          <p className="text-[17px] text-marron">
            {query.trim()
              ? `No hay insumos que coincidan con "${query.trim()}".`
              : "Todavía no hay insumos registrados."}
          </p>
          {query.trim() && (
            <Button onClick={() => setQuery("")} variant="secondary">
              Ver todos los insumos
            </Button>
          )}
        </div>
      ) : (
        <ul className="border-t border-beige">
          {visible.map((item) => {
            const low = isLowStock(item.stockQty, item.minQty);
            const receiptOpen = receiptOpenId === item.id;
            return (
              <li
                className="grid gap-3 border-b border-beige py-4 md:grid-cols-[minmax(0,1.15fr)_minmax(200px,1fr)_auto] md:items-center md:gap-x-6"
                key={item.id}
              >
                <div className="min-w-0">
                  <p className="text-[17px] leading-snug font-semibold text-marron wrap-anywhere">
                    {item.name}
                  </p>
                  {low && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-[15px] font-semibold text-marron tabular-nums">
                      <AlertTriangle
                        aria-hidden="true"
                        className="shrink-0"
                        size={16}
                      />
                      <span>
                        {formatRestockLabel(
                          item.stockQty,
                          item.minQty,
                          item.unit,
                        )}
                      </span>
                    </p>
                  )}
                </div>

                <div className="grid gap-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 tabular-nums">
                    <p className="text-[16px] font-semibold text-marron">
                      {formatQtyUnit(item.stockQty, item.unit)}
                    </p>
                    <p className="text-[14px] text-marron-claro">
                      Mínimo: {formatQtyUnit(item.minQty, item.unit)}
                    </p>
                  </div>
                  <StockBar minQty={item.minQty} stockQty={item.stockQty} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    aria-expanded={receiptOpen}
                    aria-label={`Registrar ingreso de ${item.name}`}
                    className="px-3 text-[16px]"
                    onClick={() =>
                      setReceiptOpenId(receiptOpen ? null : item.id)
                    }
                    variant="secondary"
                  >
                    {receiptOpen ? "Cerrar" : "Ingresar"}
                  </Button>
                  <Link
                    aria-label={`Ver detalle y movimientos de ${item.name}`}
                    className={buttonClassName("ghost", "px-3 text-[16px]")}
                    href={`/admin/inventario/${item.id}`}
                  >
                    Detalle
                  </Link>
                </div>

                {receiptOpen && (
                  <div className="border-t border-beige pt-3 md:col-span-3">
                    <ReceiptForm
                      onCancel={() => setReceiptOpenId(null)}
                      onSaved={() => {
                        setReceiptOpenId(null);
                        setNotice({
                          id: Date.now(),
                          message: "Cambios guardados",
                        });
                      }}
                      showInlineNotice={false}
                      submitVariant="secondary"
                      supplyId={item.id}
                      supplyName={item.name}
                      unit={item.unit}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
