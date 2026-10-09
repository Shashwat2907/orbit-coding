CREATE TABLE `attempts` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	`provider` text GENERATED ALWAYS AS (json_extract(data, '$.provider')) VIRTUAL,
	`provider_id` text GENERATED ALWAYS AS (json_extract(data, '$.providerId')) VIRTUAL,
	`timestamp` text GENERATED ALWAYS AS (json_extract(data, '$.timestamp')) VIRTUAL,
	`problem_url` text GENERATED ALWAYS AS (json_extract(data, '$.problemUrl')) VIRTUAL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `attempts_owner_position` ON `attempts` (`owner`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `attempts_provider_identity` ON `attempts` (`owner`,`provider`,`provider_id`);--> statement-breakpoint
CREATE INDEX `attempts_timeline` ON `attempts` (`owner`,`timestamp`,`id`);--> statement-breakpoint
CREATE INDEX `attempts_problem_timeline` ON `attempts` (`owner`,`problem_url`,`timestamp`);--> statement-breakpoint
CREATE TABLE `audit_events` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `audit_events_owner_position` ON `audit_events` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `coaching_messages` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `coaching_messages_owner_position` ON `coaching_messages` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `connections` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `connections_owner_position` ON `connections` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `device_subscriptions` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `device_subscriptions_owner_position` ON `device_subscriptions` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `insights` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `insights_owner_position` ON `insights` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `learning_checks` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `learning_checks_owner_position` ON `learning_checks` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `problems` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `problems_owner_position` ON `problems` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `schedule_proposals` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `schedule_proposals_owner_position` ON `schedule_proposals` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `search_documents` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `search_documents_owner_position` ON `search_documents` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	`ended_at` text GENERATED ALWAYS AS (json_extract(data, '$.endedAt')) VIRTUAL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_owner_position` ON `sessions` (`owner`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_one_active` ON `sessions` (`owner`) WHERE ended_at IS NULL;--> statement-breakpoint
CREATE TABLE `study_blocks` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `study_blocks_owner_position` ON `study_blocks` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `sync_jobs` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sync_jobs_owner_position` ON `sync_jobs` (`owner`,`position`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`position` integer NOT NULL,
	`data` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `tasks_owner_position` ON `tasks` (`owner`,`position`);--> statement-breakpoint
ALTER TABLE `workspaces` ADD `storage_version` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `write_token` text;