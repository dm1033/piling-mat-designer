import { describe, it, expect } from "vitest";
import {
  describeBrief,
  importBrief,
  reference,
  mailDraft,
  example,
  type Brief,
} from "./brief";
import { emptyForm } from "@/lib/calculator-form";
import { calculateDesign } from "@shared/bre470-calc";
import { platformSheet } from "@shared/platform-sheet";
import { PRELIMINARY } from "@shared/review";
import { CONTACT } from "@shared/service";

function project(): Brief {
  return {
    reference: reference(),
    form: {
      ...emptyForm,
      cu: "40",
      slopePercent: "0",
      unusualLoading: "no",
      phiPlatform: "40",
      gammaPlatform: "20",
      W: "0.7",
      L1: "3.6",
      L2: "3.1",
      q1k: "140",
      q2k: "190",
    },
    info: {
      name: "Test",
      email: "person@example.test",
      company: "Example Ltd",
      project: "Example",
      location: "Fiction",
      configuration: "Test plant",
      loading: "Test sheet",
      ground: "GI test",
      layout: "Layout A",
      material: "Spec A",
      notes: "",
    },
  };
}
describe("Local, unpaid enquiry", () => {
  it("preserves the inputs and keeps the reference separate from approval or payment", () => {
    const b = project(),
      body = describeBrief(b);
    expect(body).toContain(PRELIMINARY);
    expect(body).not.toMatch(/300 mm|approved|certificate|paid|ISSUED/i);
    expect(importBrief("Dear David,\n" + body + "\nThank you")).toEqual(b);
    const mail = mailDraft(b.reference, body);
    expect(mail.attach).toBe(false);
    expect(new URL(mail.href).searchParams.get("body")).toBe(body);
    expect(mail.href.startsWith("mailto:" + CONTACT + "?")).toBe(true);
  });
  it("keeps user text out of the recipient and subject, with an explicit fallback for long drafts", () => {
    const b = project();
    b.info.notes = "New line\r\nBcc: other@example.test &cc=bad@example.test";
    const draft = mailDraft(b.reference, describeBrief(b));
    expect(new URL(draft.href).searchParams.has("cc")).toBe(false);
    expect(new URL(draft.href).searchParams.get("body")).not.toContain("\nBcc");
    expect(mailDraft(b.reference, "x".repeat(2100)).attach).toBe(true);
    expect(() => mailDraft(b.reference + "\r\nBcc: bad", "")).toThrow();
  });
  it("rejects duplicate keys, incomplete briefs, invented results and blank supplier pressures", () => {
    const b = project(),
      body = describeBrief(b);
    for (const s of [
      body + body,
      body.replace("Email:", "Email: invalid\nEmail:"),
      body.replace("END /", "D = 100 mm\nEND /"),
      body.slice(0, -4),
      body.replace("Pressure q2k (kPa): 190", "Pressure q2k (kPa): "),
    ])
      expect(() => importBrief(s)).toThrow();
    b.form.q1k = "";
    expect(() => describeBrief(b)).toThrow();
  });
  it("returns a bespoke enquiry when scope is exceeded", () => {
    const b = project();
    b.form.slopePercent = "11";
    const body = describeBrief(b);
    expect(body).toContain("Bespoke assessment required");
    expect(importBrief(body)).toEqual(b);
  });
  it("refuses incomplete or malformed data even after a scope refusal", () => {
    const b = project();
    b.form.slopePercent = "11";
    const body = describeBrief(b);
    for (const [field, value] of [
      ["Pressure q2k (kPa): 190", "Pressure q2k (kPa): 0"],
      ["Unusual loading: no", "Unusual loading: "],
      ["Track width W (m): 0.7", "Track width W (m): 99"],
    ]) {
      expect(body).toContain(field);
      expect(() => importBrief(body.replace(field, value))).toThrow();
    }
    b.form.useReinforcement = true;
    expect(() => describeBrief(b)).toThrow();
    b.form.Tult = "30";
    b.form.subgradeType = "granular";
    expect(() => describeBrief(b)).toThrow();
  });
  it("does not derive load cases, site edges or thickness from the example", () => {
    const a = example(false, false, false);
    for (const view of ["section", "case1", "case2"] as const) {
      const labels = platformSheet(a, view)
        .filter(m => m.kind === "text")
        .map(m => m.value)
        .join(" ");
      expect(labels).toContain("W = 0.7 m");
      expect(labels).not.toMatch(/2 m margin|300 mm|NaN|undefined/);
      expect(labels).toContain(
        view === "section"
          ? "D = pending"
          : view === "case1"
            ? "140 kPa"
            : "190 kPa"
      );
    }
  });
  it("uses the original regression data and preserves the refusal for granular set A", () => {
    expect(calculateDesign(example(true, false, false)).status).toBe("refuse");
    for (const g of [false, true])
      for (const r of [false, true]) {
        const base = example(g, r, false);
        const compared = example(g, r, true);
        expect(compared).toEqual({
          ...base,
          q1k: base.q1k * 1.5,
          q2k: base.q2k * 1.5,
        });
        expect(calculateDesign(compared).status).not.toBe("refuse");
      }
  });
});
