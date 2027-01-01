import { z } from "zod";
import { TERMS_VERSION, LEGACY_TERMS_VERSION } from "../../shared/terms";
import type { PackRecord } from "../../shared/project-pack";

const field = z
  .string()
  .trim()
  .min(1)
  .max(1200)
  .refine(
    s =>
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(
        s
      ),
    "Remove control characters from the project record"
  );
export const packSchema = z
  .object({
    evidence: field,
    extent: field,
    risks: field,
    method: field,
    stop: field,
    testing: field,
    release: field,
  })
  .strict();
const recorded = z
  .object({
    version: z.literal("pack-1"),
    privateNotes: z.string().trim().min(1).max(3000),
    pack: packSchema,
  })
  .strict();

// The existing reviewNotes column is private, covered by the approval hash,
// and only accessible to the designated reviewer. Export an explicit allowlist
// of fields, never private notes or the full stored envelope.
export function recordReview(
  version: string | null,
  privateNotes: string,
  pack?: PackRecord
) {
  if (version === LEGACY_TERMS_VERSION || version == null) return privateNotes;
  if (version !== TERMS_VERSION || !pack)
    throw Error("Complete the project record before approval.");
  return JSON.stringify(
    recorded.parse({ version: "pack-1", privateNotes, pack })
  );
}
export function readProjectPack(
  version: string | null,
  reviewNotes: string | null
): PackRecord | null {
  if (version === LEGACY_TERMS_VERSION || version == null) return null;
  if (version !== TERMS_VERSION || !reviewNotes)
    throw Error("Project review record required");
  try {
    return recorded.parse(JSON.parse(reviewNotes)).pack;
  } catch {
    throw Error(
      "A complete, recorded project review is required for this revision."
    );
  }
}
