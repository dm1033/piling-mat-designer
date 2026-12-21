// The browser can never submit a checkout or payment metric.
export const browserEvents = ["calculation_run", "quote_clicked"] as const;
export type BrowserEvent = (typeof browserEvents)[number];
export const eventLabels = {
  calculation_run: "Calculations run",
  checkout_started: "Checkouts started",
  payment_completed: "Payments completed",
  quote_clicked: "Quote clicks",
} as const;
