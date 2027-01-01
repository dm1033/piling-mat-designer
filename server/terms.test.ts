import { createHash } from "node:crypto";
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
        "£300.00",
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

it.each(startChoices)(
  "preserves the exact December 21 receipt for %s",
  choice => {
    const expected = {
      business:
        "51fffd8562bca8ed5199c08d0edd9ec1140311283136db7486c2b2764a46b7c7",
      consumer_now:
        "656566dd2a8be9a1647e12ff72676522d3247e03b52f20fb2694e0deaaf75a56",
      consumer_later:
        "07673c1647f85fd8afa6decbfe2d01d18d27a78fd2a5e32d367cbc8c5f0d9651",
    };
    const historic = receiptTerms("2026-12-21", choice);
    expect(createHash("sha256").update(historic).digest("hex")).toBe(
      expected[choice]
    );
    expect(historic).toContain("£299.99");
    expect(receiptTerms(TERMS_VERSION, choice)).toContain(
      "inspection and test plan"
    );
  }
);
