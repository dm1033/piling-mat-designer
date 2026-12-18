# BRE470 calculation engine: verification status

**Status: NOT VERIFIED against BR 470.** Nothing in this file is evidence that
the engine is correct. It records what has been established by running the
code, what has not, and what a competent engineer needs to do to close the gap.

Engine: `client/src/lib/bre470-calc.ts` (unchanged on this branch).
Tests: `client/src/lib/bre470-calc.test.ts`.
Benchmarks: `client/src/lib/bre470-benchmarks.json` (**empty**).

## What the tests establish

1. **The engine computes what its own comments say it computes.** An
   independent restatement of the stated formulae agrees with the engine across
   a grid of cohesive and granular cases.
2. **Basic physical sense holds across a sweep**: more load, weaker ground or a
   weaker platform never gives a thinner platform; the result is rounded up to
   25 mm and never below the stated minimum.
3. **Six known defects are pinned** as expected failures (below). Each test is
   green while the defect exists and turns red the day it is fixed, so a fix
   cannot land unnoticed and a defect cannot be forgotten.

## What the tests do not establish

- That the formulae, load factors, tables or validity limits are those of
  BR 470. The person who wrote these tests did not have BR 470 to hand, and no
  figure here was taken from it.
- That any thickness the engine produces is safe to build.

Agreement between the engine and a restatement of its own formulae is a check
on arithmetic, not on method.

## Known defects (found by running the code)

| # | Defect | Example | Contained by the screen? |
|---|---|---|---|
| 1 | Reports PASS with a thickness when its own platform-material check fails | Cohesive cu 40, φ′p 35°, W 0.7 m, q 200/300 kPa gives PASS 1175 mm, yet platform resistance 313 kPa is below loading 360 kPa. Granular equivalent gives PASS 1475 mm with no warning at all | Yes, refused |
| 2 | "Water table near surface" has no effect on the result | 450 mm with the switch on or off; entering a buoyant unit weight by hand gives 875 mm | Yes, granular with water table refused |
| 3 | Friction angles outside the tables are silently clamped | φ′ 15° is treated as 25° | Yes, inputs limited to the tabulated range |
| 4 | Reinforced design can exceed the 3 m limit of its own check and still PASS | A 7.5 m thickness is reported as a pass | Yes, refused at or above 3 m |
| 5 | Stronger reinforcement can give a thicker platform | Tult 20 kN/m gives 450 mm, Tult 40 kN/m gives 475 mm (10 mm step search and floating-point accumulation) | No. Error is one 25 mm increment, on the thick side |
| 6 | Linear interpolation of the bearing-capacity table overstates Nγ between tabulated angles | 7 to 12 % high between nodes | No. See question 4 |

The screen is in `shared/design-screening.ts`. It refuses; it does not repair.
The engine still needs fixing, and the fix needs an engineer's decision on what
the right behaviour is.

## Questions for the designer

These are engineering decisions. They are not answered here.

1. **Load factors.** The engine uses 2.0 / 1.5 on the subgrade alone,
   1.6 / 1.2 with a platform, and 1.25 / 1.05 with reinforcement ignored, for
   load cases 1 and 2. Are these the BR 470 values, applied to the right checks?
2. **Minimum thickness.** The engine uses the *lesser* of 0.5 W and 0.3 m. Is
   that right, or should it be the greater?
3. **Tables.** Are the Nγ and Kp·tanδ values in the engine those of BR 470, and
   over what range of angle may each be used?
4. **Interpolation.** Should values between tabulated angles be interpolated
   linearly, taken from the closed form, or taken from the lower angle?
5. **Platform-stronger-than-subgrade check (cohesive).** The engine compares
   using load case 1 only. Is that intended?
6. **Upper validity limit.** Is there a limit on thickness relative to track
   width beyond which the punching model should not be used? The screen
   currently refuses only at 3 m.
7. **Water.** What should the tool do for a granular subgrade with water near
   formation: refuse (current), or apply a stated reduction?
8. **"No platform required".** May an unchecked tool state this at all?
9. **Input limits.** The screen limits cu to 20–80 kPa, φ′p to 35–45°, φ′s to
   25–45° and unit weights to 1–30 kN/m³. These are placeholders chosen to keep
   inputs inside the engine's tables. They need the designer's approval.
10. **Rig list.** Every pressure in `rig-database.ts` is within 1–7 % of
    operating weight divided by track contact area, and q2k/q1k sits between
    1.36 and 1.50 for all 23 rigs. That is a mean static pressure, not a
    manufacturer's loading. The calculator no longer pre-fills pressures from
    it. Should the pressures be removed from the file altogether?

## How to record a verified benchmark

Add a case to `client/src/lib/bre470-benchmarks.json`:

```json
{
  "id": "BR470-example-1",
  "source": "BR 470 worked example, page and figure reference",
  "verifiedBy": "Name, qualification",
  "verifiedOn": "YYYY-MM-DD",
  "inputs": { "subgradeType": "cohesive", "cu": 40, "phiPlatform": 40, "gammaPlatform": 20, "W": 0.7, "L1": 3.6, "L2": 3.1, "q1k": 200, "q2k": 300, "useReinforcement": false },
  "expected": { "platformRequired": true, "designThicknessMm": 0, "toleranceMm": 0 }
}
```

`expected` must come from BR 470 or from a hand calculation by a competent
engineer, never from running this engine. While the list is empty the test run
reports `NO VERIFIED BENCHMARKS` as an outstanding item.

## Worked calculation sheets

Regenerate with `npx tsx scripts/engine-worksheets.ts`. Each line is an
intermediate value the engine uses. Tick a line only when it has been checked
by hand against BR 470. Case X1 is defect 1 and is included so the failure can
be seen in figures.

### C1. Cohesive, unreinforced, firm clay, mid-range rig

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 40 kPa | | |
| Platform | φ′p = 40°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 200 | 300 | |
| Nγ platform (Table A1) | 109.00 | | ☐ |
| Kp·tanδ (Table A2) | 5.50 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0389 | 1.0452 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 213.6 | 214.9 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 400.0 | 450.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 718.5 | 711.3 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 320.0 | 360.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.753 | 0.868 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 0.868 | | ☐ |
| **Engine result** | **PASS, 875 mm** | | ☐ |

### C2. Cohesive, unreinforced, soft clay at the lower validity limit

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 20 kPa | | |
| Platform | φ′p = 40°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.8 | 0.8 | |
| Loaded length L (m) | 4.5 | 3.8 | |
| Characteristic loading q (kPa) | 220 | 320 | |
| Nγ platform (Table A1) | 109.00 | | ☐ |
| Kp·tanδ (Table A2) | 5.50 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0356 | 1.0421 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9467 | 0.9368 | ☐ |
| sp = 1 + W/L | 1.1778 | 1.2105 | ☐ |
| Subgrade resistance alone (kPa) | 106.5 | 107.1 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 440.0 | 480.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 825.5 | 816.9 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 352.0 | 384.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 1.231 | 1.290 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 1.290 | | ☐ |
| **Engine result** | **PASS, 1300 mm** | | ☐ |

### C3. Cohesive, reinforced

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 30 kPa | | |
| Platform | φ′p = 40°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 200 | 300 | |
| Nγ platform (Table A1) | 109.00 | | ☐ |
| Kp·tanδ (Table A2) | 5.50 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0389 | 1.0452 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 160.2 | 161.2 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 400.0 | 450.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 718.5 | 711.3 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 320.0 | 360.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.923 | 1.016 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 1.016 | | ☐ |
| Tult (kN/m), Td = Tult/2 (kN/m) | 40, 20.0 | | ☐ |
| Reinforcement relief 2Td/W (kPa) | 57.1 | | ☐ |
| Loading with reinforcement ignored: 1.25 q1k / 1.05 q2k (kPa) | 250.0 | 315.0 | ☐ |
| Reinforced thickness adopted (m) | 0.898 | | ☐ |
| **Engine result** | **PASS, 900 mm** | | ☐ |

### C4. Cohesive, subgrade alone adequate (no platform required)

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 80 kPa | | |
| Platform | φ′p = 40°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.9 | 0.9 | |
| Loaded length L (m) | 5.2 | 4.4 | |
| Characteristic loading q (kPa) | 100 | 130 | |
| Nγ platform (Table A1) | 109.00 | | ☐ |
| Kp·tanδ (Table A2) | 5.50 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0346 | 1.0409 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9481 | 0.9386 | ☐ |
| sp = 1 + W/L | 1.1731 | 1.2045 | ☐ |
| Subgrade resistance alone (kPa) | 425.4 | 428.0 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 200.0 | 195.0 | ☐ |
| Platform required? | No | | ☐ |
| **Engine result** | **PASS, 0 mm** | | ☐ |

### C5. Cohesive, platform angle between tabulated values (interpolation)

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 40 kPa | | |
| Platform | φ′p = 37.5°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 180 | 250 | |
| Nγ platform (Table A1) | 78.50 | | ☐ |
| Kp·tanδ (Table A2) | 4.30 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0389 | 1.0452 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 213.6 | 214.9 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 360.0 | 375.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 517.4 | 512.3 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 288.0 | 300.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.712 | 0.752 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 0.752 | | ☐ |
| **Engine result** | **PASS, 775 mm** | | ☐ |

### C6. Cohesive, minimum thickness governs

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 60 kPa | | |
| Platform | φ′p = 45°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 170 | 225 | |
| Nγ platform (Table A1) | 272.00 | | ☐ |
| Kp·tanδ (Table A2) | 10.00 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0389 | 1.0452 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 320.4 | 322.3 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 340.0 | 337.5 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 1792.9 | 1775.0 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 272.0 | 270.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.000 | 0.000 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 0.300 | | ☐ |
| **Engine result** | **PASS, 300 mm** | | ☐ |

### G1. Granular, unreinforced, water table not near the surface

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | φ′s = 30°, γ′s = 18 kN/m³ | | |
| Platform | φ′p = 40°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 200 | 300 | |
| Nγ subgrade (Table A1) | 22.40 | | ☐ |
| Nγ platform (Table A1) | 109.00 | | ☐ |
| Kp·tanδ (Table A2) | 5.50 | | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 132.9 | 131.6 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 400.0 | 450.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 718.5 | 711.3 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 320.0 | 360.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.998 | 1.089 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 1.089 | | ☐ |
| **Engine result** | **PASS, 1100 mm** | | ☐ |

### G2. Granular, reinforced

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | φ′s = 28°, γ′s = 18 kN/m³ | | |
| Platform | φ′p = 45°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.8 | 0.8 | |
| Loaded length L (m) | 4.5 | 3.8 | |
| Characteristic loading q (kPa) | 220 | 320 | |
| Nγ subgrade (Table A1) | 17.80 | | ☐ |
| Nγ platform (Table A1) | 272.00 | | ☐ |
| Kp·tanδ (Table A2) | 10.00 | | ☐ |
| sγ = 1 − 0.3 W/L | 0.9467 | 0.9368 | ☐ |
| sp = 1 + W/L | 1.1778 | 1.2105 | ☐ |
| Subgrade resistance alone (kPa) | 121.3 | 120.1 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 440.0 | 480.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 2059.9 | 2038.6 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 352.0 | 384.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.885 | 0.934 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 0.934 | | ☐ |
| Tult (kN/m), Td = Tult/2 (kN/m) | 60, 30.0 | | ☐ |
| Reinforcement relief 2Td/W (kPa) | 75.0 | | ☐ |
| Loading with reinforcement ignored: 1.25 q1k / 1.05 q2k (kPa) | 275.0 | 336.0 | ☐ |
| Reinforced thickness adopted (m) | 0.850 | | ☐ |
| **Engine result** | **PASS, 875 mm** | | ☐ |

### G3. Granular, subgrade angle between tabulated values (interpolation)

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | φ′s = 32.5°, γ′s = 18 kN/m³ | | |
| Platform | φ′p = 40°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 200 | 300 | |
| Nγ subgrade (Table A1) | 35.20 | | ☐ |
| Nγ platform (Table A1) | 109.00 | | ☐ |
| Kp·tanδ (Table A2) | 5.50 | | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 208.8 | 206.7 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 400.0 | 450.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 718.5 | 711.3 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 320.0 | 360.0 | ☐ |
| Platform material adequate? | Yes | | ☐ |
| Unreinforced thickness D (m) | 0.770 | 0.892 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 0.892 | | ☐ |
| **Engine result** | **PASS, 900 mm** | | ☐ |

### X1. DEFECT CASE: platform material inadequate, engine reports pass

| Quantity | Case 1 | Case 2 | Checked against BR 470 |
|---|---|---|---|
| Subgrade | cu = 40 kPa | | |
| Platform | φ′p = 35°, γp = 20 kN/m³ | | |
| Track width W (m) | 0.7 | 0.7 | |
| Loaded length L (m) | 3.6 | 3.1 | |
| Characteristic loading q (kPa) | 200 | 300 | |
| Nγ platform (Table A1) | 48.00 | | ☐ |
| Kp·tanδ (Table A2) | 3.10 | | ☐ |
| sc = 1 + 0.2 W/L | 1.0389 | 1.0452 | ☐ |
| sγ = 1 − 0.3 W/L | 0.9417 | 0.9323 | ☐ |
| sp = 1 + W/L | 1.1944 | 1.2258 | ☐ |
| Subgrade resistance alone (kPa) | 213.6 | 214.9 | ☐ |
| Loading, no platform: 2.0 q1k / 1.5 q2k (kPa) | 400.0 | 450.0 | ☐ |
| Platform required? | Yes | | ☐ |
| Platform material resistance (kPa) | 316.4 | 313.2 | ☐ |
| Loading on platform: 1.6 q1k / 1.2 q2k (kPa) | 320.0 | 360.0 | ☐ |
| Platform material adequate? | **No** | | ☐ |
| Unreinforced thickness D (m) | 1.003 | 1.156 | ☐ |
| Minimum thickness, lesser of 0.5W and 0.3 m (m) | 0.300 | | ☐ |
| Unreinforced thickness adopted (m) | 1.156 | | ☐ |
| **Engine result** | **PASS, 1175 mm** | | ☐ |

