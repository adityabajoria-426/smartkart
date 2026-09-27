CREATE TABLE `sk_catalogue_state` (
	`store_id` text PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`last_mutation` text,
	`seeded_at` text,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sk_list_selections` (
	`store_id` text NOT NULL,
	`owner_key` text NOT NULL,
	`list_id` text,
	PRIMARY KEY(`store_id`, `owner_key`),
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`list_id`) REFERENCES `sk_lists`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sk_products` (
	`store_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`brand` text NOT NULL,
	`category` text NOT NULL,
	`subcategory` text NOT NULL,
	`aisle` text NOT NULL,
	`shelf` text NOT NULL,
	`price_paise` integer NOT NULL,
	`aliases` text DEFAULT '' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`source` text NOT NULL,
	`location_source` text NOT NULL,
	`source_index` integer,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text,
	PRIMARY KEY(`store_id`, `id`),
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sk_product_aisle` ON `sk_products` (`store_id`,`aisle`);--> statement-breakpoint
DROP INDEX `sk_list_owner_unique`;--> statement-breakpoint
CREATE INDEX `sk_list_owner` ON `sk_lists` (`store_id`,`owner_key`);