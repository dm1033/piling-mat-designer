import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getStripe, paymentsConfigured, stripeConfigured } from "../stripe";

// Local configuration checks only. Never construct a provider client.
vi.mock("stripe", () => ({ default: vi.fn() }));

beforeEach(() => {
  vi.stubEnv(
    "STRIPE_SECRET_KEY",
    ["sk", "live", crypto.randomUUID()].join("_")
  );
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + crypto.randomUUID());
  vi.stubEnv("OWNER_OPEN_ID", "fixture");
  vi.stubEnv("REVIEWER_NAME", "David Miller");
  vi.stubEnv("OWNER_EMAIL", "review@example.test");
  vi.stubEnv("SMTP_HOST", "mail.example.test");
  vi.stubEnv("SMTP_USER", "fixture");
  vi.stubEnv("SMTP_PASS", "fixture");
});

afterEach(() => vi.unstubAllEnvs());

it.each([undefined, "", "0", "true"])(
  "prevents new orders with live-shaped settings and a sales flag of %s",
  flag => {
    vi.stubEnv("STRIPE_MODE", "live");
    vi.stubEnv("LIVE_CHECKOUT_ENABLED", flag);
    expect(stripeConfigured()).toBe(true);
    expect(paymentsConfigured()).toBe(false);
    expect(() => getStripe("checkout")).toThrow(/unavailable/);
  }
);

it.each([undefined, "disabled", "test"])(
  "rejects retained live-shaped credentials in mode %s",
  mode => {
    vi.stubEnv("STRIPE_MODE", mode);
    vi.stubEnv("LIVE_CHECKOUT_ENABLED", "1");
    expect(stripeConfigured()).toBe(false);
    expect(paymentsConfigured()).toBe(false);
    expect(() => getStripe("checkout")).toThrow(/unavailable/);
  }
);
