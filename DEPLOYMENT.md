# Restoring BRE470 Piling Mat Designer

**Recommendation** — Recover the existing Manus project first if David still controls it. Both public names reached a Manus 404 over HTTPS on 21 December 2026. Republishing the correct project may restore routing without changing any records. For an enduring deployment, the same application can run on an independent Node host with managed MySQL and private object storage.

**Release hold** — This is a staged change. Do not publish the old auto-issuing revision or enable charges during restoration. Keep the preliminary service separate from the paid release until David has checked the method, issue policy, external integrations, terms and turnaround. Any use of production data, live keys or DNS requires separate permission. This document records steps for the authorised operator. Nothing here confirms a deployment.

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
```

The integration suite uses a local HTTP payment fixture, real Stripe SDK request encoding and webhook verification, Express and MySQL. It checks concurrent webhook retries and that payment never issues a PDF. It does not exercise a Stripe account.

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

## Stripe and email rehearsal

1. In Stripe's sandbox open Workbench → Webhooks → Create an event destination. Use the correct account and the SDK API version `2026-03-25.dahlia`. Select `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Enter the canonical HTTPS URL ending in `/api/stripe/webhook` directly. Redirects are unsuitable for webhook delivery. Copy that destination’s signing secret into the runtime secret store. With Stripe CLI use the separate secret printed by `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
2. Use a fresh test order created **in the application**. Confirm GBP 29999 pence before any discount, the design reference and order ID in metadata, the fixed host on return and the signed webhook receipt. Use Stripe's [test payment methods](https://docs.stripe.com/testing) only. Replay that event and verify one order. Check a cancellation, a failed payment and an invalid signature. A generic CLI fixture lacks the order binding. The success page alone never proves payment.
3. Use port 465 with implicit TLS or 587 with STARTTLS. Verify the sending domain, SPF, DKIM, DMARC, reply handling, bounce handling and delivery to an isolated inbox. Never resend an old pack from the payment screen. Complete the review, issue and refund rehearsals before release.
4. Keep the old endpoint from handling any new event. If the same Stripe account takes main-site Payment Links, check their reconciliation separately. An unrelated Payment Link cannot supply authenticated design inputs. Do not infer a design from an email address or issue anything from such a link.

## Cutover, rollback and monitoring

```sh
curl -sSI 'https://bre470pilingmatdesign.com/?utm_source=temporaryworksconsulting&utm_medium=referral&utm_campaign=bre470design'
curl -fsSL -o /dev/null -w '%{http_code} %{url_effective}\\n' 'https://www.bre470pilingmatdesign.com/?utm_source=temporaryworksconsulting&utm_medium=referral&utm_campaign=bre470design'
curl -fsS https://www.bre470pilingmatdesign.com/healthz
curl -sSI https://www.bre470pilingmatdesign.com/calculator
curl -sSI https://www.bre470pilingmatdesign.com/missing-page
```

Expect a 301 to the same path and query on HTTPS www, a 200 with the full referral query, JSON `{"ok":true}`, 200 and 404 respectively. Open the real main-site link and check both the body and footer campaign. Test both certificates, clear stale PWA data on a returning device and confirm the custom error page links.

For rollback, pause new sales, preserve incoming events for replay, take a snapshot and revert to the last **review-gated** image/checkpoint or a static maintenance page linking to the [main calculator](https://www.temporaryworksconsulting.com/bre470). Do not roll back to automatic issue. Retain additive migrations and issued records. Restore only to a separate instance, reconcile payments, refunds and mail before switching back, and obtain permission for DNS or production data changes.

Use an external monitor such as Better Stack or UptimeRobot every minute for www health with a JSON keyword and every five minutes for both hosts, the effective referral URL, calculator content and certificate expiry. Alert David on two consecutive failures. Also monitor webhook retries, database connectivity, archived-object reads, bounced mail and ageing paid orders. A 200 health response cannot detect an empty app or a stuck review queue.
