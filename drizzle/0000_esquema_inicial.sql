CREATE TABLE `categories` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_unique` ON `categories` (`name`);--> statement-breakpoint
CREATE TABLE `customers` (
	`id` integer PRIMARY KEY NOT NULL,
	`demo_code` text NOT NULL,
	`display_name` text NOT NULL,
	`demo_document` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customers_demo_code_unique` ON `customers` (`demo_code`);--> statement-breakpoint
CREATE TABLE `invoice_counter` (
	`id` integer PRIMARY KEY NOT NULL,
	`last_number` integer NOT NULL,
	CONSTRAINT "invoice_counter_id" CHECK("invoice_counter"."id" = 1),
	CONSTRAINT "invoice_counter_last_number" CHECK(typeof("invoice_counter"."last_number") = 'integer' and "invoice_counter"."last_number" >= 0)
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`number` integer PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`payment_id` text NOT NULL,
	`issued_at` integer NOT NULL,
	`issuer_name` text NOT NULL,
	`issuer_demo_ruc` text NOT NULL,
	`buyer_name` text NOT NULL,
	`buyer_demo_document` text,
	`vat_bps` integer NOT NULL,
	`discount_cents` integer NOT NULL,
	`subtotal_cents` integer NOT NULL,
	`vat_cents` integer NOT NULL,
	`total_cents` integer NOT NULL,
	`points_delta` integer NOT NULL,
	`qr_token` text NOT NULL,
	`void_at` integer,
	`void_by` integer,
	`void_reason` text,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`void_by`) REFERENCES `users`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`order_id`,`payment_id`) REFERENCES `payments`(`order_id`,`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "invoices_number" CHECK("invoices"."number" > 0),
	CONSTRAINT "invoices_issued_at" CHECK(typeof("invoices"."issued_at") = 'integer'),
	CONSTRAINT "invoices_issuer_name" CHECK(length(trim("invoices"."issuer_name", char(9, 10, 11, 12, 13, 32))) > 0),
	CONSTRAINT "invoices_issuer_demo_ruc" CHECK(length(trim("invoices"."issuer_demo_ruc", char(9, 10, 11, 12, 13, 32))) > 0),
	CONSTRAINT "invoices_buyer_name" CHECK(length(trim("invoices"."buyer_name", char(9, 10, 11, 12, 13, 32))) > 0),
	CONSTRAINT "invoices_buyer_demo_document" CHECK("invoices"."buyer_demo_document" is null or length(trim("invoices"."buyer_demo_document", char(9, 10, 11, 12, 13, 32))) > 0),
	CONSTRAINT "invoices_qr_token" CHECK(length(trim("invoices"."qr_token", char(9, 10, 11, 12, 13, 32))) > 0),
	CONSTRAINT "invoices_vat_bps" CHECK(typeof("invoices"."vat_bps") = 'integer' and "invoices"."vat_bps" >= 0 and "invoices"."vat_bps" <= 10000),
	CONSTRAINT "invoices_discount" CHECK(typeof("invoices"."discount_cents") = 'integer' and "invoices"."discount_cents" >= 0),
	CONSTRAINT "invoices_subtotal" CHECK(typeof("invoices"."subtotal_cents") = 'integer' and "invoices"."subtotal_cents" >= 0),
	CONSTRAINT "invoices_vat" CHECK(typeof("invoices"."vat_cents") = 'integer' and "invoices"."vat_cents" >= 0),
	CONSTRAINT "invoices_total" CHECK(typeof("invoices"."total_cents") = 'integer' and "invoices"."total_cents" >= 0 and "invoices"."subtotal_cents" + "invoices"."vat_cents" = "invoices"."total_cents"),
	CONSTRAINT "invoices_points" CHECK("invoices"."points_delta" in (-10, 0, 1)),
	CONSTRAINT "invoices_void" CHECK((
      "invoices"."void_at" is null and "invoices"."void_by" is null and "invoices"."void_reason" is null
    ) or (
      typeof("invoices"."void_at") = 'integer' and "invoices"."void_by" is not null and "invoices"."void_reason" is not null
      and length(trim("invoices"."void_reason", char(9, 10, 11, 12, 13, 32))) > 0
    ))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_order_id_unique` ON `invoices` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `invoices_qr_token_unique` ON `invoices` (`qr_token`);--> statement-breakpoint
CREATE INDEX `invoices_void_issued_idx` ON `invoices` (`void_at`,`issued_at`);--> statement-breakpoint
CREATE TABLE `order_item_options` (
	`order_item_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`qty_per_unit` integer NOT NULL,
	`name_snapshot` text,
	`price_cents_snapshot` integer,
	PRIMARY KEY(`order_item_id`, `product_id`),
	FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "order_item_options_qty" CHECK(typeof("order_item_options"."qty_per_unit") = 'integer' and "order_item_options"."qty_per_unit" >= 1),
	CONSTRAINT "order_item_options_snapshot" CHECK(("order_item_options"."name_snapshot" is null) = ("order_item_options"."price_cents_snapshot" is null)
        and ("order_item_options"."name_snapshot" is null or length(trim("order_item_options"."name_snapshot", char(9, 10, 11, 12, 13, 32))) > 0)),
	CONSTRAINT "order_item_options_price" CHECK("order_item_options"."price_cents_snapshot" is null or typeof("order_item_options"."price_cents_snapshot") = 'integer' and "order_item_options"."price_cents_snapshot" >= 0)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` integer PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`product_id` integer NOT NULL,
	`qty` integer NOT NULL,
	`name_snapshot` text,
	`price_cents_snapshot` integer,
	`discount_cents` integer NOT NULL,
	`is_reward` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "order_items_qty" CHECK(typeof("order_items"."qty") = 'integer' and "order_items"."qty" >= 1),
	CONSTRAINT "order_items_snapshot" CHECK(("order_items"."name_snapshot" is null) = ("order_items"."price_cents_snapshot" is null)
        and ("order_items"."name_snapshot" is null or length(trim("order_items"."name_snapshot", char(9, 10, 11, 12, 13, 32))) > 0)),
	CONSTRAINT "order_items_price" CHECK("order_items"."price_cents_snapshot" is null or typeof("order_items"."price_cents_snapshot") = 'integer' and "order_items"."price_cents_snapshot" >= 0),
	CONSTRAINT "order_items_discount" CHECK(typeof("order_items"."discount_cents") = 'integer' and "order_items"."discount_cents" >= 0),
	CONSTRAINT "order_items_reward" CHECK("order_items"."is_reward" = 0 or ("order_items"."is_reward" = 1 and "order_items"."qty" = 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_items_reward_order_uq` ON `order_items` (`order_id`) WHERE "order_items"."is_reward" = 1;--> statement-breakpoint
CREATE INDEX `order_items_order_idx` ON `order_items` (`order_id`,`id`);--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`cashier_id` integer NOT NULL,
	`customer_id` integer,
	`revision` integer NOT NULL,
	`created_at` integer NOT NULL,
	`kitchen_state` text,
	FOREIGN KEY (`cashier_id`) REFERENCES `users`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "orders_id" CHECK(length("orders"."id") = 36
    and substr("orders"."id", 9, 1) = '-'
    and substr("orders"."id", 14, 1) = '-'
    and substr("orders"."id", 19, 1) = '-'
    and substr("orders"."id", 24, 1) = '-'
    and length(replace("orders"."id", '-', '')) = 32
    and replace("orders"."id", '-', '') not glob '*[^0-9a-f]*'),
	CONSTRAINT "orders_revision" CHECK(typeof("orders"."revision") = 'integer' and "orders"."revision" >= 0),
	CONSTRAINT "orders_created_at" CHECK(typeof("orders"."created_at") = 'integer'),
	CONSTRAINT "orders_kitchen_state" CHECK("orders"."kitchen_state" in ('PREPARING', 'READY', 'DELIVERED'))
);
--> statement-breakpoint
CREATE INDEX `orders_customer_idx` ON `orders` (`customer_id`,`id`);--> statement-breakpoint
CREATE INDEX `orders_kitchen_idx` ON `orders` (`kitchen_state`,`created_at`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`actor_id` integer NOT NULL,
	`request_hash` text NOT NULL,
	`method` text NOT NULL,
	`status` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`cash_received_cents` integer,
	`transfer_demo_ref` text,
	`rejection_code` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "payments_id" CHECK(length("payments"."id") = 36
    and substr("payments"."id", 9, 1) = '-'
    and substr("payments"."id", 14, 1) = '-'
    and substr("payments"."id", 19, 1) = '-'
    and substr("payments"."id", 24, 1) = '-'
    and length(replace("payments"."id", '-', '')) = 32
    and replace("payments"."id", '-', '') not glob '*[^0-9a-f]*'),
	CONSTRAINT "payments_request_hash" CHECK(length(trim("payments"."request_hash", char(9, 10, 11, 12, 13, 32))) > 0),
	CONSTRAINT "payments_method" CHECK("payments"."method" in ('CASH', 'CARD', 'TRANSFER', 'REWARD')),
	CONSTRAINT "payments_amount" CHECK(typeof("payments"."amount_cents") = 'integer' and "payments"."amount_cents" >= 0),
	CONSTRAINT "payments_cash" CHECK((
      "payments"."cash_received_cents" is null or ("payments"."method" = 'CASH' and typeof("payments"."cash_received_cents") = 'integer' and "payments"."cash_received_cents" >= 0)
    ) and (
      "payments"."method" <> 'CASH' or "payments"."status" <> 'APPROVED'
      or ("payments"."cash_received_cents" is not null and "payments"."cash_received_cents" >= "payments"."amount_cents")
    )),
	CONSTRAINT "payments_transfer" CHECK((
      "payments"."transfer_demo_ref" is null or ("payments"."method" = 'TRANSFER' and length(trim("payments"."transfer_demo_ref", char(9, 10, 11, 12, 13, 32))) > 0)
    ) and (
      "payments"."method" <> 'TRANSFER' or "payments"."status" <> 'APPROVED' or "payments"."transfer_demo_ref" is not null
    )),
	CONSTRAINT "payments_status" CHECK((
      "payments"."status" = 'APPROVED' and "payments"."rejection_code" is null
    ) or (
      "payments"."status" = 'REJECTED' and "payments"."rejection_code" is not null and length(trim("payments"."rejection_code", char(9, 10, 11, 12, 13, 32))) > 0
    )),
	CONSTRAINT "payments_reward" CHECK("payments"."method" <> 'REWARD' or ("payments"."amount_cents" = 0 and "payments"."status" = 'APPROVED')),
	CONSTRAINT "payments_created_at" CHECK(typeof("payments"."created_at") = 'integer')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payments_approved_order_uq` ON `payments` (`order_id`) WHERE "payments"."status" = 'APPROVED';--> statement-breakpoint
CREATE INDEX `payments_order_created_idx` ON `payments` (`order_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `payments_order_id_uq` ON `payments` (`order_id`,`id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY NOT NULL,
	`category_id` integer NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`price_cents` integer NOT NULL,
	`image_url` text NOT NULL,
	`active` integer NOT NULL,
	`needs_kitchen` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "products_kind" CHECK("products"."kind" in ('SIMPLE', 'BUILDER', 'CONE', 'CUP', 'FLAVOR', 'TOPPING')),
	CONSTRAINT "products_price" CHECK(typeof("products"."price_cents") = 'integer' and "products"."price_cents" >= 0),
	CONSTRAINT "products_active" CHECK("products"."active" in (0, 1)),
	CONSTRAINT "products_needs_kitchen" CHECK("products"."needs_kitchen" in (0, 1))
);
--> statement-breakpoint
CREATE INDEX `products_active_category_idx` ON `products` (`active`,`category_id`);--> statement-breakpoint
CREATE TABLE `promotions` (
	`id` integer PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`image_url` text,
	`active` integer NOT NULL,
	`starts_at` integer,
	`ends_at` integer,
	CONSTRAINT "promotions_active" CHECK("promotions"."active" in (0, 1)),
	CONSTRAINT "promotions_starts_at" CHECK("promotions"."starts_at" is null or typeof("promotions"."starts_at") = 'integer'),
	CONSTRAINT "promotions_ends_at" CHECK("promotions"."ends_at" is null or (typeof("promotions"."ends_at") = 'integer' and ("promotions"."starts_at" is null or "promotions"."ends_at" > "promotions"."starts_at")))
);
--> statement-breakpoint
CREATE INDEX `promotions_active_starts_idx` ON `promotions` (`active`,`starts_at`);--> statement-breakpoint
CREATE TABLE `recipe_items` (
	`product_id` integer NOT NULL,
	`supply_id` integer NOT NULL,
	`qty` integer NOT NULL,
	PRIMARY KEY(`product_id`, `supply_id`),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`supply_id`) REFERENCES `supplies`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "recipe_items_qty" CHECK(typeof("recipe_items"."qty") = 'integer' and "recipe_items"."qty" >= 1)
);
--> statement-breakpoint
CREATE INDEX `recipe_items_supply_idx` ON `recipe_items` (`supply_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "sessions_expires_at" CHECK(typeof("sessions"."expires_at") = 'integer')
);
--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`vat_bps` integer NOT NULL,
	`shop_name` text NOT NULL,
	`demo_ruc` text NOT NULL,
	`about` text NOT NULL,
	`contact_text` text NOT NULL,
	`max_flavor_scoops` integer NOT NULL,
	`max_toppings` integer NOT NULL,
	`reward_product_id` integer,
	FOREIGN KEY (`reward_product_id`) REFERENCES `products`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "settings_id" CHECK("settings"."id" = 1),
	CONSTRAINT "settings_vat_bps" CHECK(typeof("settings"."vat_bps") = 'integer' and "settings"."vat_bps" >= 0 and "settings"."vat_bps" <= 10000),
	CONSTRAINT "settings_max_flavor_scoops" CHECK(typeof("settings"."max_flavor_scoops") = 'integer' and "settings"."max_flavor_scoops" >= 1),
	CONSTRAINT "settings_max_toppings" CHECK(typeof("settings"."max_toppings") = 'integer' and "settings"."max_toppings" >= 0)
);
--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` integer PRIMARY KEY NOT NULL,
	`supply_id` integer NOT NULL,
	`order_id` text,
	`actor_id` integer NOT NULL,
	`kind` text NOT NULL,
	`delta_qty` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`supply_id`) REFERENCES `supplies`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE restrict ON DELETE restrict,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE restrict ON DELETE restrict,
	CONSTRAINT "stock_movements_delta_order" CHECK(typeof("stock_movements"."delta_qty") = 'integer' and (
      ("stock_movements"."kind" = 'RECEIPT' and "stock_movements"."delta_qty" > 0 and "stock_movements"."order_id" is null)
      or ("stock_movements"."kind" = 'SALE' and "stock_movements"."delta_qty" < 0 and "stock_movements"."order_id" is not null)
      or ("stock_movements"."kind" = 'VOID' and "stock_movements"."delta_qty" > 0 and "stock_movements"."order_id" is not null)
    )),
	CONSTRAINT "stock_movements_created_at" CHECK(typeof("stock_movements"."created_at") = 'integer')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stock_movements_order_supply_kind_uq` ON `stock_movements` (`order_id`,`supply_id`,`kind`) WHERE "stock_movements"."kind" in ('SALE', 'VOID');--> statement-breakpoint
CREATE INDEX `stock_movements_supply_created_idx` ON `stock_movements` (`supply_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `supplies` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit` text NOT NULL,
	`stock_qty` integer NOT NULL,
	`min_qty` integer NOT NULL,
	CONSTRAINT "supplies_unit" CHECK("supplies"."unit" in ('G', 'ML', 'UNIT')),
	CONSTRAINT "supplies_stock_qty" CHECK(typeof("supplies"."stock_qty") = 'integer' and "supplies"."stock_qty" >= 0),
	CONSTRAINT "supplies_min_qty" CHECK(typeof("supplies"."min_qty") = 'integer' and "supplies"."min_qty" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `supplies_name_unique` ON `supplies` (`name`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text NOT NULL,
	`active` integer NOT NULL,
	CONSTRAINT "users_username" CHECK(length(trim("users"."username", char(9, 10, 11, 12, 13, 32))) > 0 and "users"."username" = lower(trim("users"."username", char(9, 10, 11, 12, 13, 32)))),
	CONSTRAINT "users_role" CHECK("users"."role" in ('ADMIN', 'CASHIER')),
	CONSTRAINT "users_active" CHECK("users"."active" in (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
INSERT INTO `invoice_counter` (`id`, `last_number`) VALUES (1, 0);--> statement-breakpoint
INSERT INTO `settings` (`id`, `vat_bps`, `shop_name`, `demo_ruc`, `about`, `contact_text`, `max_flavor_scoops`, `max_toppings`) VALUES (1, 1500, 'La Rosinelda', '0000000000000', '', '', 1, 0);
