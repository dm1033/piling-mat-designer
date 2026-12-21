import { TRPCError } from "@trpc/server";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import {
  act,
  customerStatus,
  lookup,
  reply,
  replyInput,
  reviewerAction,
} from "./workflow";

// Per-procedure so a batched request cannot bypass the lookup budget.
// Also apply a shared limit at the edge for multi-instance deployments.
const attempts = new Map<string, { reset: number; count: number }>();
const lookupProcedure = publicProcedure.use(({ ctx, next }) => {
  const now = Date.now();
  const ip = ctx.req.ip || "unknown";
  let current = attempts.get(ip);
  if (!current || current.reset <= now) {
    if (attempts.size >= 10000) {
      attempts.forEach((entry, address) => {
        if (entry.reset <= now) attempts.delete(address);
      });
      if (attempts.size >= 10000)
        throw new TRPCError({ code: "TOO_MANY_REQUESTS" });
    }
    current = { reset: now + 60_000, count: 0 };
    attempts.set(ip, current);
  }
  if (++current.count > 20)
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Please wait a minute before trying again.",
    });
  return next();
});

export const reviewRouter = router({
  // POST only. Checkout email must never appear in URLs, referrers or query logs.
  status: lookupProcedure
    .input(lookup)
    .mutation(({ input }) => customerStatus(input)),
  reply: lookupProcedure
    .input(replyInput)
    .mutation(({ input }) => reply(input)),
  action: adminProcedure
    .input(reviewerAction)
    .mutation(async ({ input, ctx }) => {
      await act(ctx.user, input);
      return { ok: true };
    }),
});
