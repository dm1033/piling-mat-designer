# Piling Mat Designer trial

The private desk can show a sales kit when the operator supplies both an offline assets directory via `DESK_SALES` and the tracker via `DESK_WORKBOOK`. The build only takes the named files in `ops/build-desk.mjs`. These optional files include correspondence, sales copy and contact routes. They must remain on the access-controlled desk. Leave both settings unset for an empty local test.

The public [fillable checklist](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/piling-mat-checklist.pdf) is an empty evidence list. Only share the original blank copy. Its checkboxes record availability of information and confer no approval. The [estimator’s guide](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/piling-mat-guide.pdf) is a six-page introduction using the same synthetic data. Both PDFs contain permanent links and QR codes for the current public trial. Check those targets and prices after any move or fee change.

The [45-second demo](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/demo/) pairs the [calculator](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/calculator/) and a caption-led product tour. The self-hosted H.264 recording shows synthetic test inputs, the referral case and an email draft. It has no audio, external player, tracking pixel or automatic send. The transcript, MP4 and contact links also work without scripts. The demo requests the film on playback. The calculator does not download the video.

Recheck the recording, poster, chapter times, transcript and one-page invitation after changes to the example, enquiry flow or price. Review the MP4 for customer data before release. Keep all outreach lists, correspondence, tracked results and private handover files out of this build. The share action copies two public URLs only. The separate email action opens the visitor’s mail app.

The [free example](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/calculator/) and [enquiry form](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/project/) run on the customer’s device. The example uses software regression data. The [sample pack](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/piling-mat-sample.pdf) and [A3 sheet](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/piling-mat-drawing-a3.pdf) contain no site data or check certificate. They are preliminary and must never be used for construction.

| Service | Publishable directory | Controls |
| --- | --- | --- |
| Public demonstration | `dist/trial` only | No account, data intake API, order endpoint, checkout or issue action |
| Private working desk | `dist/desk` only, on a different origin | Restrict every path at the hosting layer to David’s verified account, including scripts, spreadsheets and archives |
| Order and issue application | Separate Node service | Keep disabled pending the [release checklist](RELEASE.md) and [deployment procedure](../DEPLOYMENT.md) |

Never upload the parent `dist` folder. Neither static site requires secrets, a database or a payment account. Build each from an isolated checkout of the reviewed commit with the locked package manager and a local Chromium binary.

## Run and test

```sh
pnpm install --frozen-lockfile
export STRIPE_MODE=disabled LIVE_CHECKOUT_ENABLED=0 AUTH_PROVIDER=disabled
pnpm check
pnpm test
pnpm build:trial
pnpm test:trial
pnpm build:desk
pnpm test:desk
```

Set `CHROMIUM_PATH` when using a system browser. The trial defaults to the current public origin. For a separate preview for the original site run `TRIAL_ORIGIN=https://www.bre470pilingmatdesign.com pnpm build:trial` before running the tests. Use directory indexes and preserve all query strings. Keep the preview private until the domain decision. Review the canonical, sitemap and robots settings before switching hosts.

For an owner build only, the optional local paths `DESK_ROUTES`, `DESK_WORKBOOK` and `DESK_HANDOVER` supply a private invitation list, tracker and handover ZIP. With no paths the build excludes those files. Never check them or working files into the public repository. A robots directive cannot restrict access.

1. In a signed-out browser open the home page, calculator, demo and project pages. Test playback, both directions of chapter seeking and the two shared URLs. Compare the two load cases, a refusal, reinforcement and reset. Confirm the example is labelled and every print view gives the warning. Check the sample, drawing and [contractor invitation](https://bre470-piling-mat-designer.dmtecs.chatgpt.site/piling-mat-invitation.pdf) in print preview. Decode the QR from the invitation and check its destination before distribution. No user-entered project should show a public thickness.
2. Start a project with test data. Changing rig clears both pressures. Enter the configuration, verified source references and contact. Check the message or attach the saved text if the email is long. Nothing is transmitted until the customer sends it in their own email client. A reference cannot establish receipt, payment or identity.
3. Check HTTP 200 on all four pages, all five PDFs, the MP4, the chapters file and `/healthz` with `checkout` false. Expect HTTP 404 for an unknown path, API calls and private files. Check the mobile layout and referral tags. The static build includes no tracking script. Record feedback manually.
4. Confirm signed-out requests to the private host, script, tracker, sales materials and handover receive an access challenge. Test owner sign-in separately. In **Project review**, import the complete text or use **Try a sample**. Authenticate the sender and verify the evidence independently. Review the calculation, drawings, questions and site-specific controls. The desk never uploads the brief. Save the working file to protected storage before closing. The draft text omits private notes. The desk cannot issue a pack.
5. In **Worked examples**, follow the [private comparison procedure](CALCULATIONS.md#private-comparison-procedure). The examples must come from the engineer. Do not use the public sample as a reference. Passing software tests cannot establish suitability for a project.

## Offer and issue

The example and initial enquiry are free. The proposed £300.00 applies to one agreed standard project and plant configuration. Confirm the price, taxes, programme, professional cover, role of the contractor, review arrangements and written terms before starting. Agree separate scope for unusual cases. Never imply that an enquiry buys a checked design.

The separate order service stores new review fields with the approval record and binds them to the revision digest. David must complete the project evidence, limits, risks, method, stop conditions, inspection criteria and handover fields. Issuance requires a separate action by the named reviewer. The output includes both effective contact plans, a section, the calculation trail, project RAMS, ITP and check record. A track contact plan cannot define a site layout. Confirm site boundaries, movement zones, levels and offsets against the real drawing. The project still needs its own temporary works procedure and signed Working Platform Certificate.

The earlier fee remains only for earlier accepted terms and their payment reconciliation. Confirm the two real sandbox journeys, private archive, identity settings, mailbox, cancellation process and engineering review before enabling any sales. Keep checkout off while those checks remain open.

## Separate consultancy website

Use a complete, current UTF-8 export of the live consultancy source. The consultancy page now offers an email enquiry. Check for stale referrals and any previously distributed payment links separately from this trial. Never publish an older repository to replace missing files. Work offline with a new sibling output path.

```sh
node ops/prepare-referrals.mjs /private/current-export /private/new-overlay
```

The helper validates the expected page and payment configuration, then emits only changed files. With the email-only calculator it also checks the local script, preserves the existing enquiry and adds links to the working trial, short demo and blank checklist. With the older payment configuration it proposes replacing the legacy checkout entry point. It does not fetch, deploy or modify the input. Review the diff, copy the overlay onto a full staging copy and check all top-level, nested and generated pages. Verify the piling mat price, absence of a checkout action with and without scripts, working campaign links, and unchanged links for other products. The partial output cannot serve as a complete site.

Retiring the old payment link in Stripe, restoring the domain bindings and releasing any production changes need separate owner authorisation. Preserve existing order reconciliation and a rollback copy. Use the public trial link until both original HTTPS addresses and redirects have been verified.
