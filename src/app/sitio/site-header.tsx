"use client";

import { BookOpen, IceCreamCone, MapPin, TicketPercent } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLogo } from "../../components/brand/logo";

const icons = {
  carta: BookOpen,
  armar: IceCreamCone,
  promociones: TicketPercent,
  contacto: MapPin,
};

export type SiteNavItem = { id: keyof typeof icons; label: string };

/**
 * En computador, el logo al centro y los enlaces a los lados. En el teléfono
 * la navegación va abajo, con iconos. Siempre marca la sección que se ve.
 */
export function SiteHeader({
  name,
  items,
}: {
  name: string;
  items: SiteNavItem[];
}) {
  const [active, setActive] = useState<string>();
  const ids = items.map(({ id }) => id).join(" ");

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = window.innerHeight * 0.45;
      const atEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      let current: string | undefined;
      for (const id of ids.split(" ")) {
        const place = document.getElementById(id)?.closest("section, footer");
        if (!place) continue;
        const { top, bottom } = place.getBoundingClientRect();
        if (
          (top <= line && bottom > line) ||
          (atEnd && top < window.innerHeight)
        )
          current = id;
      }
      setActive(current);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [ids]);

  const middle = Math.ceil(items.length / 2);
  return (
    <header className="site-bar">
      <Link aria-label={`${name}, inicio`} className="site-logo" href="/">
        <BrandLogo className="h-full w-auto" />
      </Link>
      <nav aria-label="Sitio público" className="site-nav">
        {[items.slice(0, middle), items.slice(middle)].map((side) => (
          <div className="site-nav-side" key={side[0]?.id ?? "vacio"}>
            {side.map(({ id, label }) => {
              const Icon = icons[id];
              return (
                <a
                  aria-current={active === id ? "location" : undefined}
                  href={`#${id}`}
                  key={id}
                >
                  <Icon aria-hidden="true" size={22} strokeWidth={1.75} />
                  <span className="mark">{label}</span>
                </a>
              );
            })}
          </div>
        ))}
      </nav>
    </header>
  );
}
