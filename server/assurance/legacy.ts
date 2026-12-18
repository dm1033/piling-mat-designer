/**
 * Certificates produced before the assurance containment.
 *
 * Until the containment, completing payment set certificateIssued on the
 * design and the system produced a certificate with no engineering check
 * behind it. Those rows are kept exactly as they are: they are evidence of
 * what was sent. This module only reads them.
 *
 * Each is reported as "legacy_unverified". The report re-runs today's screen
 * on the stored inputs to help decide which to look at first. That re-run is
 * not a design check and does not verify anything.
 */
import { desc, eq } from "drizzle-orm";
import { designs } from "../../drizzle/schema";
import { screenDesign } from "../../shared/design-screening";
import type { Db } from "./db";
import { canonicalWithHash } from "./hash";

export interface LegacyCertificate {
  designId: number;
  certificateRef: string;
  userId: number;
  projectName: string | null;
  siteLocation: string | null;
  clientName: string | null;
  paymentStatus: string;
  certificateIssuedAt: string | null;
  packEmailStatus: string;
  customerEmail: string | null;
  status: "legacy_unverified";
  /** Hash of the inputs as stored, so the record can be shown not to have changed later */
  storedInputHash: string | null;
  storedThicknessMm: number | null;
  /** What today's screen makes of the stored inputs. Triage only. */
  screenToday: "in_scope" | "refused" | "inputs_unreadable";
  screenReasons: string[];
  thicknessTodayMm: number | null;
  /** True when today's code gives a different thickness from the one certified */
  thicknessDiffers: boolean | null;
}

function parseJson(value: unknown): unknown {
  // MySQL returns JSON columns parsed; MariaDB returns them as text.
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function describeLegacy(row: typeof designs.$inferSelect): LegacyCertificate {
  const inputs = parseJson(row.calculationInputs);
  const stored = parseJson(row.calculationResult) as { designThicknessMm?: unknown } | undefined;
  const storedThicknessMm = typeof stored?.designThicknessMm === "number" ? stored.designThicknessMm : null;

  let storedInputHash: string | null = null;
  try {
    if (inputs !== undefined && inputs !== null) storedInputHash = canonicalWithHash(inputs).hash;
  } catch {
    storedInputHash = null;
  }

  let screenToday: LegacyCertificate["screenToday"] = "inputs_unreadable";
  let screenReasons: string[] = [];
  let thicknessTodayMm: number | null = null;
  if (inputs !== undefined && inputs !== null) {
    const outcome = screenDesign(inputs);
    if (outcome.inScope) {
      screenToday = "in_scope";
      thicknessTodayMm = outcome.result.designThicknessMm;
    } else {
      screenToday = "refused";
      screenReasons = outcome.reasons.map(r => r.message);
    }
  }

  return {
    designId: row.id,
    certificateRef: row.certificateRef,
    userId: row.userId,
    projectName: row.projectName,
    siteLocation: row.siteLocation,
    clientName: row.clientName,
    paymentStatus: row.paymentStatus,
    certificateIssuedAt: row.certificateIssuedAt ? new Date(row.certificateIssuedAt).toISOString() : null,
    packEmailStatus: row.packEmailStatus,
    customerEmail: row.customerEmail,
    status: "legacy_unverified",
    storedInputHash,
    storedThicknessMm,
    screenToday,
    screenReasons,
    thicknessTodayMm,
    thicknessDiffers: storedThicknessMm === null || thicknessTodayMm === null ? null : storedThicknessMm !== thicknessTodayMm,
  };
}

/** Read-only. Changes nothing. */
export async function listLegacyCertificates(db: Db): Promise<LegacyCertificate[]> {
  const rows = await db.select().from(designs).where(eq(designs.certificateIssued, true)).orderBy(desc(designs.id));
  return rows.map(describeLegacy);
}
