CREATE TABLE `sk_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sk_bays` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`station` text NOT NULL,
	`cart` text,
	`maintenance` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cart`) REFERENCES `sk_trolleys`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sk_docked_trolley_unique` ON `sk_bays` (`cart`);--> statement-breakpoint
CREATE TABLE `sk_closures` (
	`store_id` text NOT NULL,
	`edge_id` text NOT NULL,
	PRIMARY KEY(`store_id`, `edge_id`),
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sk_events` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`at` text NOT NULL,
	`actor_id` text,
	`message` text NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sk_events_time` ON `sk_events` (`store_id`,`at`);--> statement-breakpoint
CREATE TABLE `sk_guest_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sk_guest_token_unique` ON `sk_guest_sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `sk_guest_expiry` ON `sk_guest_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `sk_issue_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`cart` text NOT NULL,
	`mode` text NOT NULL,
	`member_id` text,
	`issued_by` text,
	`issued_at` text NOT NULL,
	`returned_at` text,
	`return_bay` text,
	`badge` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cart`) REFERENCES `sk_trolleys`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`member_id`) REFERENCES `sk_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`issued_by`) REFERENCES `sk_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`return_bay`) REFERENCES `sk_bays`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sk_one_active_session_per_trolley` ON `sk_issue_sessions` (`cart`) WHERE "sk_issue_sessions"."returned_at" IS NULL;--> statement-breakpoint
CREATE INDEX `sk_session_member` ON `sk_issue_sessions` (`member_id`,`issued_at`);--> statement-breakpoint
CREATE TABLE `sk_list_items` (
	`list_id` text NOT NULL,
	`product_id` text NOT NULL,
	`checked` integer DEFAULT false NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`added_at` text NOT NULL,
	PRIMARY KEY(`list_id`, `product_id`),
	FOREIGN KEY (`list_id`) REFERENCES `sk_lists`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sk_memberships` (
	`store_id` text NOT NULL,
	`account_id` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	PRIMARY KEY(`store_id`, `account_id`),
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `sk_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sk_receipts` (
	`scope` text NOT NULL,
	`actor_key` text NOT NULL,
	`request_id` text NOT NULL,
	`fingerprint` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`scope`, `actor_key`, `request_id`)
);
--> statement-breakpoint
CREATE TABLE `sk_return_checks` (
	`session_id` text PRIMARY KEY NOT NULL,
	`bay` text NOT NULL,
	`started` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `sk_issue_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`bay`) REFERENCES `sk_bays`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sk_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`owner_key` text NOT NULL,
	`account_id` text,
	`guest_id` text,
	`name` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`last_mutation` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `sk_accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`guest_id`) REFERENCES `sk_guest_sessions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sk_list_owner_unique` ON `sk_lists` (`store_id`,`owner_key`);--> statement-breakpoint
CREATE TABLE `sk_stores` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`last_mutation` text,
	`migrated_at` text
);
--> statement-breakpoint
CREATE TABLE `sk_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	`kind` text NOT NULL,
	`message` text NOT NULL,
	`status` text NOT NULL,
	`owner_key` text,
	`assigned_to` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`assigned_to`) REFERENCES `sk_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sk_tasks_owner` ON `sk_tasks` (`owner_key`,`created_at`);--> statement-breakpoint
CREATE TABLE `sk_trolleys` (
	`id` text PRIMARY KEY NOT NULL,
	`store_id` text NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `sk_stores`(`id`) ON UPDATE no action ON DELETE no action
);
