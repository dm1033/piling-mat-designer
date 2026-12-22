import { and, count, eq, gte, sql } from "drizzle-orm";
import type { Express } from "express";
import { z } from "zod";
import { dailyCounts, designs, reviewEvents } from "../drizzle/schema";
import { browserEvents } from "../shared/analytics";
import { publicOrigin } from "./_core/origin";
import { getDb } from "./db";
import { database } from "./review/store";

const browserMetric = z.strictObject({ event: z.enum(browserEvents) });

export function registerCounts(app: Express) {
  // An instance-wide write budget, with no IP, cookie or browser index.
  let until = 0,
    writes = 0;
  app.post("/api/count", async (req, res) => {
    if (
      req.get("dnt") === "1" ||
      req.get("sec-gpc") === "1" ||
      process.env.ANALYTICS_ENABLED === "0"
    )
      return res.sendStatus(204);
    const input = browserMetric.safeParse(req.body);
    if (
      !input.success ||
      !req.is("application/json") ||
      req.originalUrl !== "/api/count"
    )
      return res.sendStatus(400);
    try {
      if (req.get("origin") !== publicOrigin()) return res.sendStatus(403);
      const now = new Date();
      if (+now >= until) {
        until = +now + 1000;
        writes = 0;
      }
      if (++writes > 100) return res.sendStatus(429);
      const db = await getDb();
      if (db)
        await db
          .insert(dailyCounts)
          .values({
            day: now.toISOString().slice(0, 10),
            event: input.data.event,
            total: 1,
          })
          .onDuplicateKeyUpdate({
            set: { total: sql`${dailyCounts.total} + 1` },
          });
    } catch {
      // Best effort. No payload logging and no retry loop on a visitor's device.
      console.warn("[Counts] Aggregate unavailable");
    }
    res.sendStatus(204);
  });
}

// Session binding happens once. The immutable payment transition happens once.
// Reading them directly prevents success-page reloads and webhook replays
// from increasing conversion counts or letting metrics block a payment.
export async function serviceCounts(now = new Date()) {
  const db = await database();
  const first = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29)
  );
  const since = first.toISOString().slice(0, 10);
  const sandbox = process.env.STRIPE_MODE !== "live";
  const [totals, [sessions], [payments]] = await Promise.all([
    db
      .select({
        event: dailyCounts.event,
        total: sql<number>`sum(${dailyCounts.total})`.mapWith(Number),
      })
      .from(dailyCounts)
      .where(gte(dailyCounts.day, since))
      .groupBy(dailyCounts.event),
    db
      .select({ total: count() })
      .from(designs)
      .where(
        and(gte(designs.checkoutStartedAt, first), eq(designs.sandbox, sandbox))
      ),
    db
      .select({ total: count() })
      .from(reviewEvents)
      .innerJoin(designs, eq(designs.id, reviewEvents.designId))
      .where(
        and(
          gte(reviewEvents.createdAt, first),
          eq(reviewEvents.action, "payment"),
          eq(reviewEvents.state, "PAID_AWAITING_REVIEW"),
          eq(designs.sandbox, sandbox)
        )
      ),
  ]);
  const sum = (event: (typeof browserEvents)[number]) =>
    totals.find(r => r.event === event)?.total ?? 0;
  return {
    since,
    sandbox,
    enabled: process.env.ANALYTICS_ENABLED !== "0",
    events: {
      calculation_run: sum("calculation_run"),
      checkout_started: sessions.total,
      payment_completed: payments.total,
      quote_clicked: sum("quote_clicked"),
    },
  };
}
