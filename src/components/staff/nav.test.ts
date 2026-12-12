import { describe, expect, it } from "vitest";
import { navFor } from "./nav";

const staffDestinations = [
  { href: "/caja", label: "Caja" },
  { href: "/facturas", label: "Facturas" },
  { href: "/cocina", label: "Cocina" },
];

describe("navFor", () => {
  it("muestra al cajero solo los destinos de operación", () => {
    expect(navFor("CASHIER")).toEqual(staffDestinations);
  });

  it("añade Administración y sus pestañas al menú del administrador", () => {
    expect(navFor("ADMIN")).toEqual([
      ...staffDestinations,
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
    ]);
  });
});
