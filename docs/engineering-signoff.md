# Engineering sign-off, revisions, audit trail and stored documents

Status: **built and tested, not released.** Issuance is held in code and no design pack
can be issued by this branch. Nothing here is a substitute for the designer's and checker's
professional judgement, and nothing here verifies the calculation method (see
`docs/engine-verification.md`: the engine is **not verified** against BR 470).

Several rules below are provisional. They are marked **Decision for David Miller** and are
listed together at the end. They were chosen as the more cautious option so that nothing is
silently permitted; each is one line to change.

## What exists

| Area | Where | What it does |
|---|---|---|
| Grants | `server/assurance/grants.ts` | Records that a named person may sign as designer, checker or approver, up to a check category, with the organisation and the qualifications relied on. |
| Independence rules | `server/assurance/independence.ts` | One pure function, `maySign`, decides whether a sign-off is allowed. |
| Revisions | `server/assurance/revisions.ts` | Every set of inputs is a numbered revision with its result, both hashed. Revisions are never edited. |
| Sign-off | `server/assurance/revisions.ts` (`signRevision`) | Designer, then checker, then approver. Each signs the hashes of one revision. |
| Audit trail | `server/assurance/audit.ts` | Append-only, hash-chained list of every change, written in the same transaction as the change. |
| Stored documents | `server/assurance/issuance.ts` | The issued PDF's bytes and SHA-256 are stored once and served from storage. |
| Payments | `server/assurance/payments.ts` | Stripe event ledger; payment is bound to the design, price and customer; refunds and disputes reverse it. |
| Legacy report | `server/assurance/legacy.ts` | Read-only list of certificates generated before review existed. |
| Screen | `/engineering` (`client/src/pages/Engineering.tsx`) | Engineers review and sign; admins record grants, check the audit chain and read the legacy list. There is no issue button. |
| Migration | `drizzle/0007_engineering_assurance.sql` | Seven new tables and one new column. |

## Who can do what

- **Customer**: submits a design (revision 1), sees its status, and can download the stored
  document only when one exists for the current revision and payment stands.
- **Engineer with a grant**: can read paid designs, create a revision (designer grant only)
  and sign in the role and up to the category the grant covers.
- **Admin**: records and revokes grants, runs the audit-chain check, reads the legacy list
  and can read designs. **Admin status alone does not allow signing.** An admin cannot
  record a grant for themselves.

A grant requires an organisation and a stated basis of competence (at least ten characters),
and there can be one live grant per person and role. Revoking needs a reason. Grants are
never deleted; a revoked grant stays on record with who revoked it and why.

## Sign-off rules as built

1. Order is designer, checker, approver. A later role cannot sign before the earlier one.
2. Each signature is of one revision's input hash and result hash. Signing fails if the
   stored content no longer matches its hashes.
3. Only the current revision can be signed. A new revision supersedes the old one and
   **no signature carries forward**.
4. The designer sets the check category (0 to 3). The checker and approver sign at that
   category and need a grant that covers it.
5. The checker is never the designer.
6. Category 2 and 3: the checker must not have created any revision of the design.
7. Category 3: the checker's organisation must differ from the designer's.
8. The approver is a third person, neither designer nor checker. *(Provisional.)*
9. A rejection ends that revision. A new revision is needed.
10. One decision per role per revision. It cannot be changed or withdrawn.
11. Refused attempts are written to the audit trail as `signoff.refused`.

Rule 7 compares the organisation text recorded on the grants. It is as reliable as that
text. It is not a check that two firms are unconnected.

## Issuing a document

`issueRevision` refuses unless every one of these holds, in this order:

1. the release interlock (`server/issuance-hold.ts`) allows it. **It does not**: the function
   throws unconditionally and has no environment switch;
2. payment is completed and has not been refunded or disputed;
3. the current revision's content matches its hashes;
4. designer, checker and approver have all accepted that revision;
5. each signature's hashes match the revision;
6. each signer's grant is still live;
7. the person issuing is the approver who signed.

The PDF is then rendered **from the stored revision**, never from the editable design row,
and its bytes and SHA-256 are stored. A download re-checks the hash and is recorded. A
document is never regenerated: a second issue of the same revision is refused.

The PDF no longer carries a fixed signatory, a typed signature or an "I certify" statement.
It prints the recorded designer, checker and approver with dates, category and hashes.

## Audit trail

Each event stores the previous event's hash and its own hash over its content. An admin can
run the check from `/engineering` ("Audit trail") or by calling `engineering.audit.verify`.
It detects an edited event, a deleted event, a reordered event and a forged event inserted
with a recomputed hash.

What it cannot do on its own: a person with direct write access to the database could
rewrite the whole chain from some point forward. Two operational controls close that, and
both are for whoever runs the database:

- give the application's database user `SELECT` and `INSERT` only on `audit_events`,
  `design_revisions`, `revision_signoffs`, `issued_documents` and `payment_events`
  (no `UPDATE`, no `DELETE`);
- keep a copy of the head hash somewhere the application cannot write (for example, note it
  in the project file after each issue). A rewritten chain will not match it.

## How it was tested

- `pnpm test` with a database: **333 passed, 1 todo** across 15 files.
  Without a database the 92 database tests are skipped and reported as skipped.
- `pnpm test:db` runs the assurance tests and **fails** if no test database is configured,
  so a skipped run cannot be mistaken for a pass.
- The database tests run against a real MariaDB 10.11 with the real migrations. They use
  only synthetic people and designs, never send email and never produce a real certificate.
- Fault injection: 35 deliberate faults were introduced one at a time into
  `server/assurance/*` (a removed independence rule, a removed lock, a skipped hash check
  and so on). **34 of 35 made a test fail.** The remaining one removes an early
  duplicate-event check that a database unique key also enforces, so behaviour does not
  change and no test can tell the difference.
  The message of commit `7cf5e09` says all 35 were detected. That is wrong; 34 of 35 is the
  correct figure.
- The `/engineering` screen was driven in a real browser against a throwaway database:
  customer locked out; admin cannot sign or grant themselves; checker refused before the
  designer; three people sign; state reads "Signed by all three — not issued (issuance
  held)"; no issue or download control exists; a revision supersedes and clears
  signatures; out-of-scope inputs are refused; audit chain intact; no page errors; no
  sideways scroll at phone width.

Not tested here: the production database engine. The host's database may not be MariaDB
(it may be TiDB or MySQL). The code uses row locks, unique keys and conditional updates
only, no triggers, but `pnpm test:db` should be run once against a copy of the real engine
before release.

## Deploying this, when it is approved

1. Apply migration `0007_engineering_assurance.sql`. It creates the tables and inserts the
   audit chain's starting row. Without it the server cannot take a paid submission.
2. Restrict the application database user as described under "Audit trail".
3. In Stripe, add `charge.refunded`, `charge.dispute.created` and `charge.dispute.closed`
   to the webhook endpoint's events. Without them a refund or dispute will not reverse a
   payment in this system.
4. Record the first grants (see "First grants" below).
5. Run the legacy report and decide what to do about each record (below).

## Lifting the hold

The hold is two things in `server/issuance-hold.ts`:

- `assertOfficialIssuanceDisabled()` throws unconditionally. It is called first in
  `issueRevision` and first in the PDF generator.
- `PAID_DESIGN_CHECKOUT_OPEN = false` keeps the paid checkout closed, so no money is taken
  for something that cannot be delivered.

Neither has an environment variable or flag. Lifting the hold is a code change, reviewed
and merged on David Miller's explicit instruction, after the method has been verified and a
checker is in place. Several tests assert the hold is in force and will fail when it is
lifted; that is intended, and they are to be changed in the same reviewed commit.

## Certificates generated before review existed

Before this work, a PDF with a certification statement and a typed signature was generated
automatically on payment. The admin list on `/engineering` shows every such record with
today's screening result beside it. That result is triage, to help decide which to look at
first. **It is not a design check, and no historical record has been verified.**

The list has only been run against synthetic data. It needs to be run against the
production database by someone with access. Each record needs an engineer's decision.

## Decisions for David Miller

1. **Approver must be a third person** (rule 8). BS 5975 practice often has the TWC or a
   principal approve; if the designer or checker may also approve, set
   `APPROVER_MUST_BE_A_THIRD_PERSON` to `false` in `independence.ts`.
2. **First grants.** An admin cannot grant themselves, so the first grant needs a second
   admin, or a one-off procedure you choose and record.
3. **Revoked after signing.** Today a grant revoked after the person signed blocks issue.
   The alternative is that a signature stands if the grant was live when it was made.
4. **Who the independent checker is**, and for which categories.
5. **Organisation text** is free text for the category 3 rule. Decide whether that is
   enough or whether organisations should be a controlled list.
6. **Pack wording**: the title "Official Design Pack", the "FOR CONSTRUCTION" status and
   the absence of a certification statement.
7. **Legacy certificates**: their status and what customers who hold one are told.
8. **Screening limits** in `shared/design-screening.ts` need the designer's approval.
9. **Engine defects and method questions**: see `docs/engine-verification.md`.
10. **Release approval**: yours alone. Nothing in this branch records it or assumes it.
