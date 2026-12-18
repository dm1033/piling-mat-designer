CREATE TABLE `audit_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`seq` int NOT NULL,
	`at` varchar(32) NOT NULL,
	`actorUserId` int,
	`actorLabel` varchar(256) NOT NULL,
	`action` varchar(64) NOT NULL,
	`designId` int,
	`revisionId` int,
	`decision` varchar(32),
	`inputHash` char(64),
	`resultHash` char(64),
	`detail` text NOT NULL,
	`prevHash` char(64) NOT NULL,
	`hash` char(64) NOT NULL,
	CONSTRAINT `audit_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `audit_events_seq` UNIQUE(`seq`)
);
--> statement-breakpoint
CREATE TABLE `audit_head` (
	`id` int NOT NULL,
	`seq` int NOT NULL,
	`hash` char(64) NOT NULL,
	CONSTRAINT `audit_head_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `design_revisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`designId` int NOT NULL,
	`revisionNo` int NOT NULL,
	`canonicalInputs` text NOT NULL,
	`inputHash` char(64) NOT NULL,
	`canonicalResult` text NOT NULL,
	`resultHash` char(64) NOT NULL,
	`engineVersion` varchar(64) NOT NULL,
	`screenVersion` varchar(64) NOT NULL,
	`reason` text NOT NULL,
	`createdByUserId` int NOT NULL,
	`createdAt` varchar(32) NOT NULL,
	CONSTRAINT `design_revisions_id` PRIMARY KEY(`id`),
	CONSTRAINT `design_revisions_design_no` UNIQUE(`designId`,`revisionNo`)
);
--> statement-breakpoint
CREATE TABLE `engineer_grants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`role` enum('designer','checker','approver') NOT NULL,
	`maxCategory` int NOT NULL,
	`competenceBasis` text NOT NULL,
	`organisation` varchar(256) NOT NULL,
	`grantedByUserId` int,
	`grantedAt` varchar(32) NOT NULL,
	`revokedAt` varchar(32),
	`revokedByUserId` int,
	`revokeReason` text,
	CONSTRAINT `engineer_grants_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `issued_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`designId` int NOT NULL,
	`revisionId` int NOT NULL,
	`kind` varchar(32) NOT NULL,
	`sha256` char(64) NOT NULL,
	`byteLength` int NOT NULL,
	`content` mediumblob NOT NULL,
	`issuedByUserId` int NOT NULL,
	`issuedAt` varchar(32) NOT NULL,
	CONSTRAINT `issued_documents_id` PRIMARY KEY(`id`),
	CONSTRAINT `issued_documents_revision_kind` UNIQUE(`revisionId`,`kind`)
);
--> statement-breakpoint
CREATE TABLE `payment_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`stripeEventId` varchar(255) NOT NULL,
	`type` varchar(96) NOT NULL,
	`stripeSessionId` varchar(128),
	`stripePaymentIntentId` varchar(128),
	`designId` int,
	`amount` int,
	`currency` varchar(8),
	`outcome` varchar(32) NOT NULL,
	`detail` text NOT NULL,
	`receivedAt` varchar(32) NOT NULL,
	CONSTRAINT `payment_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `payment_events_stripe_event` UNIQUE(`stripeEventId`)
);
--> statement-breakpoint
CREATE TABLE `revision_signoffs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`designId` int NOT NULL,
	`revisionId` int NOT NULL,
	`role` enum('designer','checker','approver') NOT NULL,
	`decision` enum('accepted','rejected') NOT NULL,
	`userId` int NOT NULL,
	`grantId` int NOT NULL,
	`signerName` varchar(256) NOT NULL,
	`competenceBasis` text NOT NULL,
	`organisation` varchar(256) NOT NULL,
	`checkCategory` int NOT NULL,
	`inputHash` char(64) NOT NULL,
	`resultHash` char(64) NOT NULL,
	`comment` text,
	`signedAt` varchar(32) NOT NULL,
	CONSTRAINT `revision_signoffs_id` PRIMARY KEY(`id`),
	CONSTRAINT `revision_signoffs_revision_role` UNIQUE(`revisionId`,`role`)
);
--> statement-breakpoint
ALTER TABLE `designs` ADD `currentRevisionNo` int DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `audit_events_design` ON `audit_events` (`designId`);--> statement-breakpoint
CREATE INDEX `engineer_grants_user` ON `engineer_grants` (`userId`);--> statement-breakpoint
CREATE INDEX `payment_events_design` ON `payment_events` (`designId`);--> statement-breakpoint
INSERT INTO `audit_head` (`id`, `seq`, `hash`) VALUES (1, 0, REPEAT('0', 64));
