# Calculator interface and verification

The 40/60 workspace switches to a single column below 980 CSS pixels. The mobile bar links to the next entry or the result. On short landscape viewports it returns to document flow to leave space for the keyboard. The desktop panel stays visible alongside the inputs. Selecting the calculated thickness opens the full calculation trail with the rounding section expanded.

The SVG cross-section and two plan views are schematic. The plan hatching denotes each supplier case’s effective loaded area, independent of the physical crawler length. Screen coordinates have no engineering meaning. The figures label missing data with a dash. All numerical results come from `shared/bre470-calc.ts`. Invalidating an entry removes the thickness, audit and checkout together. Browser printouts retain the warning and cannot create a check certificate.

## Local checks

1. Use the versions in `package.json` and run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test` and `pnpm build`.
2. Install Poppler’s `pdftotext` and Chromium. Use `pnpm exec playwright install chromium` or point `CHROMIUM_PATH` at an existing local Chromium executable. Run `pnpm test:browser`. It serves the built UI on a temporary loopback port with database and checkout disabled. It uses an existing repository fixture as a UI exercise only. No design number is a benchmark.
3. For a mobile lab audit run `pnpm start` locally with authentication and Stripe disabled. From a second terminal run the following for each path at least three times with a fresh Chrome profile.

```sh
for path in / /calculator
do
  pnpm dlx lighthouse@13.0.3 "http://127.0.0.1:3000$path" \
    --chrome-flags="--headless" \
    --only-categories=performance,accessibility,best-practices,seo
done
```

Use mobile defaults, report each category separately and retest on the actual HTTPS deployment. The target is at least 90 in every category. Test without a warm service worker. Check that the proxy respects `Vary: Accept-Encoding` for fingerprinted bundles. Only static JS and CSS are precompressed.

## Accessibility review

- Test keyboard-only navigation, skip link, Escape from mobile navigation, arrow keys and Home/End for diagram tabs, field error focus, opening and closing audit sections, and reaching the footer past the result bar.
- Exercise empty, out-of-scope, passing and warning cases, both subgrades, both supplier load cases and optional reinforcement. Change rig and confirm both pressures clear. Check all result warnings in A4 print preview with an expanded audit.
- Check 320 CSS pixels, 200% text size, 400% browser zoom, reduced motion, forced colours and a physical phone keyboard. Verify results and field errors with NVDA/Firefox and VoiceOver/Safari before publishing. Automated checks alone cannot establish WCAG 2.1 AA conformance.
- Repeat the authenticated customer, owner and guest reply flow from `DEPLOYMENT.md` in the isolated sandbox. Review the hosted payment screens and email rendering separately.

## Brand sources

The logo, photograph, service links and company footer follow the published [consultancy page](https://www.temporaryworksconsulting.com/bre470) as seen on 21 December 2026. The local assets use the consultancy’s `/assets/images/cinematic/` files `logo-jewel-128.webp`, `logo-jewel.webp` and `04-working-platform-16x9.webp` with its 640 and 900 pixel alternatives. Confirm usage rights and insurance details before publication. Instrument Sans and IBM Plex Mono are self-hosted with their SIL Open Font Licences in `client/public/fonts/`.
