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

const defaultFields = ["f1", "f2", "f3", "f4"];

export function FormSkeleton({
  fields = defaultFields,
}: {
  fields?: readonly string[];
}) {
  return (
    <LoadingRegion className="grid max-w-2xl gap-6 px-5 py-6 md:px-8 md:py-8 lg:px-12">
      <div className="grid gap-3">
        <Skeleton className="h-10 w-40 rounded-lg" />
        <Skeleton className="h-9 w-56 rounded" />
      </div>
      <div className="grid gap-5">
        {fields.map((id) => (
          <div className="grid gap-2" key={id}>
            <Skeleton className="h-5 w-32 rounded" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        ))}
        <div className="flex flex-wrap gap-3 pt-2">
          <Skeleton className="h-12 w-32 rounded-lg" />
          <Skeleton className="h-12 w-28 rounded-lg" />
        </div>
      </div>
    </LoadingRegion>
  );
}
