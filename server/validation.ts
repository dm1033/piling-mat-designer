import { TRPCError } from "@trpc/server";
import { OUT_OF_SCOPE_MESSAGE, screenDesign } from "../shared/design-screening";

/**
 * Server-side gate for anything that will be stored, charged for or issued.
 *
 * Reruns the calculation from validated inputs and refuses whatever the
 * shared screen refuses. The rules themselves live in
 * shared/design-screening.ts so the on-screen calculator applies the same
 * ones; this wrapper keeps the throwing interface the assurance review's
 * containment candidate introduced.
 */
export function validateAndCalculate(raw: unknown) {
  const outcome = screenDesign(raw);
  if (!outcome.inScope) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `${OUT_OF_SCOPE_MESSAGE} ${outcome.reasons.map(r => r.message).join(" ")}`.trim(),
    });
  }
  return { inputs: outcome.inputs, result: outcome.result };
}
