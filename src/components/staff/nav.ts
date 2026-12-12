import type { users } from "../../server/db/schema";

export type StaffRole = (typeof users.$inferSelect)["role"];
export type StaffArea = "/caja" | "/facturas" | "/cocina" | "/admin";
type AdminPath =
  | "/admin"
  | "/admin/catalogo"
  | "/admin/inventario"
  | "/admin/sitio";
export type StaffPath = StaffArea | AdminPath;

const destinations: ReadonlyArray<{
  href: StaffArea;
  label: string;
  tabs?: ReadonlyArray<{ href: AdminPath; label: string }>;
}> = [
  { href: "/caja", label: "Caja" },
  { href: "/facturas", label: "Facturas" },
  { href: "/cocina", label: "Cocina" },
  {
    href: "/admin",
    label: "Administración",
    tabs: [
      { href: "/admin", label: "Panel" },
      { href: "/admin/catalogo", label: "Catálogo" },
      { href: "/admin/inventario", label: "Inventario" },
      { href: "/admin/sitio", label: "Sitio" },
    ],
  },
];

export function navFor(role: StaffRole) {
  return destinations.filter(
    ({ href }) => role === "ADMIN" || href !== "/admin",
  );
}
