import { eq } from "drizzle-orm";
import { StaffPage } from "../../components/staff/staff-page";
import { requireUser } from "../../server/auth";
import { listActiveCatalogProducts } from "../../server/catalog";
import { getDatabase } from "../../server/db/client";
import { customers, settings } from "../../server/db/schema";
import { CashierPos } from "./cashier-pos";

export default async function CashierPage() {
  const user = await requireUser();
  const db = await getDatabase();
  const [activeProducts, [config], buyers] = await Promise.all([
    listActiveCatalogProducts(db),
    db
      .select({
        vatBps: settings.vatBps,
        maxFlavorScoops: settings.maxFlavorScoops,
        maxToppings: settings.maxToppings,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1),
    db
      .select({ id: customers.id, name: customers.displayName })
      .from(customers)
      .orderBy(customers.displayName),
  ]);

  if (!config) {
    throw new Error("Falta la configuración de ventas.");
  }

  const sellableProducts = activeProducts.filter(
    (product) => product.kind === "SIMPLE" || product.kind === "BUILDER",
  );
  const containers = activeProducts.filter(
    (product) => product.kind === "CONE" || product.kind === "CUP",
  );
  const flavors = activeProducts.filter((product) => product.kind === "FLAVOR");
  const toppings = activeProducts.filter(
    (product) => product.kind === "TOPPING",
  );

  return (
    <StaffPage path="/caja" user={user}>
      <CashierPos
        containers={containers}
        customers={buyers}
        flavors={flavors}
        sellableProducts={sellableProducts}
        settings={config}
        toppings={toppings}
      />
    </StaffPage>
  );
}
