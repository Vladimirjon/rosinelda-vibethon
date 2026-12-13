"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "./button";

export function StatusNotice({
  message,
  tone = "success",
  autoDismissMs,
  onDismiss,
}: {
  message: string;
  tone?: "success" | "warning";
  autoDismissMs?: number;
  onDismiss?: () => void;
}) {
  const [visible, setVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const isWarning = tone === "warning";
  const toast = !isWarning && Boolean(autoDismissMs);
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!toast) return;
    const frame = window.requestAnimationFrame(() => setAnnouncement(message));
    return () => window.cancelAnimationFrame(frame);
  }, [message, toast]);

  useEffect(() => {
    if (!visible || !autoDismissMs || paused) return;
    const timer = window.setTimeout(() => setVisible(false), autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [visible, autoDismissMs, paused]);

  useEffect(() => {
    if (visible) return;
    const timer = window.setTimeout(
      () => dismissRef.current?.(),
      toast ? 220 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [visible, toast]);

  if (!visible && !toast) return null;
  const Icon = isWarning ? AlertCircle : CheckCircle2;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: solo pausa el cierre del aviso, no es una acción
    <div
      className={toast ? "staff-toast" : undefined}
      data-visible={visible}
      inert={!visible}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setPaused(false);
      }}
      onFocus={() => setPaused(true)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {toast && (
        <p aria-live="polite" aria-atomic="true" className="sr-only">
          {announcement}
        </p>
      )}
      <div
        className={`flex items-center justify-between gap-3 rounded-lg border border-beige px-4 py-2 text-base font-semibold text-marron ${isWarning ? "bg-amarillo" : "bg-blanco"}`}
        role={isWarning ? "alert" : toast ? undefined : "status"}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Icon aria-hidden="true" className="shrink-0" size={20} />
          <p>{message}</p>
        </div>
        <Button
          aria-label="Cerrar aviso"
          className="size-12 shrink-0 px-0"
          onClick={() => setVisible(false)}
          variant="ghost"
        >
          <X aria-hidden="true" size={20} />
        </Button>
      </div>
    </div>
  );
}
