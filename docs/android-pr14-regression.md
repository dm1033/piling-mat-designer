# Android edition (PR #14) — regression results

PR #14 (`codex/android-paid-app`, head `6738e0b`) adds an offline Android app under
`mobile/`. It is a draft and is not merged. Nothing on that branch was changed by this
work. These results were produced on 11 December 2026.

**Summary: the software regressions that can be run without an Android device pass, with
two findings that need a decision. The native build, device tests and Play release steps
were not run and remain open. The app uses the same calculation engine as the website, so
every unverified-method caveat in `docs/engine-verification.md` applies to it unchanged.**

## What was run

| Check | Result |
|---|---|
| The PR's own tests (`vitest --config mobile/vitest.config.ts`) | 21 passed |
| Type-check (`tsc -p mobile/tsconfig.json`) | clean |
| Web bundle build (`vite build --config mobile/vite.config.ts`) | built |
| Parity with the shared design screen, 82,095 input combinations (`scripts/android-parity.ts`) | see below |
| Browser interaction test of the built bundle at phone, tablet and landscape sizes | see below |
| Draft PDF printed from the bundle | see finding 2 |

### Parity with the shared screen

The app carries its own copy of the input limits and refusal rules. The website now uses
`shared/design-screening.ts`. Over 82,095 combinations of ground, material, loading,
reinforcement and groundwater inputs, including values just outside every limit:

- 4,319 accepted by both, **with identical thickness every time**;
- 75,781 refused by both;
- 0 accepted by the website and refused by the app;
- **1,995 shown as a pass by the app and refused by the website**, all for one reason:
  the "water table near surface" box is ticked (finding 1).

### Browser interaction test

The app is a WebView around bundled web files, so those files were served locally and
driven in a real browser at 360 × 740, 800 × 1280 and 740 × 360.

Passed:

- default calculation gives 300 mm with the "DRAFT — NOT FOR CONSTRUCTION" banner;
- editing any input, including the project name, removes the result until recalculated;
- out-of-range strength, zero, negative and empty values, a track wider than the loaded
  length, and a platform angle of 50° all give a message and no result;
- a granular case whose platform material is inadequate shows "Review required — no usable
  design", a dash in place of a thickness, and no schematic;
- strong ground with light load shows 0 mm with the caution about other reasons a surface
  may be needed, and no schematic;
- reinforcement ticked with no strength entered gives no result;
- saving needs a name; a saved project survives a reload; loading restores the inputs and
  shows no result until recalculated; delete asks first, cancel keeps it, confirm removes it;
- damaged saved data gives a message, blocks saving and is left untouched;
- print layout hides the form and navigation and keeps the draft banner;
- no sideways scrolling at any size tested, nor at 200% text size;
- **no request to anything but the bundled files**, and no page or console errors;
- the About page says the app is not a signed design certificate and is not endorsed or
  certified by BRE.

## Findings

1. **Groundwater is handled differently from the website.** With the water-table box
   ticked the app gives the same thickness as with it clear, and tells the user to enter an
   effective unit weight. The website refuses to give a thickness at all in that case,
   because the engine never reads the flag. Both cannot be the published behaviour of one
   product. Which is right is the designer's decision (question 7 in
   `docs/engine-verification.md`). Until it is made, the app shows a pass for inputs the
   website treats as out of scope.

2. **Only the first page of the printed draft is marked as a draft.** A default
   calculation prints to three A4 pages. "DRAFT — NOT FOR CONSTRUCTION" appears once, at
   the top of page 1. Pages 2 and 3 (the calculation trace) carry no draft marking, no
   project name and no page number, so a separated page cannot be told from an issued one.

3. **The rules are duplicated.** `mobile/src/model.ts` repeats the limits in
   `shared/design-screening.ts`. They agree today apart from finding 1. If the Android
   work continues, it should call the shared screen so the two cannot drift, and
   `scripts/android-parity.ts` should stay as a check.

4. Smaller points seen in the code, not tested on a device: the input record prints
   internal names (`phiPlatform`, `waterTableNear`) rather than labels; and inputs typed
   but not saved are held only in the page's memory, so what happens to them when Android
   stops the app in the background needs a device test.

## Not run

- **Native Android build and lint** (`gradle assembleDebug bundleRelease lintDebug`). The
  Android SDK could not be downloaded in this environment: Google's download host is not
  on its allowed list. The PR's author reports these passing; that has not been repeated.
- **Any test on a device or emulator**: installation, offline launch, keyboard and system
  bar insets, rotation, background and resume, saved projects across a process restart,
  Android print-to-PDF and cancelling a print.
- **Release steps**: signing with the owner's key, Play Console setup, internal testing.

## Before any release of the Android app

It is a paid product that gives a platform thickness from an engine that is not verified
against BR 470 and has six known defects. The same condition applies as for the website:
no release until the method has had a professional review and David Miller has approved
release explicitly.
