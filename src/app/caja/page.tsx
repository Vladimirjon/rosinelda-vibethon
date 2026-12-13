import { eq } from "drizzle-orm";
import { requireUser } from "../../server/auth";
import { listActiveCatalogProducts } from "../../server/catalog";
import { getDatabase } from "../../server/db/client";
import { settings } from "../../server/db/schema";
import { readCashierToday } from "../../server/invoices";
import { shopHour } from "../../server/invoices/format";
import { readFlavorOfDay } from "../../server/panel";
import { customerBalances, REWARD_POINTS } from "../../server/sales/points";
import { CashierPos } from "./cashier-pos";

export default async function CashierPage() {
  const user = await requireUser();
  const db = await getDatabase();
  const now = new Date();
  const hour = shopHour(now);
  const greeting = `${hour < 12 ? "Buenos días" : "Buenas tardes"}, ${user.username}`;
  const [activeProducts, [config], buyers, today, flavorOfDay] =
    await Promise.all([
      listActiveCatalogProducts(db),
      db
        .select({
          vatBps: settings.vatBps,
          maxFlavorScoops: settings.maxFlavorScoops,
          maxToppings: settings.maxToppings,
          rewardProductId: settings.rewardProductId,
        })
        .from(settings)
        .where(eq(settings.id, 1))
        .limit(1),
      customerBalances(db),
      readCashierToday(db, user.id, now),
      readFlavorOfDay(now, db),
    ]);

  if (!config) {
    throw new Error("Falta la configuración de ventas.");
  }

  const reward = activeProducts.find(
    ({ id, kind }) =>
      id === config.rewardProductId && (kind === "SIMPLE" || kind === "FLAVOR"),
  );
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
      flavorOfDay={flavorOfDay?.name}
      flavors={flavors}
      greeting={greeting}
      today={today}
      reward={reward && { name: reward.name, points: REWARD_POINTS }}
      role={user.role}
      sellableProducts={sellableProducts}
      settings={config}
      toppings={toppings}
    />
  );
}
