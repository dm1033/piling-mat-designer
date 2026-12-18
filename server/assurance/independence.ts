/**
 * Who may sign a revision, in which role. Pure functions: no database, no
 * clock, so every rule can be read and tested on its own.
 *
 * The rules implement the assurance review's requirements: named engineers
 * with explicit grants, designer / checker / approver separation, and
 * independence that tightens with the BS 5975 check category. Being an admin
 * is not an input to any of them.
 *
 * DECISIONS HERE ARE PROVISIONAL and are David Miller's to confirm before
 * release. They are listed in docs/engineering-signoff.md.
 */
import type { EngineeringRole } from "../../drizzle/schema";

export const CHECK_CATEGORIES = [0, 1, 2, 3] as const;
export type CheckCategory = (typeof CHECK_CATEGORIES)[number];

/** Provisional: the approver may not also be the designer or the checker. */
export const APPROVER_MUST_BE_A_THIRD_PERSON = true;

export interface GrantView {
  id: number;
  userId: number;
  role: EngineeringRole;
  maxCategory: number;
  organisation: string;
  revokedAt: string | null;
}

export interface SignoffView {
  role: EngineeringRole;
  decision: "accepted" | "rejected";
  userId: number;
  organisation: string;
  checkCategory: number;
  inputHash: string;
  resultHash: string;
}

export interface SigningContext {
  role: EngineeringRole;
  decision: "accepted" | "rejected";
  signerUserId: number;
  /** The signer's grant for this role, or undefined if they hold none */
  grant: GrantView | undefined;
  /** Category the signer states they are signing under */
  checkCategory: number;
  /** Hashes the signer states they are signing */
  inputHash: string;
  resultHash: string;
  revision: {
    isCurrent: boolean;
    inputHash: string;
    resultHash: string;
    /** Sign-offs already recorded on this revision */
    signoffs: SignoffView[];
  };
  /** Everyone who has authored a revision of, or signed as designer on, this design */
  involvedInDesign: number[];
}

export type SigningVerdict = { ok: true } | { ok: false; code: SigningRefusal; reason: string };

export type SigningRefusal =
  | "no_grant"
  | "grant_revoked"
  | "grant_wrong_holder"
  | "category_invalid"
  | "category_above_grant"
  | "revision_superseded"
  | "hash_mismatch"
  | "already_decided"
  | "revision_rejected"
  | "out_of_sequence"
  | "category_changed"
  | "not_independent";

const refuse = (code: SigningRefusal, reason: string): SigningVerdict => ({ ok: false, code, reason });

const sameOrganisation = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

export function maySign(ctx: SigningContext): SigningVerdict {
  const { role, grant, revision } = ctx;

  if (!grant) return refuse("no_grant", `No ${role} grant is recorded for this person.`);
  if (grant.userId !== ctx.signerUserId || grant.role !== role) {
    return refuse("grant_wrong_holder", "That grant belongs to someone else or to another role.");
  }
  if (grant.revokedAt) return refuse("grant_revoked", `This person's ${role} grant has been revoked.`);

  if (!CHECK_CATEGORIES.includes(ctx.checkCategory as CheckCategory)) {
    return refuse("category_invalid", "Check category must be 0, 1, 2 or 3.");
  }
  if (ctx.checkCategory > grant.maxCategory) {
    return refuse("category_above_grant", `This person's ${role} grant covers up to category ${grant.maxCategory}.`);
  }

  if (!revision.isCurrent) {
    return refuse("revision_superseded", "This revision has been superseded. Only the current revision can be signed.");
  }
  if (ctx.inputHash !== revision.inputHash || ctx.resultHash !== revision.resultHash) {
    return refuse("hash_mismatch", "The content being signed is not the content of this revision.");
  }

  const prior = (r: EngineeringRole) => revision.signoffs.find(s => s.role === r);
  if (prior(role)) return refuse("already_decided", `A ${role} decision is already recorded for this revision.`);
  if (revision.signoffs.some(s => s.decision === "rejected")) {
    return refuse("revision_rejected", "This revision has been rejected. A new revision is needed.");
  }

  const designer = prior("designer");
  const checker = prior("checker");

  if (role === "designer") return { ok: true };

  if (!designer) return refuse("out_of_sequence", "The designer has not signed this revision.");
  if (ctx.checkCategory !== designer.checkCategory) {
    return refuse(
      "category_changed",
      `The designer signed under category ${designer.checkCategory}. If that category is wrong, reject the revision.`,
    );
  }

  if (role === "checker") {
    if (ctx.signerUserId === designer.userId) {
      return refuse("not_independent", "The checker cannot be the designer.");
    }
    if (ctx.checkCategory >= 2 && ctx.involvedInDesign.includes(ctx.signerUserId)) {
      return refuse(
        "not_independent",
        "For category 2 and above the checker must not have been involved in any revision of this design.",
      );
    }
    if (ctx.checkCategory >= 3) {
      if (!grant.organisation.trim() || !designer.organisation.trim() || sameOrganisation(grant.organisation, designer.organisation)) {
        return refuse("not_independent", "For category 3 the checker must be from a different organisation from the designer.");
      }
    }
    return { ok: true };
  }

  // approver
  if (!checker) return refuse("out_of_sequence", "The checker has not signed this revision.");
  if (APPROVER_MUST_BE_A_THIRD_PERSON && (ctx.signerUserId === designer.userId || ctx.signerUserId === checker.userId)) {
    return refuse("not_independent", "The approver cannot be the designer or the checker.");
  }
  return { ok: true };
}

export type ReviewState =
  | "awaiting_designer"
  | "awaiting_checker"
  | "awaiting_approver"
  | "approved"
  | "rejected";

/** Where a revision stands, from its sign-offs alone. */
export function reviewStateOf(signoffs: Pick<SignoffView, "role" | "decision">[]): ReviewState {
  if (signoffs.some(s => s.decision === "rejected")) return "rejected";
  const has = (r: EngineeringRole) => signoffs.some(s => s.role === r && s.decision === "accepted");
  if (!has("designer")) return "awaiting_designer";
  if (!has("checker")) return "awaiting_checker";
  if (!has("approver")) return "awaiting_approver";
  return "approved";
}
