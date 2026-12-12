import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { OfflineNotice } from "../components/offline-notice";
import { siteUrl } from "../server/site/url";
import "./globals.css";

const sourceSans = localFont({
  src: "../../public/fonts/source-sans-3-latin-wght-normal.woff2",
  variable: "--font-source-sans",
  weight: "200 900",
});

const youngSerif = localFont({
  src: "../../public/fonts/young-serif-latin-400-normal.woff2",
  variable: "--font-young-serif",
  weight: "400",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "La Rosinelda",
  icons: "/brand/logo-rosinelda-color.svg",
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es-EC"
      className={`${sourceSans.variable} ${youngSerif.variable}`}
    >
      <body className="bg-blanco font-sans text-marron">
        <OfflineNotice />
        {children}
      </body>
    </html>
  );
}
