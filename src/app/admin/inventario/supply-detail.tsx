import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonClassName } from "../../../components/ui/button";
import type { SupplyListItem } from "../../../server/inventory";
import {
  formatMovementDelta,
  formatQtyUnit,
  formatRestockLabel,
  isLowStock,
  MOVEMENT_HISTORY_LIMIT,
  MOVEMENT_KIND_LABELS,
  type MovementKind,
} from "../../../server/inventory/meta";
import { ReceiptForm } from "./receipt-form";
import { StockBar } from "./stock-bar";
import { SupplyForm } from "./supply-form";

export type FormattedMovement = {
  id: number;
  kind: MovementKind;
  deltaQty: number;
  actorUsername: string;
  createdAtLabel: string;
  createdAtIso: string;
};

export function SupplyDetail({
  supply,
  hasMovements,
  movements,
}: {
  supply: SupplyListItem;
  hasMovements: boolean;
  movements: readonly FormattedMovement[];
}) {
  const low = isLowStock(supply.stockQty, supply.minQty);

  return (
    <div className="grid max-w-3xl gap-8 px-5 py-6 md:px-8 md:py-8 lg:px-12">
      <div className="grid gap-3">
        <div>
          <Link
            className={buttonClassName("ghost", "-ml-3 text-[16px]")}
            href="/admin/inventario"
          >
            <ArrowLeft aria-hidden="true" size={20} />
            Volver a inventario
          </Link>
          <h2 className="mt-2 font-serif text-[28px] leading-tight text-marron wrap-anywhere md:text-[32px]">
            {supply.name}
          </h2>
        </div>

        <div className="grid max-w-md gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 tabular-nums">
            <p className="text-[20px] font-semibold text-marron">
              Existencia: {formatQtyUnit(supply.stockQty, supply.unit)}
            </p>
            <p className="text-[15px] text-marron-claro">
              Mínimo: {formatQtyUnit(supply.minQty, supply.unit)}
            </p>
          </div>
          <StockBar minQty={supply.minQty} stockQty={supply.stockQty} />
          {low && (
            <p className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-marron tabular-nums">
              <AlertTriangle
                aria-hidden="true"
                className="shrink-0"
                size={16}
              />
              <span>
                {formatRestockLabel(
                  supply.stockQty,
                  supply.minQty,
                  supply.unit,
                )}
              </span>
            </p>
          )}
        </div>
      </div>

      <section
        aria-labelledby="registrar-ingreso-titulo"
        className="grid gap-4 border-t border-beige pt-6"
      >
        <h3
          className="font-serif text-2xl leading-tight text-marron"
          id="registrar-ingreso-titulo"
        >
          Registrar ingreso
        </h3>
        <ReceiptForm
          submitVariant="primary"
          supplyId={supply.id}
          supplyName={supply.name}
          unit={supply.unit}
        />
      </section>

      <section
        aria-labelledby="datos-insumo-titulo"
        className="grid max-w-2xl gap-4 border-t border-beige pt-6"
      >
        <h3
          className="font-serif text-2xl leading-tight text-marron"
          id="datos-insumo-titulo"
        >
          Datos del insumo
        </h3>
        <SupplyForm
          hasMovements={hasMovements}
          initialValues={{
            name: supply.name,
            unit: supply.unit,
            minQty: String(supply.minQty),
          }}
          mode="edit"
          showCancel={false}
          submitVariant="secondary"
          supplyId={supply.id}
        />
      </section>

      <section
        aria-labelledby="historial-movimientos-titulo"
        className="grid gap-3 border-t border-beige pt-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            className="font-serif text-2xl leading-tight text-marron"
            id="historial-movimientos-titulo"
          >
            Historial de movimientos
          </h3>
          {movements.length === MOVEMENT_HISTORY_LIMIT && (
            <p className="text-[14px] text-marron-claro">
              Últimos {MOVEMENT_HISTORY_LIMIT} movimientos
            </p>
          )}
        </div>

        {movements.length === 0 ? (
          <p className="border-t border-beige py-6 text-[16px] text-marron-claro">
            Todavía no hay movimientos para este insumo. Registra un ingreso
            arriba para sumar stock.
          </p>
        ) : (
          <ul className="border-t border-beige">
            {movements.map((movement) => (
              <li
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 border-b border-beige py-3 sm:grid-cols-[110px_110px_minmax(0,1fr)_auto]"
                key={movement.id}
              >
                <p className="text-[16px] font-semibold text-marron">
                  {MOVEMENT_KIND_LABELS[movement.kind]}
                </p>
                <p className="text-right text-[16px] font-semibold text-marron tabular-nums sm:text-left">
                  {formatMovementDelta(movement.deltaQty, supply.unit)}
                </p>
                <p className="text-[15px] text-marron-claro wrap-anywhere">
                  {movement.actorUsername}
                </p>
                <time
                  className="text-right text-[14px] text-marron-claro tabular-nums"
                  dateTime={movement.createdAtIso}
                >
                  {movement.createdAtLabel}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
