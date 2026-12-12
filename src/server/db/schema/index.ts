import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  type SQLiteColumn,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const restrict = { onDelete: "restrict", onUpdate: "restrict" } as const;

function trimmed(column: SQLiteColumn) {
  return sql`trim(${column}, char(9, 10, 11, 12, 13, 32))`;
}

function hasText(column: SQLiteColumn) {
  return sql`length(${trimmed(column)}) > 0`;
}

function isInteger(column: SQLiteColumn) {
  return sql`typeof(${column}) = 'integer'`;
}

function atLeast(column: SQLiteColumn, minimum: 0 | 1) {
  return sql`${isInteger(column)} and ${column} >= ${sql.raw(String(minimum))}`;
}

function vatRate(column: SQLiteColumn) {
  return sql`${atLeast(column, 0)} and ${column} <= 10000`;
}

function isUuid(column: SQLiteColumn) {
  return sql`length(${column}) = 36
    and substr(${column}, 9, 1) = '-'
    and substr(${column}, 14, 1) = '-'
    and substr(${column}, 19, 1) = '-'
    and substr(${column}, 24, 1) = '-'
    and length(replace(${column}, '-', '')) = 32
    and replace(${column}, '-', '') not glob '*[^0-9a-f]*'`;
}

export const users = sqliteTable(
  "users",
  {
    id: integer().primaryKey(),
    username: text().notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text({ enum: ["ADMIN", "CASHIER"] }).notNull(),
    active: integer({ mode: "boolean" }).notNull(),
  },
  (t) => [
    check(
      "users_username",
      sql`${hasText(t.username)} and ${t.username} = lower(${trimmed(t.username)})`,
    ),
    check("users_role", sql`${t.role} in ('ADMIN', 'CASHIER')`),
    check("users_active", sql`${t.active} in (0, 1)`),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey().notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, restrict),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("sessions_expires_at", isInteger(t.expiresAt)),
    index("sessions_user_idx").on(t.userId),
    index("sessions_expires_idx").on(t.expiresAt),
  ],
);

export const categories = sqliteTable("categories", {
  id: integer().primaryKey(),
  name: text().notNull().unique(),
});

export const products = sqliteTable(
  "products",
  {
    id: integer().primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, restrict),
    name: text().notNull(),
    kind: text({
      enum: ["SIMPLE", "BUILDER", "CONE", "CUP", "FLAVOR", "TOPPING"],
    }).notNull(),
    priceCents: integer("price_cents").notNull(),
    imageUrl: text("image_url").notNull(),
    active: integer({ mode: "boolean" }).notNull(),
    needsKitchen: integer("needs_kitchen", { mode: "boolean" }).notNull(),
  },
  (t) => [
    check(
      "products_kind",
      sql`${t.kind} in ('SIMPLE', 'BUILDER', 'CONE', 'CUP', 'FLAVOR', 'TOPPING')`,
    ),
    check("products_price", atLeast(t.priceCents, 0)),
    check("products_active", sql`${t.active} in (0, 1)`),
    check("products_needs_kitchen", sql`${t.needsKitchen} in (0, 1)`),
    index("products_active_category_idx").on(t.active, t.categoryId),
  ],
);

export const supplies = sqliteTable(
  "supplies",
  {
    id: integer().primaryKey(),
    name: text().notNull().unique(),
    unit: text({ enum: ["G", "ML", "UNIT"] }).notNull(),
    stockQty: integer("stock_qty").notNull(),
    minQty: integer("min_qty").notNull(),
  },
  (t) => [
    check("supplies_unit", sql`${t.unit} in ('G', 'ML', 'UNIT')`),
    check("supplies_stock_qty", atLeast(t.stockQty, 0)),
    check("supplies_min_qty", atLeast(t.minQty, 0)),
  ],
);

export const recipeItems = sqliteTable(
  "recipe_items",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, restrict),
    supplyId: integer("supply_id")
      .notNull()
      .references(() => supplies.id, restrict),
    qty: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.supplyId] }),
    check("recipe_items_qty", atLeast(t.qty, 1)),
    index("recipe_items_supply_idx").on(t.supplyId),
  ],
);

export const customers = sqliteTable("customers", {
  id: integer().primaryKey(),
  demoCode: text("demo_code").notNull().unique(),
  displayName: text("display_name").notNull(),
  demoDocument: text("demo_document"),
});

export const orders = sqliteTable(
  "orders",
  {
    id: text().primaryKey().notNull(),
    cashierId: integer("cashier_id")
      .notNull()
      .references(() => users.id, restrict),
    customerId: integer("customer_id").references(() => customers.id, restrict),
    revision: integer().notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    kitchenState: text("kitchen_state", {
      enum: ["PREPARING", "READY", "DELIVERED"],
    }),
  },
  (t) => [
    check("orders_id", isUuid(t.id)),
    check("orders_revision", atLeast(t.revision, 0)),
    check("orders_created_at", isInteger(t.createdAt)),
    check(
      "orders_kitchen_state",
      sql`${t.kitchenState} in ('PREPARING', 'READY', 'DELIVERED')`,
    ),
    index("orders_customer_idx").on(t.customerId, t.id),
    index("orders_kitchen_idx").on(t.kitchenState, t.createdAt),
  ],
);

export const stockMovements = sqliteTable(
  "stock_movements",
  {
    id: integer().primaryKey(),
    supplyId: integer("supply_id")
      .notNull()
      .references(() => supplies.id, restrict),
    orderId: text("order_id").references(() => orders.id, restrict),
    actorId: integer("actor_id")
      .notNull()
      .references(() => users.id, restrict),
    kind: text({ enum: ["RECEIPT", "SALE", "VOID"] }).notNull(),
    deltaQty: integer("delta_qty").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check(
      "stock_movements_delta_order",
      sql`${isInteger(t.deltaQty)} and (
      (${t.kind} = 'RECEIPT' and ${t.deltaQty} > 0 and ${t.orderId} is null)
      or (${t.kind} = 'SALE' and ${t.deltaQty} < 0 and ${t.orderId} is not null)
      or (${t.kind} = 'VOID' and ${t.deltaQty} > 0 and ${t.orderId} is not null)
    )`,
    ),
    check("stock_movements_created_at", isInteger(t.createdAt)),
    uniqueIndex("stock_movements_order_supply_kind_uq")
      .on(t.orderId, t.supplyId, t.kind)
      .where(sql`${t.kind} in ('SALE', 'VOID')`),
    index("stock_movements_supply_created_idx").on(t.supplyId, t.createdAt),
  ],
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: integer().primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, restrict),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, restrict),
    qty: integer().notNull(),
    nameSnapshot: text("name_snapshot"),
    priceCentsSnapshot: integer("price_cents_snapshot"),
    discountCents: integer("discount_cents").notNull(),
    isReward: integer("is_reward", { mode: "boolean" }).notNull(),
  },
  (t) => [
    check("order_items_qty", atLeast(t.qty, 1)),
    check(
      "order_items_snapshot",
      sql`(${t.nameSnapshot} is null) = (${t.priceCentsSnapshot} is null)
        and (${t.nameSnapshot} is null or ${hasText(t.nameSnapshot)})`,
    ),
    check(
      "order_items_price",
      sql`${t.priceCentsSnapshot} is null or ${atLeast(t.priceCentsSnapshot, 0)}`,
    ),
    check("order_items_discount", atLeast(t.discountCents, 0)),
    check(
      "order_items_reward",
      sql`${t.isReward} = 0 or (${t.isReward} = 1 and ${t.qty} = 1)`,
    ),
    uniqueIndex("order_items_reward_order_uq")
      .on(t.orderId)
      .where(sql`${t.isReward} = 1`),
    index("order_items_order_idx").on(t.orderId, t.id),
  ],
);

export const orderItemOptions = sqliteTable(
  "order_item_options",
  {
    orderItemId: integer("order_item_id")
      .notNull()
      .references(() => orderItems.id, restrict),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, restrict),
    qtyPerUnit: integer("qty_per_unit").notNull(),
    nameSnapshot: text("name_snapshot"),
    priceCentsSnapshot: integer("price_cents_snapshot"),
  },
  (t) => [
    primaryKey({ columns: [t.orderItemId, t.productId] }),
    check("order_item_options_qty", atLeast(t.qtyPerUnit, 1)),
    check(
      "order_item_options_snapshot",
      sql`(${t.nameSnapshot} is null) = (${t.priceCentsSnapshot} is null)
        and (${t.nameSnapshot} is null or ${hasText(t.nameSnapshot)})`,
    ),
    check(
      "order_item_options_price",
      sql`${t.priceCentsSnapshot} is null or ${atLeast(t.priceCentsSnapshot, 0)}`,
    ),
  ],
);

export const payments = sqliteTable(
  "payments",
  {
    id: text().primaryKey().notNull(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, restrict),
    actorId: integer("actor_id")
      .notNull()
      .references(() => users.id, restrict),
    requestHash: text("request_hash").notNull(),
    method: text({ enum: ["CASH", "CARD", "TRANSFER", "REWARD"] }).notNull(),
    status: text({ enum: ["APPROVED", "REJECTED"] }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    cashReceivedCents: integer("cash_received_cents"),
    transferDemoRef: text("transfer_demo_ref"),
    rejectionCode: text("rejection_code"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("payments_id", isUuid(t.id)),
    check("payments_request_hash", hasText(t.requestHash)),
    check(
      "payments_method",
      sql`${t.method} in ('CASH', 'CARD', 'TRANSFER', 'REWARD')`,
    ),
    check("payments_amount", atLeast(t.amountCents, 0)),
    check(
      "payments_cash",
      sql`(
      ${t.cashReceivedCents} is null or (${t.method} = 'CASH' and ${atLeast(t.cashReceivedCents, 0)})
    ) and (
      ${t.method} <> 'CASH' or ${t.status} <> 'APPROVED'
      or (${t.cashReceivedCents} is not null and ${t.cashReceivedCents} >= ${t.amountCents})
    )`,
    ),
    check(
      "payments_transfer",
      sql`(
      ${t.transferDemoRef} is null or (${t.method} = 'TRANSFER' and ${hasText(t.transferDemoRef)})
    ) and (
      ${t.method} <> 'TRANSFER' or ${t.status} <> 'APPROVED' or ${t.transferDemoRef} is not null
    )`,
    ),
    check(
      "payments_status",
      sql`(
      ${t.status} = 'APPROVED' and ${t.rejectionCode} is null
    ) or (
      ${t.status} = 'REJECTED' and ${t.rejectionCode} is not null and ${hasText(t.rejectionCode)}
    )`,
    ),
    check(
      "payments_reward",
      sql`${t.method} <> 'REWARD' or (${t.amountCents} = 0 and ${t.status} = 'APPROVED')`,
    ),
    check("payments_created_at", isInteger(t.createdAt)),
    unique("payments_order_id_uq").on(t.orderId, t.id),
    uniqueIndex("payments_approved_order_uq")
      .on(t.orderId)
      .where(sql`${t.status} = 'APPROVED'`),
    index("payments_order_created_idx").on(t.orderId, t.createdAt),
  ],
);

export const invoices = sqliteTable(
  "invoices",
  {
    number: integer().primaryKey(),
    orderId: text("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, restrict),
    paymentId: text("payment_id").notNull(),
    issuedAt: integer("issued_at", { mode: "timestamp_ms" }).notNull(),
    issuerName: text("issuer_name").notNull(),
    issuerDemoRuc: text("issuer_demo_ruc").notNull(),
    buyerName: text("buyer_name").notNull(),
    buyerDemoDocument: text("buyer_demo_document"),
    vatBps: integer("vat_bps").notNull(),
    discountCents: integer("discount_cents").notNull(),
    subtotalCents: integer("subtotal_cents").notNull(),
    vatCents: integer("vat_cents").notNull(),
    totalCents: integer("total_cents").notNull(),
    pointsDelta: integer("points_delta").notNull(),
    qrToken: text("qr_token").notNull().unique(),
    voidAt: integer("void_at", { mode: "timestamp_ms" }),
    voidBy: integer("void_by").references(() => users.id, restrict),
    voidReason: text("void_reason"),
  },
  (t) => [
    foreignKey({
      name: "invoices_order_payment_fk",
      columns: [t.orderId, t.paymentId],
      foreignColumns: [payments.orderId, payments.id],
    })
      .onDelete("restrict")
      .onUpdate("restrict"),
    check("invoices_number", sql`${t.number} > 0`),
    check("invoices_issued_at", isInteger(t.issuedAt)),
    check("invoices_issuer_name", hasText(t.issuerName)),
    check("invoices_issuer_demo_ruc", hasText(t.issuerDemoRuc)),
    check("invoices_buyer_name", hasText(t.buyerName)),
    check(
      "invoices_buyer_demo_document",
      sql`${t.buyerDemoDocument} is null or ${hasText(t.buyerDemoDocument)}`,
    ),
    check("invoices_qr_token", hasText(t.qrToken)),
    check("invoices_vat_bps", vatRate(t.vatBps)),
    check("invoices_discount", atLeast(t.discountCents, 0)),
    check("invoices_subtotal", atLeast(t.subtotalCents, 0)),
    check("invoices_vat", atLeast(t.vatCents, 0)),
    check(
      "invoices_total",
      sql`${atLeast(t.totalCents, 0)} and ${t.subtotalCents} + ${t.vatCents} = ${t.totalCents}`,
    ),
    check("invoices_points", sql`${t.pointsDelta} in (-10, 0, 1)`),
    check(
      "invoices_void",
      sql`(
      ${t.voidAt} is null and ${t.voidBy} is null and ${t.voidReason} is null
    ) or (
      ${isInteger(t.voidAt)} and ${t.voidBy} is not null and ${t.voidReason} is not null
      and ${hasText(t.voidReason)}
    )`,
    ),
    index("invoices_void_issued_idx").on(t.voidAt, t.issuedAt),
  ],
);

export const invoiceCounter = sqliteTable(
  "invoice_counter",
  {
    id: integer().primaryKey(),
    lastNumber: integer("last_number").notNull(),
  },
  (t) => [
    check("invoice_counter_id", sql`${t.id} = 1`),
    check("invoice_counter_last_number", atLeast(t.lastNumber, 0)),
  ],
);

export const promotions = sqliteTable(
  "promotions",
  {
    id: integer().primaryKey(),
    title: text().notNull(),
    body: text().notNull(),
    imageUrl: text("image_url"),
    active: integer({ mode: "boolean" }).notNull(),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    check("promotions_active", sql`${t.active} in (0, 1)`),
    check(
      "promotions_starts_at",
      sql`${t.startsAt} is null or ${isInteger(t.startsAt)}`,
    ),
    check(
      "promotions_ends_at",
      sql`${t.endsAt} is null or (${isInteger(t.endsAt)} and (${t.startsAt} is null or ${t.endsAt} > ${t.startsAt}))`,
    ),
    index("promotions_active_starts_idx").on(t.active, t.startsAt),
  ],
);

export const settings = sqliteTable(
  "settings",
  {
    id: integer().primaryKey(),
    vatBps: integer("vat_bps").notNull(),
    shopName: text("shop_name").notNull(),
    demoRuc: text("demo_ruc").notNull(),
    about: text().notNull(),
    contactText: text("contact_text").notNull(),
    maxFlavorScoops: integer("max_flavor_scoops").notNull(),
    maxToppings: integer("max_toppings").notNull(),
    rewardProductId: integer("reward_product_id").references(
      () => products.id,
      restrict,
    ),
  },
  (t) => [
    check("settings_id", sql`${t.id} = 1`),
    check("settings_vat_bps", vatRate(t.vatBps)),
    check("settings_max_flavor_scoops", atLeast(t.maxFlavorScoops, 1)),
    check("settings_max_toppings", atLeast(t.maxToppings, 0)),
  ],
);
