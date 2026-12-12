"use client";

import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("online", onStoreChange);
  window.addEventListener("offline", onStoreChange);
  return () => {
    window.removeEventListener("online", onStoreChange);
    window.removeEventListener("offline", onStoreChange);
  };
}

function getSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

export function OfflineNotice() {
  const online = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  if (online) return null;

  return (
    <div
      aria-live="assertive"
      className="sticky top-0 z-30 flex min-h-12 items-center justify-center gap-2.5 border-b border-marron/20 bg-amarillo px-4 py-2 text-[15px] font-semibold text-marron print:hidden"
      role="alert"
    >
      <WifiOff aria-hidden="true" className="shrink-0" size={20} />
      <p>Sin conexión. Lo que hagas ahora no se guarda.</p>
    </div>
  );
}
