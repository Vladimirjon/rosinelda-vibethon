import Image from "next/image";

export function BrandLogo({
  alt = "",
  className = "h-auto w-36",
}: {
  alt?: string;
  className?: string;
}) {
  return (
    <Image
      src="/brand/logo-rosinelda-color.svg"
      alt={alt}
      width={568}
      height={591}
      className={className}
    />
  );
}
