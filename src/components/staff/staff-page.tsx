import {
  ChefHat,
  LayoutDashboard,
  LogOut,
  Receipt,
  ShoppingBasket,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "../../app/ingresar/actions";
import { BrandLogo } from "../brand/logo";
import { SkipLink } from "../skip-link";
import { navFor, type StaffPath, type StaffRole } from "./nav";
import { PageHeader } from "./page-header";

const icons = {
  "/caja": ShoppingBasket,
  "/facturas": Receipt,
  "/cocina": ChefHat,
  "/admin": LayoutDashboard,
};

export function StaffPage({
  user,
  path,
  summary,
  action,
  children,
}: {
  user?: { username: string; role: StaffRole };
  path: StaffPath;
  summary?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const role: StaffRole =
    user?.role ?? (path.startsWith("/admin") ? "ADMIN" : "CASHIER");
  const destinations = navFor(role);
  const area = destinations.find(
    ({ href, tabs }) => href === path || tabs?.some((tab) => tab.href === path),
  );
  if (!area)
    throw new Error("La ruta del personal no tiene un destino de menú.");

  return (
    <div className="staff-shell">
      <SkipLink />
      <div className="staff-chrome">
        <div className="staff-brand">
          <BrandLogo alt="La Rosinelda" className="size-10 object-contain" />
        </div>
        <p className="staff-user">
          {user
            ? `${user.username}, ${user.role === "ADMIN" ? "administración" : "caja"}`
            : ""}
        </p>
        <nav aria-label="Áreas del personal" className="staff-nav">
          {destinations.map(({ href, label }) => {
            const Icon = icons[href];
            const current =
              path === href
                ? "page"
                : area.href === href
                  ? "location"
                  : undefined;
            return (
              <Link
                aria-current={current}
                className="staff-destination"
                href={href}
                key={href}
              >
                <span className="staff-icon">
                  <Icon aria-hidden="true" size={24} />
                </span>
                {label}
              </Link>
            );
          })}
        </nav>
        <form action={logout} className="staff-logout-form">
          <button className="staff-logout" type="submit">
            <LogOut aria-hidden="true" size={24} />
            <span>Cerrar sesión</span>
          </button>
        </form>
      </div>
      <main className="min-w-0" id="contenido" tabIndex={-1}>
        <PageHeader
          action={action}
          area={area.href}
          title={area.label}
          user={user}
        />
        {area.tabs && (
          <nav
            aria-label="Administración"
            className="flex flex-wrap gap-x-5 border-b border-beige px-5 text-[17px] md:px-8 lg:px-12"
          >
            {area.tabs.map(({ href, label }) => (
              <Link
                aria-current={path === href ? "page" : undefined}
                className="inline-flex min-h-12 min-w-12 items-center justify-center decoration-2 underline-offset-8 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline"
                href={href}
                key={href}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        {children ?? (
          <div className="grid gap-3 px-5 py-10 md:px-8 md:py-14 lg:px-12">
            <p className="max-w-[35ch] font-serif text-2xl leading-tight md:text-[28px]">
              {summary}
            </p>
            <p className="text-[17px] text-marron-claro">
              Este módulo se está construyendo.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
