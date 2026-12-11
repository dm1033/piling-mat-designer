import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, json, char, uniqueIndex, index, customType } from "drizzle-orm/mysql-core";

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

/**
 * Design purchases — each row is a paid BRE470 design with certificate
 * £299.99 per design, includes full calculation data and signed certificate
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
  paymentStatus: varchar("paymentStatus", { length: 32 }).default("pending").notNull(),
  /** Project / site details entered by the user */
  projectName: varchar("projectName", { length: 256 }),
  siteLocation: varchar("siteLocation", { length: 256 }),
  clientName: varchar("clientName", { length: 256 }),
  /** Full calculation inputs and results stored as JSON */
  calculationInputs: json("calculationInputs"),
  calculationResult: json("calculationResult"),
  /** Certificate status */
  certificateIssued: boolean("certificateIssued").default(false).notNull(),
  certificateIssuedAt: timestamp("certificateIssuedAt"),
  /** Official PDF pack email delivery (the paid deliverable) */
  customerEmail: varchar("customerEmail", { length: 320 }),
  packEmailStatus: mysqlEnum("packEmailStatus", ["pending", "sent", "failed", "manual"]).default("pending").notNull(),
  packEmailedAt: timestamp("packEmailedAt"),
  packEmailError: text("packEmailError"),
  /**
   * Number of the revision that is current for this design; 0 until the first
   * revision is recorded. Moved only by a conditional update inside the
   * transaction that inserts the revision (see server/assurance/revisions.ts).
   */
  currentRevisionNo: int("currentRevisionNo").default(0).notNull(),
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
  format: mysqlEnum("format", ["online", "in-person", "either"]).default("either").notNull(),
  additionalNotes: text("additionalNotes"),
  /** Payment tracking */
  amountPence: int("amountPence").default(1999).notNull(),
  currency: varchar("currency", { length: 8 }).default("gbp").notNull(),
  paymentStatus: varchar("paymentStatus", { length: 32 }).default("pending").notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 128 }),
  /** Status tracking */
  status: mysqlEnum("status", ["new", "contacted", "confirmed", "completed", "cancelled"]).default("new").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CpdRequest = typeof cpdRequests.$inferSelect;
export type InsertCpdRequest = typeof cpdRequests.$inferInsert;

// ─── Engineering assurance ─────────────────────────────────────────────
//
// Everything below is written once and never updated, with two stated
// exceptions: a grant can be revoked (revokedAt set once), and audit_head is
// a one-row lock that caches the tip of the audit chain. The application has
// no code path that updates or deletes any other row in these tables.

const mediumBlob = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "mediumblob";
  },
});

export const ENGINEERING_ROLES = ["designer", "checker", "approver"] as const;
export type EngineeringRole = (typeof ENGINEERING_ROLES)[number];

/**
 * Who may sign as designer, checker or approver, up to which check category,
 * and on what stated basis. Being an admin confers none of these.
 */
export const engineerGrants = mysqlTable("engineer_grants", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ENGINEERING_ROLES).notNull(),
  /** Highest BS 5975 check category (0–3) this person may sign for in this role */
  maxCategory: int("maxCategory").notNull(),
  /** Qualifications and experience relied on, as stated by whoever granted it */
  competenceBasis: text("competenceBasis").notNull(),
  /** Employer, used for the category 3 independence rule */
  organisation: varchar("organisation", { length: 256 }).notNull(),
  grantedByUserId: int("grantedByUserId"),
  grantedAt: varchar("grantedAt", { length: 32 }).notNull(),
  revokedAt: varchar("revokedAt", { length: 32 }),
  revokedByUserId: int("revokedByUserId"),
  revokeReason: text("revokeReason"),
}, t => [index("engineer_grants_user").on(t.userId)]);

export type EngineerGrant = typeof engineerGrants.$inferSelect;

/**
 * One immutable snapshot of a design: the inputs as validated by the server,
 * the result the server computed from them, and a hash of each.
 */
export const designRevisions = mysqlTable("design_revisions", {
  id: int("id").autoincrement().primaryKey(),
  designId: int("designId").notNull(),
  revisionNo: int("revisionNo").notNull(),
  /** Canonical JSON text. Stored as text, not JSON, so the bytes hashed are the bytes kept. */
  canonicalInputs: text("canonicalInputs").notNull(),
  inputHash: char("inputHash", { length: 64 }).notNull(),
  canonicalResult: text("canonicalResult").notNull(),
  resultHash: char("resultHash", { length: 64 }).notNull(),
  engineVersion: varchar("engineVersion", { length: 64 }).notNull(),
  screenVersion: varchar("screenVersion", { length: 64 }).notNull(),
  reason: text("reason").notNull(),
  createdByUserId: int("createdByUserId").notNull(),
  createdAt: varchar("createdAt", { length: 32 }).notNull(),
}, t => [uniqueIndex("design_revisions_design_no").on(t.designId, t.revisionNo)]);

export type DesignRevision = typeof designRevisions.$inferSelect;

/**
 * A named person's decision on one revision in one role. The unique key means
 * a role can be decided once per revision; a second attempt fails in the
 * database however the requests are timed.
 */
export const revisionSignoffs = mysqlTable("revision_signoffs", {
  id: int("id").autoincrement().primaryKey(),
  designId: int("designId").notNull(),
  revisionId: int("revisionId").notNull(),
  role: mysqlEnum("role", ENGINEERING_ROLES).notNull(),
  decision: mysqlEnum("decision", ["accepted", "rejected"]).notNull(),
  userId: int("userId").notNull(),
  grantId: int("grantId").notNull(),
  /** Copied from the user and grant at the moment of signing */
  signerName: varchar("signerName", { length: 256 }).notNull(),
  competenceBasis: text("competenceBasis").notNull(),
  organisation: varchar("organisation", { length: 256 }).notNull(),
  checkCategory: int("checkCategory").notNull(),
  /** The hashes the signer stated they were signing */
  inputHash: char("inputHash", { length: 64 }).notNull(),
  resultHash: char("resultHash", { length: 64 }).notNull(),
  comment: text("comment"),
  signedAt: varchar("signedAt", { length: 32 }).notNull(),
}, t => [uniqueIndex("revision_signoffs_revision_role").on(t.revisionId, t.role)]);

export type RevisionSignoff = typeof revisionSignoffs.$inferSelect;

/** Append-only, hash-chained record of who did what, when, to which content. */
export const auditEvents = mysqlTable("audit_events", {
  id: int("id").autoincrement().primaryKey(),
  seq: int("seq").notNull(),
  at: varchar("at", { length: 32 }).notNull(),
  actorUserId: int("actorUserId"),
  actorLabel: varchar("actorLabel", { length: 256 }).notNull(),
  action: varchar("action", { length: 64 }).notNull(),
  designId: int("designId"),
  revisionId: int("revisionId"),
  decision: varchar("decision", { length: 32 }),
  inputHash: char("inputHash", { length: 64 }),
  resultHash: char("resultHash", { length: 64 }),
  detail: text("detail").notNull(),
  prevHash: char("prevHash", { length: 64 }).notNull(),
  hash: char("hash", { length: 64 }).notNull(),
}, t => [uniqueIndex("audit_events_seq").on(t.seq), index("audit_events_design").on(t.designId)]);

export type AuditEvent = typeof auditEvents.$inferSelect;

/** One row (id 1). Locked while an audit event is appended. */
export const auditHead = mysqlTable("audit_head", {
  id: int("id").primaryKey(),
  seq: int("seq").notNull(),
  hash: char("hash", { length: 64 }).notNull(),
});

/**
 * The exact bytes of an issued document and their SHA-256. A download serves
 * these bytes; nothing is ever re-rendered from the design row.
 */
export const issuedDocuments = mysqlTable("issued_documents", {
  id: int("id").autoincrement().primaryKey(),
  designId: int("designId").notNull(),
  revisionId: int("revisionId").notNull(),
  kind: varchar("kind", { length: 32 }).notNull(),
  sha256: char("sha256", { length: 64 }).notNull(),
  byteLength: int("byteLength").notNull(),
  content: mediumBlob("content").notNull(),
  issuedByUserId: int("issuedByUserId").notNull(),
  issuedAt: varchar("issuedAt", { length: 32 }).notNull(),
}, t => [uniqueIndex("issued_documents_revision_kind").on(t.revisionId, t.kind)]);

export type IssuedDocument = typeof issuedDocuments.$inferSelect;

/**
 * Every Stripe event received, once. The unique key on the Stripe event id is
 * what makes a redelivered or replayed event a no-op.
 */
export const paymentEvents = mysqlTable("payment_events", {
  id: int("id").autoincrement().primaryKey(),
  stripeEventId: varchar("stripeEventId", { length: 255 }).notNull(),
  type: varchar("type", { length: 96 }).notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 128 }),
  designId: int("designId"),
  amount: int("amount"),
  currency: varchar("currency", { length: 8 }),
  /** applied | ignored | mismatch | failed */
  outcome: varchar("outcome", { length: 32 }).notNull(),
  detail: text("detail").notNull(),
  receivedAt: varchar("receivedAt", { length: 32 }).notNull(),
}, t => [uniqueIndex("payment_events_stripe_event").on(t.stripeEventId), index("payment_events_design").on(t.designId)]);

export type PaymentEvent = typeof paymentEvents.$inferSelect;
