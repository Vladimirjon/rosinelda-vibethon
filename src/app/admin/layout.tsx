import type { ReactNode } from "react";
import { requireAdmin } from "../../server/auth";

// La comprobación va en el layout, antes del esqueleto: así la respuesta
// conserva su código (404 o redirección) en vez de salir como 200.
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdmin();
  return children;
}
