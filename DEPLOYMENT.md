# Restoring BRE470 Piling Mat Designer

**Recommendation** — Recover the existing Manus project first if David still controls it. Both public names reached a Manus 404 over HTTPS on 21 December 2026. Republishing the correct project may restore routing without changing any records. For an enduring deployment, the same application can run on an independent Node host with managed MySQL and private object storage.

**Release hold** — This is a staged change. Do not publish the old auto-issuing revision or enable charges during restoration. Keep the preliminary service separate from the paid release until David has checked the method, issue policy, external integrations, terms and turnaround. Any use of production data, live keys or DNS requires separate permission. This document records steps for the authorised operator. Nothing here confirms a deployment.

See [release checklist and public-site handover](docs/RELEASE.md) for the canonical URLs, main-site links, legal decisions, test coverage and evidence to record at cutover.

## Baseline and repeatable checks

At `d74a29d`, Node 24.22.3 and pnpm 10.4.1 installed the locked dependencies. `pnpm check`, `pnpm test` (96 tests in 8 files) and `pnpm build` all exited 0. Vite warned about missing analytics placeholders and a 903 kB entry chunk. The test suite expected payment to issue a certificate. Those green checks did not establish release readiness. There was no README or separate lint script.

Use Node 24 and the package manager version in package.json. Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
pnpm start
```

The free calculator can start with no credentials. An absent identity provider disables sign-in. Health is a process liveness check only. Verify the full customer journey separately. Use a fresh disposable local MySQL 8.4 database named with the suffix `_test`. Supply its URL through `TEST_DATABASE_URL` in the shell, never in a commit.

```sh
DATABASE_URL="$TEST_DATABASE_URL" pnpm exec drizzle-kit migrate
pnpm test:integration
pnpm test:browser
pnpm test:journey
```

The integration suite uses a local HTTP payment fixture, real Stripe SDK request encoding and webhook verification, Express and MySQL. It checks concurrent webhook retries and that payment never issues a PDF. It does not exercise a Stripe account. Run the browser checks against the latest build. Both need Chromium. The public checks use Poppler’s `pdftotext`. The full journey also needs OpenSSL and `TEST_DATABASE_URL`. It locally simulates the identity provider, hosted payments, object store and mail relay. It creates a temporary test certificate on disk for the child process and removes it on exit. Keep it off customer systems.

## Public trial while the engineering checks are pending

Use the [static trial runbook](docs/TRIAL.md) for the free demonstration and project enquiries. Publish only `dist/trial`. The separate owner desk needs account-level access controls on every file. Keep the order application offline until its checks are complete.

## Free calculator only

For an isolated free deployment, set these server variables. Keep it separate from the provider sandbox and any service reconciling earlier payments.

```ini
STRIPE_MODE=disabled
LIVE_CHECKOUT_ENABLED=0
AUTH_PROVIDER=disabled
ANALYTICS_ENABLED=0
PUBLIC_ORIGIN=https://www.bre470pilingmatdesign.com
```

No database, payment credentials or migrations are needed for this mode. Check that both `/api/trpc/design.product` and `/api/trpc/cpd.product` return `"available":false`. Verify that the calculator works signed out and that no payment or CPD booking form appears. A configured test mode can still start a sandbox checkout.

Disabling Stripe also stops this instance from accepting webhooks. If an existing service still receives payment events, preserve its reconciliation configuration and pause new live sales with `LIVE_CHECKOUT_ENABLED=0`. Standalone payment links on other sites are independent of these controls.

## A. Republish on Manus

1. David should sign in to the original workspace and open the existing **Website Builder** project for this repository. Record the current checkpoint, published URL, project ID, domain bindings, database migration level and configured secret **names**. Check the deployment history for a deleted or unpublished project. If it is missing, ask Manus support to recover it before moving bindings. Avoid a blank replacement with a new database.
2. Confirm the source preview contains the reviewed release commit, including `/healthz`. Use the connected GitHub project or import the reviewed revision into an isolated preview. Confirm the configured production start command runs `pnpm start`, not the old static-only entry point. In project settings configure the runtime values below. Keep the original Manus app ID and OAuth project together, register the exact callback on the preview origin and test using a disposable database and sandbox integrations.
3. Use **Preview** and check home, calculator, sign-in and health. Click **Publish** in the builder for the authorised revision. Choose a hosting mode appropriate to the workload. Manus documents Autoscale as request-driven. Background workers need a persistent host. Open the generated Manus URL and verify `/healthz` and a deep link directly. If a binding is already live, publishing affects production. Obtain authorisation before clicking.
4. In the project’s **Domains** or custom domain controls, inspect both names. If needed, use the documented builder command “Publish this site to my custom domain, www.bre470pilingmatdesign.com”. Connect the existing domain, without purchasing a new one. Bind `bre470pilingmatdesign.com` to the same release as well. Prefer www as primary. If ownership is attached to another project, record the previous binding and resolve it with support or the workspace owner before detaching anything.
5. Compare the verification records shown in Manus with the registrar’s current records. Reuse matching records. If changes are needed, get explicit permission for the exact diff, then enter only the displayed A, CNAME or verification records. Retain mail and unrelated records. Verify both bindings and wait for automatic TLS on **both** hosts. Set `PUBLIC_ORIGIN` and the OAuth callback to the final www origin. Enable proxy trust only behind a proxy that overwrites forwarding headers. Check the redirect below. Dashboard labels can vary by workspace.
6. Consult the [publishing guide](https://manus.im/docs/website-builder/publishing) and [custom domains guide](https://manus.im/docs/website-builder/custom-domains). If the generated URL also returns a platform 404, fix the deployment first. DNS changes cannot restore an unpublished app.

## B. Portable hosting

1. In a separate staging project provision MySQL 8.4 with backups and verified TLS, an OIDC client with MFA for the reviewer, private S3-compatible storage and authenticated transactional SMTP. Prefer a UK region where available. Check processor terms, data location and transfer safeguards before using personal data.
2. Deploy the repository Dockerfile as a web service, for example on Render with external managed MySQL. Select the reviewed commit, set the health path to `/healthz`, supply secrets through runtime settings and let the host pass `PORT`. The container runs as the unprivileged Node user. Build the `build` stage separately for a one-off migration job with development dependencies. The runtime image excludes build tools and source.
3. For a local check, run `docker build -t piling-mat .` then `docker run --rm -p 127.0.0.1:3000:3000 piling-mat`. For a TLS-inspecting build network, mount the organisation CA as a BuildKit secret for the two network install steps and set `NODE_EXTRA_CA_CERTS` there. Do not disable certificate checks or bake credentials into layers.
4. Verify the provider hostname, sign-in and test payment first. Configure the two custom hostnames on the service and use only records from its dashboard after explicit DNS approval. Require HTTPS at the edge, forward the original Host and replace X-Forwarded-Proto. Keep the application origin private to that edge. Verify with the tests below. Do not configure a conflicting www-to-apex redirect.
5. Switching identity providers changes subject IDs. Plan and verify a mapping with David before migrating any accounts. Never auto-link by matching email addresses. Keep the old provider available through cutover.

## Runtime configuration and Manus dependency audit

Use the names-only `.env.example` as a checklist. Leave unused options unset. The production container reads runtime variables. A variable prefixed with `VITE_` can be exposed to the browser and must never carry a secret.

| Names | Purpose |
| --- | --- |
| `NODE_ENV`, `PORT`, `PUBLIC_ORIGIN`, `TRUST_PROXY` | Production, host port (default 3000), fixed HTTPS origin without a path, and `1` only for one trusted reverse proxy. Use `https://www.bre470pilingmatdesign.com` after cutover. Never use a request header as a checkout return address. |
| `TEST_DATABASE_URL` | Optional integration tests only. A separate local disposable MySQL database ending in `_test`. |
| `CHROMIUM_PATH` | Optional Chromium executable path for the browser checks, local journey and social cards. See [interface verification](docs/INTERFACE.md). |
| `ANALYTICS_ENABLED` | Set to `0` to discard anonymous site counts. When enabled, the app stores only event and UTC day totals. Order and payment records are operational and always retained according to policy. |
| `REVIEWER_NAME`, `LIVE_CHECKOUT_ENABLED` | Named reviewer and explicit gate for accepting live charges. See review setup below. |
| `BR470_REFERENCE_DIR` | Optional local test input for independent examples. Never set it on the web server. See [the calculation handover](docs/CALCULATIONS.md). |
| `DATABASE_URL` | MySQL connection URI. Require verified TLS on remote databases. Use a dedicated application user. |
| `AUTH_PROVIDER`, `JWT_SECRET`, `OWNER_OPEN_ID` | `manus`, `oidc` or `disabled`. Supply a unique high-entropy signing secret of at least 32 characters. Owner is David’s exact provider identity, never an email suffix. Rotate the secret to revoke existing sessions. |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Route B. HTTPS discovery, confidential client, code grant with PKCE, nonce, state and openid/profile/email scopes. Register `PUBLIC_ORIGIN/api/oauth/callback`. David signs in once as an ordinary account. Verify the issuer and subject independently and set the owner to the 64-character SHA-256 hex of `JSON.stringify([iss,sub])`. Reauthenticate and confirm the owner role. |
| `VITE_APP_ID`, `VITE_OAUTH_PORTAL_URL`, `OAUTH_SERVER_URL` | Route A. Original Manus app ID, sign-in portal and token/user service. Use the provider’s original open ID for David. Without an explicit mode, existing app ID and server select Manus. |
| `MANUS_RUNTIME` | Set to `1` only for Manus development previews. Vite's Manus runtime and JSX location plugins are absent from the production bundle. Browser debug logging and session replay are disabled. |
| `BUILT_IN_FORGE_API_URL`, `BUILT_IN_FORGE_API_KEY` | Optional Manus Forge bearer credentials. Legacy storage proxy in server/storage.ts, owner notification service and unused data, image, map, language and transcription helpers. The proxy returns URLs and provides no conditional-write contract. Never use it for issued records. |
| `VITE_FRONTEND_FORGE_API_URL`, `VITE_FRONTEND_FORGE_API_KEY` | Unused example map component. Leave unset. If enabling separately, only a public origin-restricted browser token belongs here. |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE` | Private pack archive adapter for either host. Use a dedicated bucket. Custom endpoints must use HTTPS. Set path style to `1` only if required. Enforce versioning, conditional writes and Object Lock with an agreed retention period. Block public access. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` | Optional SDK credentials. Prefer a service role with GetObject and conditional PutObject on the archive prefix only. Deny deletion, overwrite and retention bypass. |
| `STRIPE_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Start with `test`, a sandbox API key and the signing secret of the sandbox destination. Missing or mismatched settings fail closed. Omit to disable checkout. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_BCC`, `OWNER_EMAIL` | Authenticated SMTP, verified sending address, optional authorised copy mailbox and David’s private operational inbox. Use separate test recipients in staging. |

The previous Manus session implementation used `jose` and `cookie`. These are portable libraries. The shared adapter now checks provider, application, origin, purpose, expiry and the database user, using an HTTP-only, SameSite=Lax cookie. No user profile is written to local storage. Existing sessions must sign in again. The previous `VITE_ANALYTICS_ENDPOINT` and `VITE_ANALYTICS_WEBSITE_ID` Umami placeholders are retired. The old CloudFront media URLs on marketing, reference, blog and manifest pages are a separate asset dependency. Check them or host owned assets locally. The service-worker retirement script clears only the old BRE470 caches.

## Database and recovery

- Review the generated SQL and migration journal before touching any database. At baseline the tracked migrations are 0000–0006. **0003 drops old access code and purchase tables and subscription columns.** Never run this sequence blindly on an old deployment. Inventory the existing schema, archive affected rows and test restore on an isolated copy first. Production data access requires approval.
- Use `pnpm exec drizzle-kit migrate` with the reviewed SQL and a separate migrator credential. Run once per release, then run it again on the disposable copy to verify it is a no-op. The existing `pnpm db:push` script generates as well as applies SQL, so reserve it for development. MySQL DDL may commit partially. Record the exact migration and compare columns and indexes after failure.
- Keep point-in-time recovery and private object versions. Reconcile every legacy paid order and previously generated document with David. An old flag cannot establish a review or authorise an issue.

## Set up review and issue

**Migration 0007_review_workflow** adds the review fields and three tables. A separate draft (#15) also has a migration numbered 0007. Do not combine their journals or apply both. Choose or reconcile the two designs in source control first. This migration flags historical completed payments for manual reconciliation, with no trusted snapshot. The old issued flags are retained as evidence but grant no access to the new archive. Preserve earlier records in a restricted location. Do not assign a reviewer or fill a missing hash by inference.

Use separate sandbox and production databases, buckets, Stripe destinations, SMTP recipients, JWT secrets and provider clients. Configure the MySQL server and application timezone consistently (UTC), a packet limit large enough for the largest tested PDF and encryption in transit and at rest. The app role needs SELECT, INSERT and UPDATE only on users, designs, cpd_requests, review_mail and daily_counts. On issued_documents and review_events grant only SELECT and INSERT, with **no broader inherited privileges**, no DDL and no DELETE. Use a separate migrator. Run [ops/immutable-records.sql](ops/immutable-records.sql) once as the authorised database operator for additional write protection. Some managed servers restrict trigger creation under binary logging. Keep the app unprivileged and use the table grants and private immutable object storage. Verify on an isolated copy that updates and deletes are denied on both append-only tables. Test restore as well as reading the hash.

**Migration 0008_service_choices_and_metrics** adds nullable service terms and start choice, checkout time, deferred review time, and `daily_counts`. Do not infer agreement or manufacture dates for existing rows. Preserve the text of each accepted version for email retries. A pre-existing order with no version needs manual review before processing. Check cancelled or abandoned checkouts and retention duties with the owner.

Set `OWNER_OPEN_ID` only after independently verifying David’s identity. Require MFA on that account and ensure no shared administrator can use it. Both the exact identity and admin role are checked on the server. Set `REVIEWER_NAME` to the actual reviewer (`David Miller` for live mode). In test use a clearly identified test reviewer. The client cannot supply reviewer identity or decision date. Restrict access to test mode and use a mail sink so test orders cannot email real people.

- The calculator is free. Draft checkout inputs and a server-computed result are stored against a reference. A paid webhook creates the receipt and owner notification. Confirm both messages contain the reference and neither has an attachment.
- Open `/admin/designs` as the designated reviewer. Check the original inputs, plant and loading sources, warnings, supporting evidence and audit. Start a review. Ask for information and confirm an email arrives. In a separate browser use `/status` and the reference plus checkout email to reply. Confirm the response in the queue and the owner notification. Apply a shared edge rate limit to the status and reply paths as well as the in-process limits. Disable request-body logging for checkout, webhook, identity and review routes. Never paste private notes into the customer question or reason.
- Check the evidence independently. For a deferred consumer order, verify that Start is blocked until the displayed UK date and that rejection and refund are still available. Record private review notes, a revision and the explicit decision. Confirm there is still **no document**. Only a separate Issue action by the same reviewer on that version can create it. The server verifies the saved submission, decision and Stripe charge. Any dispute, refund, changed evidence or stale action must stop issue. Reconcile manually if records need correction. Never edit the issued original. Use a new submission for a changed design.
- Issue commits one PDF and SHA-256 digest with the decision event. Verify the test mark on every sandbox page, reviewer, review date, revision, reference and the customer’s copy against the stored digest. A configured private S3 replica is conditionally written and read back before email. Test a failed send, click **Retry delivery** under Mail outstanding, and confirm the same archived bytes are delivered. Mail is attempted after commit. The queue is durable but there is no background daemon. Check it regularly and after provider incidents. Allow three minutes for a crashed sender’s lease to expire. Inspect delivery logs before retrying an ambiguous SMTP response. SMTP cannot promise exactly-once delivery.
- For a second order, reject before issue with a customer-facing reason. A full refund of the actual amount paid is requested using the reference as the idempotency key. Issue stays locked. Until confirmation the customer sees a refund in progress. A succeeded refund from the API or signed webhook closes the submission and triggers the email. Check dashboard amount, status, reason and mail. **Reconcile refund** queries a known refund or retries the original request. A failed or cancelled refund needs manual resolution with Stripe. Never assume a second charge or refund is required.
- Confirm test delivery, archive permissions, a rejected refund attempt, late and duplicate webhooks and unauthorised access. Resolve the method, legal, privacy and turnaround decisions before enabling real sales. Set `LIVE_CHECKOUT_ENABLED` to `1` only after separate release authorisation and with the matching live settings supplied by the owner. Remove that flag to stop new live checkout while leaving existing payment and refund reconciliation available. Review any outstanding Checkout sessions with Stripe before a changeover.

See [the calculation handover](docs/CALCULATIONS.md) for the static-site module, data format, checks and unresolved engineering decisions.

## Stripe and email rehearsal

1. In Stripe's sandbox open Workbench → Webhooks → Create an event destination. Use the correct account and the SDK API version `2026-03-25.dahlia`. Select `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `refund.created` and `refund.updated`. Enter the canonical HTTPS URL ending in `/api/stripe/webhook` directly. Redirects are unsuitable for webhook delivery. Copy that destination’s signing secret into the runtime secret store. With Stripe CLI use the separate secret printed by `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
2. Use a fresh test order created **in the application**. Confirm GBP 30000 pence before any discount, the design reference and order ID in metadata, the fixed host on return and the signed webhook receipt. Use Stripe's [test payment methods](https://docs.stripe.com/testing) only. Replay that event and verify one order. Check a cancellation, a failed payment and an invalid signature. A generic CLI fixture lacks the order binding. The success page alone never proves payment.
3. Use port 465 with implicit TLS or 587 with STARTTLS. Verify the sending domain, SPF, DKIM, DMARC, reply handling, bounce handling and delivery to an isolated inbox. Never resend an old pack from the payment screen. Complete the review, issue and refund rehearsals before release.
4. Keep the old endpoint from handling any new event. If the same Stripe account takes main-site Payment Links, check their reconciliation separately. An unrelated Payment Link cannot supply authenticated design inputs. Do not infer a design from an email address or issue anything from such a link.

## Cutover, rollback and monitoring

```sh
curl -sSI 'https://bre470pilingmatdesign.com/?utm_source=temporaryworksconsulting&utm_medium=referral&utm_campaign=bre470design'
curl -fsSL -o /dev/null -w '%{http_code} %{url_effective}\n' 'https://www.bre470pilingmatdesign.com/?utm_source=temporaryworksconsulting&utm_medium=referral&utm_campaign=bre470design'
curl -fsS https://www.bre470pilingmatdesign.com/healthz
curl -sSI https://www.bre470pilingmatdesign.com/calculator
curl -sSI https://www.bre470pilingmatdesign.com/missing-page
```

Expect a 301 to the same path and query on HTTPS www, a 200 with the full referral query, JSON `{"ok":true}`, 200 and 404 respectively. Open the real main-site link and check both the body and footer campaign. Test both certificates, clear stale PWA data on a returning device and confirm the custom error page links.

For rollback, pause new sales, preserve incoming events for replay, take a snapshot and revert to the last **review-gated** image/checkpoint or a static maintenance page linking to the [main calculator](https://www.temporaryworksconsulting.com/bre470). Do not roll back to automatic issue. Retain additive migrations and issued records. Restore only to a separate instance, reconcile payments, refunds and mail before switching back, and obtain permission for DNS or production data changes.

Use an external monitor such as Better Stack or UptimeRobot every minute for www health with a JSON keyword and every five minutes for both hosts, the effective referral URL, calculator content and certificate expiry. Alert David on two consecutive failures. Also monitor webhook retries, database connectivity, archived-object reads, bounced mail and ageing paid orders. A 200 health response cannot detect an empty app or a stuck review queue.
