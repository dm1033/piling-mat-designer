# BR 470 (BRE 2004) calculation handover

## What is ready for review

[The pure module](../shared/bre470-calc.ts) contains the existing Appendix A calculations from d74a29d, for cohesive and granular subgrades with optional geosynthetic reinforcement. React, the server and the browser module use the same implementation. No licensed example or independent check was available. The four expected-value tests are deliberately skipped. Do not treat a test pass, a software coefficient or a recorded review action as validation of the method.

Use only project-specific ground investigation, material specifications and verified plant loads. The 23 entries in [the geometry catalogue](../shared/rig-database.ts) were originally added in git revision 11b6af5 on 31 March 2026. The original file attributed them collectively to manufacturer data sheets. It did not identify a sheet or date per model. The displayed date is the date recorded here. Confirm each model, source document, configuration and revision with the supplier before relying on its dimensions. Loading always comes from the user.

## Use on the static site

1. Use the same reviewed git revision on both sites. Run `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test` and `pnpm build:engine`. Copy `dist/public/engine/br470.mjs` into the main site's versioned asset directory. For a TypeScript build, import `shared/bre470-calc.ts` directly. The module has no npm, DOM, storage, analytics, Node or network dependencies.
2. Replace the existing arithmetic and screen in the source of `/assets/js/bre470design.js`. Keep the existing presentation and supply the new scope controls below. Import the co-hosted module from a script of type module. A direct read-only import from the standalone HTTPS www origin is also supported for the main www site after restoration. Prefer the locally pinned copy so one site can be available during an outage of the other. Compare hashes and release both from the same revision.
3. Clear any previous result, export and checkout when data changes. Never use a falsy fallback for a blank entry. Use numeric values or NaN for incomplete numbers and actual booleans for decisions. The `slopePercent` field is the maximum absolute gradient in percent, where level is zero and 1 in 10 is ten. Ask explicitly about unusual loading. Do not generate pressures from a plant name, weight, geometry or earlier rig selection.
4. The existing main site fields for platform angle and weight map to `phiPlatform` and `gammaPlatform`. Supply `W`, `L1`, `L2` in metres and `q1k`, `q2k` in kPa, plus `useReinforcement` and, if enabled, `Tult` in kN/m. Supply `subgradeType` and either `cu` in kPa for cohesive ground, or `phiSubgrade`, `gammaSubgrade` and `waterTableNear` for granular ground. Angles are degrees. Unit weights are kN/m³.
5. Render the returned formulas, substitutions, results, warnings and units as text. Use the same watermark and engineering review notices. Point the paid journey at the application’s server-created order. A standalone Stripe payment link has no bound calculation snapshot.

```js
import { calculateDesign, auditValue } from "./br470.mjs";

export function updateCalculation(inputs, view) {
  view.clearCalculationAndCheckout();
  const outcome = calculateDesign(inputs);
  if (outcome.status === "refuse") {
    view.showReason(outcome.reason, outcome.field);
    return;
  }
  view.showPreliminary(outcome.designThicknessMm, "PRELIMINARY — NOT FOR CONSTRUCTION");
  for (const message of outcome.warnings) view.showWarning(message);
  for (const step of outcome.steps) {
    view.section(step.title, step.reference);
    for (const row of step.lines) {
      view.row(row.symbol, row.formula, row.substitution, auditValue(row));
    }
  }
}
```

No changes were made on the main website. Its existing JavaScript needs the scope fields and this import before it shares the new refusals.

## What the tests establish

The original cohesive and granular PDF test inputs were used as software fixtures. They are not worked examples. A local Chromium comparison on 21 December 2026 used the unmodified arithmetic from d74a29d and an offline snapshot of the main site's published `bre470design.js?v=3`. Each soil fixture was paired with its own geometry and the 23 catalogue geometries. Both reinforcement choices were tried with 200 load multipliers, from 1/60 to 200/60. Of 19,200 runs, 12,338 returned a number. All returned values agreed on final depth and unrounded intermediate depths. The other 6,862 were withheld for no platform determination (5,410), material checks (1,342) or the search consistency guard (110). These figures describe the software comparison only.

The automated tests also vary the two loads separately. The software refuses out-of-range inputs, uncertain scope, a high water table in granular ground, failed material checks, a subgrade-only result, non-finite arithmetic and a depth at or above the inherited search limit. The original 10 mm search can cross a 25 mm rounding boundary even though the previous boundary would satisfy both checks. In that case, or if reinforcement would increase the rounded thickness, it withholds the number. It never silently substitutes a lower result. The unverified interpolation rule is retained and flagged. Do not release the method on the strength of these tests alone.

Every accepted calculation keeps the full trial history. The two existing MySQL JSON columns wrap new calculation payloads in an `exact-json-v1` text envelope to preserve every JavaScript number on round trip. Existing objects remain readable. The server recomputes and compares the trace at review and issue. A superseded snapshot cannot be passed off as a new review. Reconcile it with the customer. Archived issued documents remain byte-for-byte copies.

## OPEN ITEMS FOR DAVID

- Check the published references marked **TO CONFIRM** beside the equations. Verify the scope, shape factors and table entries, applicability of linear interpolation, the loading factors in each check and the case 1 comparison on cohesive ground.
- Confirm the minimum thickness rule, reinforcement factor, cover including a zero initial depth, ignoring-reinforcement check, search increment, 25 mm rounding and upper applicability limits. Review the conservative refusals and handling of groundwater, slope, unusual loading and a subgrade-only result.
- Supply independently verified cohesive and granular examples, both with and without reinforcement, under the terms of the licensed copy. For each, identify the source and revision, complete input values and units, expected intermediate checks, unrounded governing depth and final thickness. Use the private comparison procedure below. Do not copy licensed pages into the repository.
- Check the risk wording, geometric drawing annotations and project checking responsibilities. Record the manufacturer evidence for the catalogue and approve the revised guidance pages before publication.

## Private comparison procedure

1. David or the appointed independent checker prepares all four examples independently of this software. Use only data the checker is entitled to process. Keep the underlying records, review and sign-off in the project’s protected document system.
2. In the owner desk choose **Worked examples**, select the ground and reinforcement case and enter its source, revision, date, author, ground properties, proposed material, geometry and both supplier load cases. Enter the independent values of Rs, Rp and Du for each case, then the governing depth before rounding in metres and final thickness in millimetres. There are no defaults.
3. Choose **Compare values**. Inspect the full audit trail, substituted values, trial iterations, factors, warnings and refusals. The table shows the software value minus the independent value. There is no implied tolerance. Record the reason for every difference. Do not change a source value to force agreement.
4. Use **Save comparison** for each case. Protect these files outside the checkout and outside every published directory. Loading a saved file recomputes the comparison from its inputs. A JSON file cannot authenticate an engineer or verify its own provenance.
5. Only after the source records have been verified independently, run the [four reference checks](../shared/bre470-calc.test.ts) locally against a folder containing the four original filenames.

```sh
BR470_REFERENCE_DIR=/private/verified-examples pnpm exec vitest run shared/bre470-calc.test.ts
```

Without this optional test setting the four examples remain explicitly skipped. With the setting, missing files, wrong cases, refused calculations or unequal numeric values fail their checks. Review the remaining calculation stages by hand. A matching comparison cannot confirm scope, replace the licensed method review, authorise issue or enable checkout. The synthetic round-trip tests in the desk exist only to test file handling and the display of differences.
