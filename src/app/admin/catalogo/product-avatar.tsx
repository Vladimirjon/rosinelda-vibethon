import Image from "next/image";
import { hasProductImage, productInitial } from "../../../server/catalog/meta";

export function ProductAvatar({
  imageUrl,
  name,
}: {
  imageUrl: string;
  name: string;
}) {
  if (hasProductImage(imageUrl)) {
    return (
      <div className="size-14 shrink-0 overflow-hidden rounded-full bg-beige">
        <Image
          alt={name}
          className="size-14 object-cover"
          height={56}
          src={imageUrl}
          width={56}
        />
      </div>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="grid size-14 shrink-0 place-items-center rounded-full bg-beige font-serif text-2xl leading-none text-marron"
    >
      {productInitial(name)}
    </span>
  );
}
