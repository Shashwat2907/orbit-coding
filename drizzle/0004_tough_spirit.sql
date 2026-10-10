CREATE TABLE `editor_events` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`device_id` text NOT NULL,
	`episode_id` text NOT NULL,
	`sequence` integer NOT NULL,
	`problem_identity` text NOT NULL,
	`problem_url` text NOT NULL,
	`provider` text NOT NULL,
	`occurred_at` text NOT NULL,
	`active_ms` integer DEFAULT 0 NOT NULL,
	`kind` text NOT NULL,
	`object_key` text NOT NULL,
	`content_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `editor_events_sequence` ON `editor_events` (`owner`,`device_id`,`episode_id`,`sequence`);--> statement-breakpoint
CREATE INDEX `editor_events_problem` ON `editor_events` (`owner`,`problem_identity`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `editor_events_activity` ON `editor_events` (`owner`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `editor_events_expiry` ON `editor_events` (`owner`,`expires_at`);