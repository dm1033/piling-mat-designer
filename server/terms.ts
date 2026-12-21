import type { StartChoice } from "../shared/terms";

// An express early start is optional for a consumer. Count calendar days in
// the UK, not 14 × 24 hours after Checkout. Preserve the separate reject
// and refund path throughout this period.
export function earliestReview(choice: StartChoice | null, paid: Date) {
  if (choice !== "consumer_later") return null;
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(paid);
  const part = (type: string) => Number(date.find(p => p.type === type)?.value);
  const midnight = Date.UTC(part("year"), part("month") - 1, part("day") + 15);
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hourCycle: "h23",
    hour: "2-digit",
  });
  // The UK switches at 01:00 UTC. A 00:00 UTC reading of 01:00 means BST.
  return new Date(midnight - Number(hour.format(midnight)) * 3_600_000);
}
