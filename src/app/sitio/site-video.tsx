"use client";

import { useEffect, useRef } from "react";

/**
 * Video del producto, sin sonido. Se descarga y se reproduce solo mientras se
 * ve; con movimiento reducido o ahorro de datos queda la foto.
 */
export function SiteVideo({
  src,
  poster,
  className,
}: {
  src: string;
  poster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;
    let visible = false;
    const sync = () => {
      if (visible && !still.matches) void video.play().catch(() => {});
      else video.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    still.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      still.removeEventListener("change", sync);
    };
  }, []);

  return (
    <video
      aria-hidden="true"
      className={className}
      loop
      muted
      playsInline
      poster={poster}
      preload="none"
      ref={ref}
      src={src}
      tabIndex={-1}
    />
  );
}
