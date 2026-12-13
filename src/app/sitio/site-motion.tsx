"use client";

import { useEffect } from "react";

// Coseno: arranca y frena despacio, sin golpe de velocidad en el medio.
const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/**
 * Movimiento del sitio:
 * 1. Los enlaces internos llegan con un desplazamiento pausado (la duración
 *    crece con la distancia) y la sección de destino se marca al llegar.
 * 2. El puntero mueve apenas las capas de la portada.
 * Con movimiento reducido el salto es inmediato y la marca se mantiene.
 */
export function SiteMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".public-site");
    if (!root) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let marked: HTMLElement | null = null;
    let timer = 0;

    const stop = () => cancelAnimationFrame(frame);

    const arrive = (target: HTMLElement) => {
      // Se anota al llegar: un viaje cancelado no deja una entrada falsa.
      if (location.hash !== `#${target.id}`)
        history.pushState(null, "", `#${target.id}`);
      const place = target.closest<HTMLElement>("section, footer") ?? target;
      marked?.removeAttribute("data-arrived");
      window.clearTimeout(timer);
      marked = place;
      place.setAttribute("data-arrived", "true");
      timer = window.setTimeout(
        () => place.removeAttribute("data-arrived"),
        2200,
      );
      target.focus({ preventScroll: true });
    };

    const travel = (target: HTMLElement, instant: boolean) => {
      stop();
      const margin =
        Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      const goal = () =>
        Math.max(
          0,
          Math.min(
            window.scrollY + target.getBoundingClientRect().top - margin,
            document.documentElement.scrollHeight - window.innerHeight,
          ),
        );
      const from = window.scrollY;
      const distance = Math.abs(goal() - from);
      if (instant || still.matches || distance < 4) {
        window.scrollTo({ top: goal(), behavior: "instant" });
        arrive(target);
        return;
      }
      const duration = Math.min(2000, 750 + distance * 0.35);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        // La meta se vuelve a medir: las fotos que cargan pueden moverla.
        window.scrollTo({
          top: from + (goal() - from) * ease(t),
          behavior: "instant",
        });
        if (t < 1) frame = requestAnimationFrame(step);
        else arrive(target);
      };
      frame = requestAnimationFrame(step);
    };

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey
      )
        return;
      const link = (event.target as Element).closest<HTMLAnchorElement>(
        'a[href^="#"]',
      );
      if (!link || link.classList.contains("skip-link")) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      // Con el teclado (detail 0) la respuesta es inmediata.
      travel(target, event.detail === 0);
    };

    const onPointer = (event: PointerEvent) => {
      if (still.matches || event.pointerType !== "mouse") return;
      root.style.setProperty(
        "--look-x",
        (event.clientX / window.innerWidth - 0.5).toFixed(3),
      );
      root.style.setProperty(
        "--look-y",
        (event.clientY / window.innerHeight - 0.5).toFixed(3),
      );
    };

    root.addEventListener("click", onClick);
    window.addEventListener("pointermove", onPointer, { passive: true });
    // La persona manda: si toca la rueda, la pantalla o una tecla, se detiene.
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    window.addEventListener("popstate", stop);
    return () => {
      stop();
      window.clearTimeout(timer);
      root.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("popstate", stop);
    };
  }, []);
  return null;
}
