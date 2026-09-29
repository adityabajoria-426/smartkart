CREATE INDEX `sk_session_history` ON `sk_issue_sessions` (`store_id`,`issued_at`,`id`);--> statement-breakpoint
CREATE INDEX `sk_task_history` ON `sk_tasks` (`store_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `sk_task_status_history` ON `sk_tasks` (`store_id`,`status`,`created_at`,`id`);