import { ChevronDown, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { logout } from "../../app/ingresar/actions";
import { BrandLogo } from "../brand/logo";
import type { StaffRole } from "./nav";

export function PageHeader({
  title,
  role,
  tools,
}: {
  title: string;
  role?: StaffRole;
  tools?: ReactNode;
}) {
  const name = role === "ADMIN" ? "Admin" : "Cajero";
  const area = role === "ADMIN" ? "Administración" : "Caja";

  return (
    <header className="staff-header">
      <BrandLogo
        alt="La Rosinelda"
        className="h-auto w-14 shrink-0 md:hidden"
      />
      <h1 className="min-w-0 flex-1 font-serif text-lg leading-tight md:text-[28px]">
        {title}
      </h1>
      {tools}
      {role && (
        <>
          <button
            className="staff-user staff-press"
            popoverTarget="staff-account"
            type="button"
          >
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-amarillo font-bold"
            >
              {name[0]}
            </span>
            <span className="grid text-left leading-tight">
              <span className="font-semibold">{name}</span>
              <span className="hidden text-sm text-marron-claro min-[400px]:block">
                {area}
              </span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className="shrink-0 max-sm:hidden"
              size={16}
            />
          </button>
          <form
            action={logout}
            className="staff-account"
            id="staff-account"
            popover="auto"
          >
            <button className="staff-logout" type="submit">
              <LogOut aria-hidden="true" size={20} />
              Cerrar sesión
            </button>
          </form>
        </>
      )}
    </header>
  );
}
