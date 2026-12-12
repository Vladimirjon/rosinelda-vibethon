import { BrandLogo } from "../components/brand/logo";

export default function Home() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-4 px-6 py-12 text-center">
      <BrandLogo />
      <h1 className="font-serif text-4xl leading-[1.05] sm:text-5xl">
        La Rosinelda
      </h1>
      <p className="text-[17px] leading-[1.55] text-marron-claro">
        En construcción
      </p>
    </main>
  );
}
