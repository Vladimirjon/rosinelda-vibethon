import type { ReactNode } from "react";
import type { StaffArea, StaffRole } from "./nav";

const backgrounds = {
  "/caja": "bg-amarillo",
  "/facturas": "border-b-4 border-beige bg-blanco",
  "/cocina": "bg-celeste",
  "/admin": "bg-beige",
};

export function PageHeader({
  area,
  title,
  user,
  action,
}: {
  area: StaffArea;
  title: string;
  user?: { username: string; role: StaffRole };
  action?: ReactNode;
}) {
  return (
    <header
      className={`flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-5 py-7 md:px-8 md:py-9 lg:px-12 ${backgrounds[area]}`}
    >
      <h1 className="min-w-0 font-serif text-[30px] leading-[1.05] md:text-[40px]">
        {title}
      </h1>
      {user && (
        <p className="min-w-0 text-[17px] wrap-anywhere max-md:hidden">
          {user.username}, {user.role === "ADMIN" ? "administración" : "caja"}
        </p>
      )}
      {action}
    </header>
  );
}
