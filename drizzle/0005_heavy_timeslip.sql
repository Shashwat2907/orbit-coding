CREATE TABLE `editing_activity` (
	`owner` text NOT NULL,
	`day` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`seconds` integer DEFAULT 0 NOT NULL,
	`intervals` text DEFAULT '[]' NOT NULL,
	PRIMARY KEY(`owner`, `day`),
	FOREIGN KEY (`owner`) REFERENCES `workspaces`(`owner`) ON UPDATE no action ON DELETE no action
);
