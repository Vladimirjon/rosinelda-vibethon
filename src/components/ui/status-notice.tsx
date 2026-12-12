"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !autoDismissMs) return;

    const pause = () => setPaused(true);
    const resume = () => setPaused(false);
    node.addEventListener("mouseenter", pause);
    node.addEventListener("mouseleave", resume);
    node.addEventListener("focusin", pause);
    node.addEventListener("focusout", resume);
    return () => {
      node.removeEventListener("mouseenter", pause);
      node.removeEventListener("mouseleave", resume);
      node.removeEventListener("focusin", pause);
      node.removeEventListener("focusout", resume);
    };
  }, [autoDismissMs]);

  useEffect(() => {
    if (!visible || !autoDismissMs || paused) return;
    const timer = window.setTimeout(() => {
      setVisible(false);
      onDismiss?.();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [visible, autoDismissMs, paused, onDismiss]);

  if (!visible) return null;

  const isWarning = tone === "warning";
  const Icon = isWarning ? AlertCircle : CheckCircle2;

  return (
    <div
      aria-live={isWarning ? "assertive" : "polite"}
      className={`flex items-center justify-between gap-3 rounded-lg px-4 py-2 text-[16px] font-semibold text-marron ${
        isWarning ? "bg-amarillo" : "bg-celeste"
      }`}
      ref={containerRef}
      role={isWarning ? "alert" : "status"}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon aria-hidden="true" className="shrink-0" size={20} />
        <p className="min-w-0">{message}</p>
      </div>
      <button
        aria-label="Cerrar aviso"
        className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-lg text-marron hover:underline"
        onClick={() => {
          setVisible(false);
          onDismiss?.();
        }}
        type="button"
      >
        <X aria-hidden="true" size={20} />
      </button>
    </div>
  );
}
