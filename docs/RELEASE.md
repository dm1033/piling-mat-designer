# Release checklist for the standalone calculator

The five pull requests build on one another. Use their reviewed changes together in order. Check the base of each dependent request after merging its predecessor, especially if using a squash merge. Release from a single reviewed commit. Never publish an intermediate revision with the old automatic issue path. Resolve the alternative draft #15 before running migration 0007.

## Decisions before taking orders

| Responsible person | Evidence to record privately |
| --- | --- |
| David | The [calculation review](CALCULATIONS.md), licensed clause and table checks, manufacturer sources and dates, and independent examples for each subgrade with and without reinforcement. Passing software tests alone cannot validate a design method. |
| David and insurer | Named reviewer, scope, evidence intake, review procedure, check certificate, drawings, limitations, credentials, cover and use of the consultancy's assets. Confirm the public contact address and receipt replies reach `david@temporaryworksconsulting.com`. |
| David and legal adviser | Price and applicable taxes, written turnaround or the proposed reasonable-time wording, terms, cancellation workflow, refunds, liability, controller details, processors and international safeguards, retention and complaints. Review the sample policy text before publishing it. |
| Hosting operator with David’s permission | Correct Manus checkpoint or portable release, private database and object backups, tested restore, least-privilege grants, TLS, proxy forwarding, authentication, verified owner ID and MFA. Use [DEPLOYMENT.md](../DEPLOYMENT.md) for setup, monitoring and rollback. |
| David and test operator | Both customer journeys in **Stripe’s actual sandbox** with a real test inbox and private archive. Record the order references, payment and refund results, status transitions and PDF digest. Do not post customer records, mail contents, secrets or storage URLs in GitHub. |

Separate authorisation is required before accessing production data, live Stripe keys or DNS. Keep live sales disabled through verification. Bring up the free service first with the reviewed method and clear limits. If the method is still awaiting review, use the maintenance fallback in the runbook.

## Main site and canonical URLs

At the 21 December 2026 inspection, both `/bre470` and `/bre470.html` on the consultancy domain returned 200. The page declares `https://www.temporaryworksconsulting.com/bre470.html` as canonical. Keep that as the consultancy’s own guidance and service page, with its own explanation, site duties and route to bespoke advice. If practical, redirect the extensionless alias to the chosen URL with the full query. Any later change of canonical must also update internal links, sitemap and redirects.

The standalone home page describes the review service and example pack. Its self-canonical is `https://www.bre470pilingmatdesign.com/`. The interactive tool self-canonicalises to `https://www.bre470pilingmatdesign.com/calculator`. Give guidance and articles distinct copy and intent. A shared calculation library does not require a shared canonical. If the consultancy later duplicates the entire interactive page, consolidate it at the standalone calculator and link or redirect the duplicate there.

The Express service preserves campaign parameters during redirects. Tags and the sitemap use only clean URLs. Public HTML and JSON-LD come from the same route list. Private pages return `noindex`, no page graph and no pre-rendered account data. API and admin access still depend on the server’s access controls.

1. Replace the main site's separate `#bre-buy` payment link, its fallback and any JavaScript that rewrites it. Use a link to the application once it is live. A standalone Payment Link cannot bind a purchase to the authenticated calculation. Reconcile any earlier payments separately with permission. Never send plant data, email or a reference in campaign parameters.
2. Publish the same reviewed [engine version](CALCULATIONS.md) on both sites. Until then, avoid asserting that both deployed tools run the same release. Have the customer check and re-enter site data in the standalone tool before paying.
3. Open the existing body and footer links from [the consultancy page](https://www.temporaryworksconsulting.com/bre470) on a returning device and a new browser. Both should end on HTTPS www with `utm_source=temporaryworksconsulting`, `utm_medium=referral` and respectively `utm_campaign=bre470design` and `utm_campaign=footer`. Check a meaningful 200 page, health JSON, apex redirect and the custom 404.
4. Submit the [public sitemap](https://www.bre470pilingmatdesign.com/sitemap.xml) after release. Inspect the canonical, rendered text and structured data in Search Console. The Product offer is GBP 300.00. Check the displayed price against Checkout. Avoid zero-total discounts for this paid workflow. Check social previews on Home and Calculator. Regenerate the two 1200 × 630 cards with `pnpm build`, `pnpm build:social` and a final `pnpm build` if the artwork changes.

Suggested replacement link for the separate main-site source, after cutover and removal of its payment handler.

```html
<a href="https://www.bre470pilingmatdesign.com/calculator?utm_source=temporaryworksconsulting&amp;utm_medium=referral&amp;utm_campaign=bre470design">
  Submit for engineering review — £300.00
</a>
```

## Trust and paid-service terms

The [company’s public Trustpilot profile](https://uk.trustpilot.com/review/www.temporaryworksconsulting.com) had no published reviews at inspection. The site links to it without a score, stars, testimonials or rating markup. Use only verifiable feedback for this business with permission to reproduce it. The logo, photograph and [David's portrait](https://www.temporaryworksconsulting.com/about.html) come from the consultancy site.

The draft terms set no fixed turnaround. Customers with deadlines must agree dates in writing before paying. Compare the new text with the [consultancy terms](https://www.temporaryworksconsulting.com/terms.html). Review the [ICO information checklist](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/) and the [Consumer Contracts Regulations](https://www.legislation.gov.uk/uksi/2013/3134/part/3) including regulations 29, 30, 34 and 36. Obtain legal advice on applicability and any changes in force at release.

The proposed service treats a consumer’s request for early performance separately from a business purchase. Without that request, work waits until the first UK midnight after 14 complete days following confirmation of payment. The owner can still reject and refund. The buyer receives the accepted terms and chosen start in the receipt. A rejection triggers a full refund of the amount actually paid. Other consumer cancellation and complaint requests go to the named contact for human handling. Check the inbox before starting or issuing and arrange a documented process for any statutory reimbursement. Preserve each accepted version when revising the terms.

## Counting activity

The owner dashboard shows 30 UTC calendar days including today. Browser events are approximate site-wide totals. Use different databases for staging and live operation. Disable request-body and query logging for private routes and counters at the host and proxy. Set appropriate access-log retention. No analytics cookie or third-party tracking script is used.

| Event | Source |
| --- | --- |
| `calculation_run` | First valid or warning result stable for 650 ms per calculator visit or reset. Refusal and individual keystrokes are excluded. |
| `quote_clicked` | Activation of the working-platform quote link. This measures interest in requesting a quote. |
| `checkout_started` | One server-created design Checkout Session linked to an order. |
| `payment_completed` | One verified payment transition per design. Later refunds do not rewrite history. |

The browser sends only the event name with credentials and referrer omitted. DNT and Global Privacy Control suppress browser counts. `ANALYTICS_ENABLED=0` discards these requests. The two payment measures are derived from operational records for the configured Stripe mode. They exclude CPD purchases. Do not interpret these four counts as a joined, person-level conversion funnel.

## Verification boundaries

The [interface checks](INTERFACE.md) and `pnpm test:journey` run on loopback. The journey uses a local HTTPS OpenID Connect provider, a Stripe HTTP fixture with signed events, a temporary HTTPS object store and verified STARTTLS. It checks the browser flow, identity separation, delivery, replay, archive read-back, mismatched bytes and refunds. It cannot verify actual provider credentials, MFA, card processing, domain certificates, mailbox reputation, object retention or the live referral. Record the staging and public checks separately.

## Local verification on 21 December 2026

- Frozen installation, type check and production build passed. Vitest reported 219 passed and four explicitly skipped worked examples. The separate MySQL suite passed eight tests. The browser, print and full journey checks passed.
- MySQL 8.4 applied nine migrations to an empty database. A repeat run applied no additional entries. The restricted application role could issue and read, and could not update the archive or events. The four additional triggers denied changes and deletes by the test database administrator.
- The unprivileged read-only Docker container served all 16 public pages. An isolated TLS reverse proxy exercised the intended host names and both campaigns on loopback. The machine's dependency proxy needed its own CA mounted at installation only. Type checking and bundling ran with the build network disabled.
- A new Chromium profile was used for each Lighthouse 13.0.3 mobile run against the production image on loopback with checkout and authentication disabled. Scores apply to this local build. Repeat with production routing, sign-in and the deployed infrastructure.

| Page | Performance, three runs | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Home | 95, 96, 96 | 100 each | 100 each | 100 each |
| Calculator | 97, 98, 98 | 100 each | 100 each | 100 each |

Automated accessibility checks do not establish full WCAG 2.1 AA conformance. Complete the keyboard, zoom, device and assistive technology checks in the [interface handover](INTERFACE.md).
