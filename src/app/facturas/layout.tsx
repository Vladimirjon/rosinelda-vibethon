import type { ReactNode } from "react";
import { requireUser } from "../../server/auth";

// Antes del esqueleto: sin sesión se redirige de verdad, no con un 200.
export default async function InvoicesLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireUser();
  return children;
}
