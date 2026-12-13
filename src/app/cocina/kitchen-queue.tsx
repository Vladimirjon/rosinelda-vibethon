"use client";

import { ChefHat, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import { LoadingRegion, Skeleton } from "../../components/ui/skeleton";
import { formatFolio } from "../../server/invoices/format";
import type { KitchenOrder } from "../../server/sales/kitchen";
import { advanceOrder } from "./actions";

type Snapshot = { orders: KitchenOrder[]; checkedAt: number };

const grid = "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

export function KitchenQueue() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [unavailable, setUnavailable] = useState(false);
  const [notice, setNotice] = useState("");
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async (replace = false) => {
    if (document.hidden || !navigator.onLine) return;
    if (replace) request.current?.abort();
    else if (request.current) return;

    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await fetch("/cocina/cola", {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        window.location.replace("/ingresar");
        return;
      }
      if (!response.ok) throw new Error("No se pudo consultar la cola.");
      const latest: Snapshot = await response.json();
      if (controller.signal.aborted) return;
      setSnapshot(latest);
      setUnavailable(false);
    } catch {
      if (!controller.signal.aborted) setUnavailable(true);
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, []);

  useEffect(() => {
    function stopRequest() {
      request.current?.abort();
      request.current = null;
    }
    function resume() {
      void refresh(true);
    }
    function onVisibilityChange() {
      if (document.hidden) stopRequest();
      else resume();
    }
    function onOffline() {
      stopRequest();
      setUnavailable(true);
    }

    resume();
    const timer = window.setInterval(() => void refresh(), 5000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", resume);
    window.addEventListener("offline", onOffline);
    return () => {
      stopRequest();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", onOffline);
    };
  }, [refresh]);

  async function advance(order: KitchenOrder) {
    setNotice("");
    const folio = formatFolio(order.folio);
    try {
      const changed = await advanceOrder(order.id, order.state);
      if (!changed) {
        setNotice(`La factura ${folio} ya cambió de estado o fue anulada.`);
      } else {
        setNotice(
          order.state === "PREPARING"
            ? `Pedido ${folio} listo.`
            : `Pedido ${folio} entregado.`,
        );
        setSnapshot(
          (current) =>
            current && {
              ...current,
              orders: current.orders.flatMap((entry) => {
                if (entry.id !== order.id || entry.state !== order.state)
                  return [entry];
                return order.state === "PREPARING"
                  ? [{ ...entry, state: "READY" }]
                  : [];
              }),
            },
        );
      }
    } catch {
      setNotice(`No se pudo confirmar el cambio de la factura ${folio}.`);
    }
    await refresh(true);
  }

  return (
    <section
      aria-label="Cola de cocina"
      className="grid gap-4 px-4 pt-4 pb-24 md:px-6 md:pb-8"
    >
      {unavailable && (
        <div
          className="flex items-center gap-3 rounded-lg border border-beige bg-beige/25 px-4 py-3 text-lg font-semibold"
          role="alert"
        >
          <WifiOff aria-hidden="true" className="shrink-0" size={22} />
          <p>
            {snapshot
              ? "Sin conexión con cocina. Se muestran los últimos pedidos recibidos."
              : "Sin conexión con cocina. Volveremos a intentar en unos segundos."}
          </p>
        </div>
      )}
      <div
        aria-atomic="true"
        aria-live="polite"
        className="sticky top-(--staff-header-height) z-4 empty:sr-only"
      >
        {notice && (
          <p className="rounded-lg border border-beige bg-blanco px-4 py-3 text-lg font-semibold">
            {notice}
          </p>
        )}
      </div>
      {!snapshot && !unavailable && <QueueSkeleton />}
      {snapshot?.orders.length === 0 && (
        <div className="grid justify-items-center gap-2 rounded-xl border border-beige px-5 py-14 text-center">
          <ChefHat aria-hidden="true" size={36} strokeWidth={1.5} />
          <h2 className="font-serif text-2xl">No hay pedidos pendientes</h2>
          <p className="max-w-sm text-lg text-marron-claro">
            {unavailable
              ? "La última actualización no tenía pedidos pendientes."
              : "Las ventas que requieren preparación aparecerán aquí."}
          </p>
        </div>
      )}
      {snapshot && snapshot.orders.length > 0 && (
        <ol aria-label="Pedidos del más antiguo al más nuevo" className={grid}>
          {snapshot.orders.map((order) => (
            <KitchenTicket
              checkedAt={snapshot.checkedAt}
              key={order.id}
              onAdvance={advance}
              order={order}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function QueueSkeleton() {
  return (
    <LoadingRegion className={grid}>
      {["primero", "segundo", "tercero"].map((ticket) => (
        <div
          className="grid gap-4 rounded-xl border border-beige p-4"
          key={ticket}
        >
          <Skeleton className="h-8 w-40 rounded" />
          <Skeleton className="h-6 w-32 rounded" />
          <Skeleton className="h-12 rounded-lg" />
        </div>
      ))}
    </LoadingRegion>
  );
}

function formatWait(issuedAt: number, checkedAt: number) {
  const seconds = Math.max(0, Math.floor((checkedAt - issuedAt) / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes >= 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return minutes > 0 ? `${minutes} min` : `${seconds} s`;
}

function KitchenTicket({
  checkedAt,
  onAdvance,
  order,
}: {
  checkedAt: number;
  onAdvance: (order: KitchenOrder) => Promise<void>;
  order: KitchenOrder;
}) {
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const preparing = order.state === "PREPARING";
  const folio = formatFolio(order.folio);
  const action = preparing ? "Listo" : "Entregado";

  async function handleAdvance() {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      await onAdvance(order);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <li className="flex min-w-0 flex-col rounded-xl border border-beige">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-t-xl border-b border-beige bg-beige/20 px-4 py-3">
        <h2 className="font-serif text-xl tabular-nums">Factura {folio}</h2>
        <p className="text-base font-semibold whitespace-nowrap text-marron-claro tabular-nums">
          Hace {formatWait(order.issuedAt, checkedAt)}
        </p>
      </header>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="text-base font-semibold text-marron-claro">
          {preparing ? "En preparación" : "Listo para entregar"}
        </p>
        <ul className="grid gap-3">
          {order.items.map((item) => (
            <li
              className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2"
              key={item.id}
            >
              <span className="text-xl font-bold tabular-nums">
                {item.qty} ×
              </span>
              <div className="wrap-anywhere">
                <p className="text-xl leading-snug font-semibold">
                  {item.name}
                </p>
                {item.options.length > 0 && (
                  <p className="text-lg leading-snug text-marron-claro">
                    {item.qty > 1 && "Por unidad: "}
                    {item.options
                      .map((option) => `${option.qty} × ${option.name}`)
                      .join(", ")}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        <Button
          aria-busy={saving}
          aria-disabled={saving}
          aria-label={`${action}, factura ${folio}`}
          className="mt-auto w-full aria-disabled:cursor-wait aria-disabled:bg-beige"
          onClick={handleAdvance}
          variant="accent"
        >
          {saving ? "Guardando…" : action}
        </Button>
      </div>
    </li>
  );
}
