CREATE TABLE `daily_counts` (
	`day` date NOT NULL,
	`event` enum('calculation_run','quote_clicked') NOT NULL,
	`total` int unsigned NOT NULL DEFAULT 0,
	CONSTRAINT `daily_counts_day_event_pk` PRIMARY KEY(`day`,`event`)
);
--> statement-breakpoint
ALTER TABLE `designs` ADD `termsVersion` varchar(32);--> statement-breakpoint
ALTER TABLE `designs` ADD `startChoice` enum('business','consumer_now','consumer_later');--> statement-breakpoint
ALTER TABLE `designs` ADD `checkoutStartedAt` timestamp;--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewNotBefore` timestamp;