import { startChoices } from "../shared/terms";
import { browserEvents } from "../shared/analytics";
import { reviewStates } from "../shared/review";
import {
  int,
  primaryKey,
  date,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  boolean,
  customType,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// MySQL's binary JSON number formatting can change a double by one ULP
// when read back. Keep the exact JSON payload as text *inside* the existing
// JSON column. No lossy rounding, no DDL and no rewrite of legacy objects.
const exactCalculation = customType<{ data: unknown; driverData: string }>({
  dataType: () => "json",
  toDriver: value =>
    JSON.stringify({
      encoding: "exact-json-v1",
      payload: JSON.stringify(value),
    }),
  fromDriver: value => {
    const stored = typeof value === "string" ? JSON.parse(value) : value;
    if (stored?.encoding !== "exact-json-v1") return stored;
    if (Object.keys(stored).length !== 2 || typeof stored.payload !== "string")
      throw new Error("Invalid calculation envelope");
    return JSON.parse(stored.payload);
  },
});

/**
 * A submission remains preliminary until an explicit, named review and issue.
 */
export const designs = mysqlTable("designs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  /** Unique certificate reference number e.g. BRE470-2026-00001 */
  certificateRef: varchar("certificateRef", { length: 64 }).notNull().unique(),
  /** Stripe payment tracking */
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 128 }),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  amountPence: int("amountPence").notNull(),
  currency: varchar("currency", { length: 8 }).default("gbp").notNull(),
  paymentStatus: varchar("paymentStatus", { length: 32 })
    .default("pending")
    .notNull(),
  // Legacy submissions predate the online terms. Never backfill consent.
  termsVersion: varchar("termsVersion", { length: 32 }),
  startChoice: mysqlEnum("startChoice", startChoices),
  checkoutStartedAt: timestamp("checkoutStartedAt"),
  reviewNotBefore: timestamp("reviewNotBefore"),
  /** Project / site details entered by the user */
  projectName: varchar("projectName", { length: 256 }),
  siteLocation: varchar("siteLocation", { length: 256 }),
  clientName: varchar("clientName", { length: 256 }),
  /** Full calculation inputs and results stored as JSON */
  calculationInputs: exactCalculation("calculationInputs"),
  calculationResult: exactCalculation("calculationResult"),
  reviewState: mysqlEnum("reviewState", reviewStates)
    .default("DRAFT")
    .notNull(),
  reviewVersion: int("reviewVersion").notNull().default(0),
  rigSource: text("rigSource"),
  loadSource: text("loadSource"),
  snapshotHash: varchar("snapshotHash", { length: 64 }),
  sandbox: boolean("sandbox").notNull().default(true),
  reviewerId: int("reviewerId"),
  reviewerName: varchar("reviewerName", { length: 128 }),
  reviewedAt: timestamp("reviewedAt"),
  revision: varchar("revision", { length: 24 }),
  reviewNotes: text("reviewNotes"),
  approvalHash: varchar("approvalHash", { length: 64 }),
  refundReason: text("refundReason"),
  refundId: varchar("refundId", { length: 128 }),
  /** Historical flags alone are never evidence of review. */
  certificateIssued: boolean("certificateIssued").default(false).notNull(),
  certificateIssuedAt: timestamp("certificateIssuedAt"),
  /** Official PDF pack email delivery (the paid deliverable) */
  customerEmail: varchar("customerEmail", { length: 320 }),
  packEmailStatus: mysqlEnum("packEmailStatus", [
    "pending",
    "sent",
    "failed",
    "manual",
  ])
    .default("pending")
    .notNull(),
  packEmailedAt: timestamp("packEmailedAt"),
  packEmailError: text("packEmailError"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Design = typeof designs.$inferSelect;
export type InsertDesign = typeof designs.$inferInsert;

/**
 * CPD presentation requests — companies requesting a BRE470 CPD talk
 */
export const cpdRequests = mysqlTable("cpd_requests", {
  id: int("id").autoincrement().primaryKey(),
  /** Requester details */
  contactName: varchar("contactName", { length: 256 }).notNull(),
  companyName: varchar("companyName", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 64 }),
  jobTitle: varchar("jobTitle", { length: 256 }),
  /** Presentation details */
  preferredDate: varchar("preferredDate", { length: 128 }),
  attendees: varchar("attendees", { length: 64 }),
  format: mysqlEnum("format", ["online", "in-person", "either"])
    .default("either")
    .notNull(),
  additionalNotes: text("additionalNotes"),
  /** Payment tracking */
  amountPence: int("amountPence").default(1999).notNull(),
  currency: varchar("currency", { length: 8 }).default("gbp").notNull(),
  paymentStatus: varchar("paymentStatus", { length: 32 })
    .default("pending")
    .notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 128 }),
  /** Status tracking */
  status: mysqlEnum("status", [
    "new",
    "contacted",
    "confirmed",
    "completed",
    "cancelled",
  ])
    .default("new")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CpdRequest = typeof cpdRequests.$inferSelect;
export type InsertCpdRequest = typeof cpdRequests.$inferInsert;

export const reviewEvents = mysqlTable(
  "review_events",
  {
    id: int("id").autoincrement().primaryKey(),
    designId: int("designId")
      .notNull()
      .references(() => designs.id),
    version: int("version").notNull(),
    state: mysqlEnum("state", reviewStates).notNull(),
    actorId: int("actorId"),
    action: varchar("action", { length: 40 }).notNull(),
    note: text("note"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [uniqueIndex("one_event_per_version").on(t.designId, t.version)]
);

export const mailKinds = [
  "received",
  "owner",
  "question",
  "reply",
  "issued",
  "refunded",
] as const;
export type MailKind = (typeof mailKinds)[number];
export const reviewMail = mysqlTable(
  "review_mail",
  {
    id: int("id").autoincrement().primaryKey(),
    designId: int("designId")
      .notNull()
      .references(() => designs.id),
    version: int("version").notNull(),
    kind: mysqlEnum("kind", mailKinds).notNull(),
    sentAt: timestamp("sentAt"),
    leaseUntil: timestamp("leaseUntil"),
    lastError: varchar("lastError", { length: 180 }),
  },
  t => [
    uniqueIndex("one_email_per_event").on(t.designId, t.version, t.kind),
    index("pending_delivery").on(t.sentAt, t.leaseUntil),
  ]
);

const longblob = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "longblob",
});

export const issuedDocuments = mysqlTable("issued_documents", {
  designId: int("designId")
    .primaryKey()
    .references(() => designs.id),
  bytes: longblob("bytes").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// No session, IP address, page, email, project, user ID or timestamp.
export const dailyCounts = mysqlTable(
  "daily_counts",
  {
    day: date("day", { mode: "string" }).notNull(),
    event: mysqlEnum("event", browserEvents).notNull(),
    total: int("total", { unsigned: true }).notNull().default(0),
  },
  t => [primaryKey({ columns: [t.day, t.event] })]
);
