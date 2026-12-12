import type { ReactNode } from "react";

const tones = {
  beige: "bg-beige/60",
  marron: "bg-marron/15",
  blanco: "bg-blanco/60",
} as const;

export function Skeleton({
  className,
  tone = "beige",
}: {
  className: string;
  tone?: keyof typeof tones;
}) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse motion-reduce:animate-none ${tones[tone]} ${className}`}
    />
  );
}

export function LoadingRegion({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div aria-busy="true" className={className} role="status">
      <span className="sr-only">Cargando</span>
      {children}
    </div>
  );
}
