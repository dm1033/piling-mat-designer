import { describe, it, expect } from "vitest";
import { earliestReview } from "./terms";
import {
  TERMS_VERSION,
  receiptTerms,
  earlyRequest,
  laterRequest,
  startChoices,
} from "../shared/terms";
import { REVIEW_NOTICE } from "../shared/review";
import { REFUND, TIMING } from "../shared/service";

describe("Review start and the durable copy of the terms", () => {
  it.each([
    ["2026-03-15T12:00:00Z", "2026-03-29T23:00:00.000Z"],
    ["2026-05-31T23:30:00Z", "2026-06-15T23:00:00.000Z"],
    ["2026-10-11T12:00:00Z", "2026-10-26T00:00:00.000Z"],
    ["2026-12-21T23:59:59Z", "2027-01-05T00:00:00.000Z"],
    ["2028-02-15T01:00:00Z", "2028-03-01T00:00:00.000Z"],
  ])("holds review over 14 full UK calendar days after %s", (paid, first) => {
    expect(
      earliestReview("consumer_later", new Date(paid))?.toISOString()
    ).toBe(first);
  });
  it.each(["business", "consumer_now", null] as const)(
    "does not add a hold for %s",
    choice => {
      expect(earliestReview(choice, new Date())).toBeNull();
    }
  );
  it.each(startChoices)(
    "includes only the request the buyer made (%s)",
    choice => {
      const text = receiptTerms(TERMS_VERSION, choice);
      for (const line of [
        TERMS_VERSION,
        REVIEW_NOTICE,
        REFUND,
        TIMING,
        "Model cancellation notice",
        "£299.99",
      ])
        expect(text).toContain(line);
      expect(text.includes(earlyRequest)).toBe(choice === "consumer_now");
      expect(text.includes(laterRequest)).toBe(choice === "consumer_later");
    }
  );
  it("never sends the latest document for an unrecognised historic version", () => {
    expect(() => receiptTerms("other", "business")).toThrow(
      "Unknown terms version"
    );
  });
});
