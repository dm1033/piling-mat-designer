CREATE TABLE `issued_documents` (
	`designId` int NOT NULL,
	`bytes` longblob NOT NULL,
	`sha256` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `issued_documents_designId` PRIMARY KEY(`designId`)
);
--> statement-breakpoint
CREATE TABLE `review_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`designId` int NOT NULL,
	`version` int NOT NULL,
	`state` enum('DRAFT','PAID_AWAITING_REVIEW','UNDER_REVIEW','QUERIED','APPROVED','ISSUED','REJECTED_REFUNDED') NOT NULL,
	`actorId` int,
	`action` varchar(40) NOT NULL,
	`note` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `review_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `one_event_per_version` UNIQUE(`designId`,`version`)
);
--> statement-breakpoint
CREATE TABLE `review_mail` (
	`id` int AUTO_INCREMENT NOT NULL,
	`designId` int NOT NULL,
	`version` int NOT NULL,
	`kind` enum('received','owner','question','reply','issued','refunded') NOT NULL,
	`sentAt` timestamp,
	`leaseUntil` timestamp,
	`lastError` varchar(180),
	CONSTRAINT `review_mail_id` PRIMARY KEY(`id`),
	CONSTRAINT `one_email_per_event` UNIQUE(`designId`,`version`,`kind`)
);
--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewState` enum('DRAFT','PAID_AWAITING_REVIEW','UNDER_REVIEW','QUERIED','APPROVED','ISSUED','REJECTED_REFUNDED') DEFAULT 'DRAFT' NOT NULL;--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewVersion` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `designs` ADD `rigSource` text;--> statement-breakpoint
ALTER TABLE `designs` ADD `loadSource` text;--> statement-breakpoint
ALTER TABLE `designs` ADD `snapshotHash` varchar(64);--> statement-breakpoint
ALTER TABLE `designs` ADD `sandbox` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewerId` int;--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewerName` varchar(128);--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewedAt` timestamp;--> statement-breakpoint
ALTER TABLE `designs` ADD `revision` varchar(24);--> statement-breakpoint
ALTER TABLE `designs` ADD `reviewNotes` text;--> statement-breakpoint
ALTER TABLE `designs` ADD `approvalHash` varchar(64);--> statement-breakpoint
ALTER TABLE `designs` ADD `refundReason` text;--> statement-breakpoint
ALTER TABLE `designs` ADD `refundId` varchar(128);--> statement-breakpoint
ALTER TABLE `issued_documents` ADD CONSTRAINT `issued_documents_designId_designs_id_fk` FOREIGN KEY (`designId`) REFERENCES `designs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `review_events` ADD CONSTRAINT `review_events_designId_designs_id_fk` FOREIGN KEY (`designId`) REFERENCES `designs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `review_mail` ADD CONSTRAINT `review_mail_designId_designs_id_fk` FOREIGN KEY (`designId`) REFERENCES `designs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `pending_delivery` ON `review_mail` (`sentAt`,`leaseUntil`);
--> statement-breakpoint
-- Preserve historical evidence. Old paid records have no reviewed snapshot and must be reconciled manually.
UPDATE designs SET reviewState='PAID_AWAITING_REVIEW' WHERE paymentStatus='completed';
