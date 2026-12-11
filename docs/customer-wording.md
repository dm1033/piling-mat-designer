# Customer-facing wording: what changed and what is left for David Miller

Status: draft for review. Nothing here is released. The paid checkout is closed
in code (`PAID_DESIGN_CHECKOUT_OPEN = false`) and official issuance is held
(`server/issuance-hold.ts`).

## Why the wording changed

The public pages described a product the application no longer provides while
the hold is in place, and made claims that were never supported:

- a design pack on sale at a fixed price, delivered instantly by email;
- a "signed check certificate" produced on payment with no review by a person;
- "compliance", "certified" and "check your own design" language;
- search-engine markup offering the pack `InStock` with a 4.9 rating from one
  review;
- statements that rig track pressures are filled in automatically (the
  calculator now asks the user to enter and confirm them).

## What the public pages say now

| Subject | Wording now |
| --- | --- |
| What the tool is | A free preliminary calculator for BR 470 working platform thickness. |
| Status of a result | Preliminary, not checked by an engineer, not a design, not for construction. |
| Design packs | Cannot be bought online at present; contact us to have a design reviewed. No price is shown. |
| Who signs | A pack records a named designer, checker and approver. No claim that any particular person signs every design. |
| Turnaround | No "instant" or "same day" promise. |
| Search markup | Organization, FAQPage and WebApplication (free). The Product block, its price and its rating are removed. |

Files changed: `client/index.html`, `client/public/manifest.json`,
`client/src/pages/Home.tsx`, `ForContractors.tsx`, `Partner.tsx`, `Blog.tsx`,
`BlogArticle.tsx`, `CPD.tsx`, `Account.tsx`, the three admin design pages,
`client/src/data/blog-articles.ts` (product sections only) and the pack email
in `server/email.ts` (not sent by anything while issuance is held).

`server/customer-wording.test.ts` fails the build if the withdrawn claims come
back while the checkout is closed. When the checkout is reopened that test
must be revisited deliberately; it is not meant to be deleted in passing.

## Not changed, and why

These need a decision from David Miller. They were left alone because they are
engineering statements, legal terms or commercial choices.

### 1. Terms

- This application has **no terms page**. Before the hold, a customer could pay
  without being shown any terms of sale, limits of use or refund position.
- The main site's `terms.html` (temporaryworksconsulting.com, last updated
  2026-08-07) covers "Digital products and books" in general words. It does not
  mention the BRE470 calculator, preliminary results, or design packs.
- No terms have been drafted here. Terms of sale and limits of liability for an
  engineering deliverable should be written or approved by David Miller and
  his professional indemnity insurer or legal adviser. Points they will need to
  cover: status of a free preliminary result; what a design pack is and is not;
  the customer's responsibility for the inputs (rig data, ground data); who the
  designer, checker and approver are; refunds once review has started; how
  superseded revisions are withdrawn.
- Recommendation: do not reopen the checkout until a terms page exists and the
  checkout shows it before payment.

### 2. Technical statements in the blog articles

The explanations of the BR 470 method in `client/src/data/blog-articles.ts`
were not edited. Some do not match what the calculator does, or state figures
that cannot be confirmed here without the BR 470 document:

| Article | Statement | Note |
| --- | --- | --- |
| how-to-design-working-platform | "load factor γF (typically 1.26)", "γF = 1.26" | The calculator multiplies track pressures by 2.0 / 1.5 (no platform) and 1.6 / 1.2 (with platform). |
| digitising-bre470-platform-design | "partial factors (BRE470 Table A.2, 1.5 on bearing capacity, 1.0 on loads)" | Does not match the calculator's factors above. |
| digitising-bre470-platform-design | "load spread angle (BRE470 Table A.1, typically 53° for granular fill)" | The calculator uses a punching-shear method, not a load spread angle. |
| digitising-bre470-platform-design | "Meyerhof's bearing capacity equations"; "typically CBR > 10%" | Not something the calculator takes or checks. |
| how-to-design-working-platform | "a cu of 20-40 kPa is often assumed for soft to firm clay" | Could be read as permission to design without a ground investigation. |
| piling-rig-track-pressures | "Track pressures typically 140-190 kPa" and similar ranges | Indicative figures presented without a source. |
| piling-rig-track-pressures | "a geogrid ... can reduce the required thickness by 20-30%" | No source; the calculator's result depends on the inputs. |

Each needs either a correction against BR 470 or removal. See also the method
questions in `docs/engine-verification.md`.

### 3. Names and titles

- CPD talk title "BRE470 Compliance Made Simple" (Partner, For Contractors,
  CPD and one article). Left as a product name; it sits awkwardly beside the
  removal of "compliance" claims elsewhere.
- "Designed for companies like" followed by eight named contractors on the For
  Contractors page. It does not say they are customers, but a reader may take
  it that way.

### 4. Wording inside the design pack itself

The PDF pack wording ("Official Design Pack", "FOR CONSTRUCTION") is produced
only by the issuing path, which is held. It is listed as a decision in
`docs/engineering-signoff.md` and was not changed here.

### 5. The other site

temporaryworksconsulting.com is a separate repository. Its wording changes are
in that repository's own pull request. Its Stripe payment link for the pack is
still live; whether to disable it is David Miller's decision.
