import { eq } from "drizzle-orm";
import { requireUser } from "../../server/auth";
import { listActiveCatalogProducts } from "../../server/catalog";
import { getDatabase } from "../../server/db/client";
import { customers, settings } from "../../server/db/schema";
import { readCashierToday } from "../../server/invoices";
import { shopTimeZone } from "../../server/invoices/format";
import { CashierPos } from "./cashier-pos";

export default async function CashierPage() {
  const user = await requireUser();
  const db = await getDatabase();
  const now = new Date();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: shopTimeZone,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const greeting = `${hour < 12 ? "Buenos días" : "Buenas tardes"}, ${user.username}`;
  const [activeProducts, [config], buyers, today] = await Promise.all([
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
    readCashierToday(db, user.id, now),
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
    <CashierPos
      containers={containers}
      customers={buyers}
      flavors={flavors}
      greeting={greeting}
      today={today}
      role={user.role}
      sellableProducts={sellableProducts}
      settings={config}
      toppings={toppings}
    />
  );
}
