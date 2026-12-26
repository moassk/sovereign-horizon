# Baseline log

## Initial snapshot — P1.1 regression harness baseline (2026-12-22)
- **Commit:** `1e017c5` (`SAVE_VERSION = 12`)
- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Key metrics:**
  - `avgWarsStarted`: `21.1`
  - `avgWarsActive`: `0.1`
  - `avgAlliancesFormed`: `59.45`
  - `avgSanctionsImposed`: `20.8`
  - `avgFocusesCompleted`: `197`
  - `avgWorldGdpT`: `48.69`
  - `avgStability`: `74.1`
  - `avgOilPriceUsd`: `33.6`
  - `avgMaxInflationPct`: `16.2`
  - `collapses`: `74` total events (`100%` run rate; `AGO`: 20, `BLR`: 20, `ECU`: 20, `IRQ`: 14)
  - `winPathRates` (first winner): `bloc 90% / econ 10% / military 0% / none 0%`
  - `avgFirstWinDay`: `1605`
  - `inflation >=12%`: started at day 0: `32` | avg crossing per run: `28.15` (earliest/median/avg first onset day: `7 / 21 / 31`)
- **Reason:** Initial P1.1 regression harness 10-year baseline snapshot (no prior snapshot overwritten).

## P1.6 — Starting world tension 26% → 6% (2026-12-22)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 12`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After:**
  - `worldTensionPerYear`:
    - Before (`26%` start): `[63.6, 75.1, 62.8, 37.8, 28.6, 31.6, 35.9, 20.9, 35.9, 25.4]`
    - After (`6%` start):  `[56.1, 72.3, 56.3, 32.8, 24.2, 29.8, 33.6, 23.3, 37.6, 25.8]`
  - `avgWarsStarted`: `21.1` → `20.5`
  - `avgWarsActive`: `0.1` → `0.2`
  - `avgAlliancesFormed`: `59.45` → `58.8`
  - `avgSanctionsImposed`: `20.8` → `21.05`
  - `avgWorldGdpT`: `48.69` → `48.19`
  - `avgStability`: `74.1` → `73.9`
  - `avgOilPriceUsd`: `33.6` → `37.6`
  - `avgMaxInflationPct`: `16.2` → `17.1`
  - `collapses`: `74` (`AGO: 20, BLR: 20, ECU: 20, IRQ: 14`) → `72` (`AGO: 20, ECU: 20, BLR: 19, IRQ: 13`)
  - `winPathRates` (`avgFirstWinDay`): `1605` → `1489`
  - `inflation >=12%` avg crossing/run: `28.15` → `24.8`
- **Reason:** P1.6 lowered historical starting `worldTension` and `tension` from `26` to `6`. Year-1 tension dropped from `63.6` to `56.1` (no spike above old baseline).

## P2.12 — Single world-tension adjuster (2026-12-22)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After:**
  - `worldTensionPerYear`:
    - Before (P1.6):  `[56.1, 72.3, 56.3, 32.8, 24.2, 29.8, 33.6, 23.3, 37.6, 25.8]`
    - After (P2.12):  `[60.4, 76.4, 61.5, 33.9, 24.5, 29.8, 34.3, 23, 37.9, 26.9]`
  - `avgWarsStarted`: `20.5` → `21.05`
  - `avgWarsActive`: `0.2` → `0.3`
  - `avgAlliancesFormed`: `58.8` → `58.9`
  - `avgSanctionsImposed`: `21.05` → `20.9`
  - `avgWorldGdpT`: `48.19` → `48.38`
  - `avgStability`: `73.9` → `74.1`
  - `avgOilPriceUsd`: `37.6` → `36.1`
  - `avgMaxInflationPct`: `17.1` → `16.9`
  - `collapses`: `72` (`AGO: 20, ECU: 20, BLR: 19, IRQ: 13`) → `73` (`AGO: 20, ECU: 20, BLR: 19, IRQ: 14`)
  - `winPathRates` (`avgFirstWinDay`): `1489` → `1497`
  - `inflation >=12%` avg crossing/run: `24.8` → `16.45`
- **Reason:** P2.12 routed all direct `w.tension` mutators (`blocs.ts`, `shadowWar.ts`, `unsc.ts`, `deterrence.ts`, `pulse.ts`, `succession.ts`, `diplomacyWar.ts`) through `adjustWorldTension()` in `util.ts`. Previously, OPEC votes, shadow-war detections, UNSC resolutions, and deterrence escalations updated only `w.tension` and were overwritten at month-end by `w.worldTension`; those deltas now persist immediately and keep the UI globe in sync.

## P2.2 — Fix inflation epidemic and deterministic collapses (2026-12-22)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After:**
  - `avgMaxInflationPct`: `16.9%` → `9.7%`
  - `inflation >=12%` started at Day 0: `32` → `9` (Year 5 avg `>12%`: `18.35` → `0.25`, max `1`; Year 10 avg `>12%`: `6.35` → `0.05`, max `1`)
  - `inflation >=12%` avg crossing/run: `16.45` → `0.95` (earliest/median/avg first onset day: `7 / 21 / 31` → `238 / 350 / 579`)
  - `collapses`: `73` (`AGO: 20 [100%], ECU: 20 [100%], BLR: 19 [95%], IRQ: 14 [70%]`) → `0` (`0%` run rate, max per-nation collapse rate `0%`)
  - `avgStability`: `74.1` → `74.7`
  - `avgWorldGdpT`: `48.38` → `48.20`
  - `avgOilPriceUsd`: `36.1` → `30.1`
  - `avgWarsStarted`: `21.05` → `22.55`
  - `avgWarsActive`: `0.3` → `0.15`
  - `avgAlliancesFormed`: `58.9` → `61.05`
  - `avgSanctionsImposed`: `20.9` → `21.05`
  - `worldTensionPerYear`:
    - Before (P2.12): `[60.4, 76.4, 61.5, 33.9, 24.5, 29.8, 34.3, 23, 37.9, 26.9]`
    - After (P2.2):   `[61.4, 80.6, 64.4, 41.5, 29.7, 34.2, 35.6, 18.6, 40.6, 31.4]`
  - `winPathRates` (`avgFirstWinDay`): `1497` → `1403`
- **Reason:** P2.2 normalized one-year 2000 currency/hyperinflation/debt outliers in `src/data/countries.ts` (starting with `AGO`, `BLR`, `ECU`, `IRQ`, plus HIPC/post-transition outliers) so Day-0 high-inflation nations drop from 32 to 9, and moderated `inflationAnchor` weekly convergence (`0.004` → `0.0065`) and commodity CPI shock pass-through (`cpiShock * 12` → `clamp(cpiShock * 9.5, -2.5, 5.5)`, `energyInfl` `2.8` → `2.4`) in `src/sim-core/economy.ts`. All deterministic collapses were eliminated (73 → 0) and inflation stays well below 10 nations above 12% at Day 0, Year 5, and Year 10.

## P2.3 — Monthly cash flow and sovereign debt consequences (2026-12-22)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P2.2):**
  - `SAU` Day-0 monthly cash flow: `-$0.07B/mo` (`budgetBalance +0.03%`) → `+$0.30B/mo` (`income $4.09B`, `expenses $3.79B`, `budgetBalance +2.39%`)
  - `avgMaxInflationPct`: `9.7%` → `11.0%`
  - `inflation >=12%` started at Day 0: `9` → `9` | avg crossing/run: `0.95` → `0.95` (earliest/median/avg onset day: `238 / 350 / 579` → `238 / 329 / 326`)
  - `collapses`: `0` → `4` (`JPN: 4/20 [20%]`; `AGO/BLR/ECU/IRQ: 0%`; all nations `<= 30%`)
  - `avgStability`: `74.7` → `75.1`
  - `avgWorldGdpT`: `48.20` → `48.30`
  - `avgOilPriceUsd`: `30.1` → `36.4`
  - `avgWarsStarted`: `22.55` → `21.5`
  - `avgWarsActive`: `0.15` → `0.1`
  - `avgAlliancesFormed`: `61.05` → `59.4`
  - `avgSanctionsImposed`: `21.05` → `20.85`
  - `worldTensionPerYear`:
    - Before (P2.2): `[61.4, 80.6, 64.4, 41.5, 29.7, 34.2, 35.6, 18.6, 40.6, 31.4]`
    - After (P2.3):  `[61, 82.1, 63.9, 38.9, 31.6, 32.3, 34.3, 21.3, 38, 25.8]`
  - `winPathRates` (`avgFirstWinDay`): `1403` (`bloc 100% / econ 0%`) → `1488` (`bloc 95% / econ 5%`)
- **Reason:** P2.3 raised the hydrocarbon exporter fiscal yield base (`3.5` → `5.8`) in `src/sim-core/economy.ts` so Saudi Arabia starts with a realistic positive monthly surplus (`+$0.30B/mo`), introduced a convex sovereign interest rate curve (`sovereignInterestRate`, tiers at 60% / 100% / 140% debt-to-GDP), added weekly sovereign-debt stability erosion above 100% (`sovereignDebtStabilityDrag`), and enforced credit refusal at `>= 160%` debt-to-GDP (`isCreditRefused`, `canAffordWithCredit`, `spendTreasuryOrDebt`, overdraft cutoff in `settleMonthlyTreasuryTick`, stimulus cutoff in `weeklyEconomyTick`). High-debt sovereigns (e.g., Japan at 135% starting debt) now experience real debt-spiral risk (20% collapse rate when hit by shocks) without violating the `<= 30%` collapse cap.

## P2.4 — War weariness, negotiated peace, and 5-year imposed ceasefire (2026-12-23)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P2.3):**
  - `maxObservedWarDurationDays`: `<= 304` days across all 20 runs (`0` wars over 5 years / 1,825 days)
  - `avgWarsStarted`: `21.5` → `18.6`
  - `avgWarsActive`: `0.1` → `0.2`
  - `avgAlliancesFormed`: `59.4` → `68.8`
  - `avgSanctionsImposed`: `20.85` → `21.7`
  - `avgWorldGdpT`: `48.30` → `50.00`
  - `avgStability`: `75.1` → `75.3`
  - `avgOilPriceUsd`: `36.4` → `29.1`
  - `avgMaxInflationPct`: `11.0%` → `9.6%`
  - `collapses`: `4` (`JPN: 4`) → `4` (`IRN: 2, JPN: 2`; max per-nation collapse rate `10%`)
  - `worldTensionPerYear`:
    - Before (P2.3): `[61, 82.1, 63.9, 38.9, 31.6, 32.3, 34.3, 21.3, 38, 25.8]`
    - After (P2.4):  `[59.7, 50.2, 44.8, 27.6, 26.5, 29.9, 29.3, 17.8, 27.1, 23.7]`
  - `winPathRates` (`avgFirstWinDay`): `1488` (`bloc 95% / econ 5%`) → `1412` (`bloc 100% / econ 0%`)
- **Reason:** P2.4 added time- and casualty-driven daily war weariness and stability erosion in `src/sim-core/systems/war.ts`, low-stability negotiated peace (`tryNegotiatedPeace` → `imposeCeasefire`), and a hard 5-year (`1825`-day) imposed ceasefire in `src/sim-core/peaceConference.ts` that stops fighting, freezes frontlines, opens a peace conference, and keeps player-involved conferences open until the player signs the final treaty. Protracted wars now conclude cleanly with lower runaway world tension (Y2 `82.1` → `50.2`) and zero wars exceeding 5 years.

## P2.5 — Convex expansion costs (garrison, admin, resistance, world tension) (2026-12-23)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P2.4):**
  - `avgWarsStarted`: `18.6` → `18.55`
  - `avgWarsActive`: `0.2` → `0.2`
  - `avgAlliancesFormed`: `68.8` → `68.2`
  - `avgSanctionsImposed`: `21.7` → `21.85`
  - `avgWorldGdpT`: `50.00` → `49.94`
  - `avgStability`: `75.3` → `75.4`
  - `avgOilPriceUsd`: `29.1` → `29.5`
  - `avgMaxInflationPct`: `9.6%` → `10.1%`
  - `collapses`: `4` (`IRN: 2, JPN: 2`) → `4` (`IRN: 2, JPN: 2`)
  - `worldTensionPerYear`:
    - Before (P2.4): `[59.7, 50.2, 44.8, 27.6, 26.5, 29.9, 29.3, 17.8, 27.1, 23.7]`
    - After (P2.5):  `[59.7, 49.9, 44.8, 28.2, 26.5, 29.8, 29.3, 17.9, 27.2, 23.6]`
  - `winPathRates` (`avgFirstWinDay`): `1412` (`bloc 100% / econ 0%`) → `1453` (`bloc 95% / econ 5%`)
- **Reason:** P2.5 introduced a convex per-zone overextension multiplier (`getExpansionOverextensionMultiplier`, `getExpansionCostProfile`) in `src/sim-core/occupation.ts` so garrison requirements, weekly administration cost (treasury + PP), resistance pressure, and weekly world tension all grow per zone as total occupied territory expands, plus international deterrence pushback and target-size overextension aversion (`getExpansionDeterrenceScore`, monthly tension & major-power friction) in `src/sim-core/deterrence.ts`. Occupying a large neighbor now costs strictly more per zone than occupying a small neighbor.

## P2.9 — Fewer early wars (AI war tension + Casus Belli gate) (2026-12-23)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P2.5):**
  - **Year-1 wars started (across 20 seeds):** `5.75` avg/run (`115` total: `111` Tier-1, `4` Tier-2) → **`0.50` avg/run** (`10` total: `7` Tier-1, `3` Tier-2; `-91.3%`)
  - `avgWarsStarted` (10y): `18.55` → `11.85`
  - `avgWarsActive`: `0.2` → `0.1`
  - `avgAlliancesFormed`: `68.2` → `63.6`
  - `avgSanctionsImposed`: `21.85` → `21.55`
  - `avgWorldGdpT`: `49.94` → `49.65`
  - `avgStability`: `75.4` → `73.9`
  - `avgOilPriceUsd`: `29.5` → `32.9`
  - `avgMaxInflationPct`: `10.1%` → `9.8%`
  - `collapses`: `4` (`IRN: 2, JPN: 2`) → `5` (`IRN: 5 [25%]`; all nations `<= 30%`)
  - `worldTensionPerYear`:
    - Before (P2.5): `[59.7, 49.9, 44.8, 28.2, 26.5, 29.8, 29.3, 17.9, 27.2, 23.6]`
    - After (P2.9):  `[17, 33.9, 50.3, 45.5, 30.1, 20.5, 14.6, 18, 21, 18]`
  - `winPathRates` (`avgFirstWinDay`): `1453` (`bloc 95% / econ 5%`) → `1450` (`bloc 90% / econ 10%`)
- **Reason:** P2.9 gated Tier-1 AI war declarations in `src/sim-core/ai/tier1.ts` and `src/sim-core/diplomacyWar.ts` (`canAiDeclareWar`, `executeAiWarStep`) so the AI declares war only when `worldTension >= AI_WAR_MIN_WORLD_TENSION` (`25`, `15` in sandbox) AND it holds a valid ready Casus Belli (justifying only once `worldTension >= 16`, `8` in sandbox). Year-1 wars dropped 91% (`5.75` → `0.50`/run) and Year-1 tension cooled from `59.7` to `17.0` while realistic Casus-Belli-justified wars still occur in Years 2–10.

## P2.10 — Justification time and new Casus Belli (2026-12-23)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 13`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P2.9):**
  - `avgWarsStarted`: `11.85` → `11.15`
  - `avgWarsActive`: `0.1` → `0.0`
  - `avgAlliancesFormed`: `63.6` → `64.6`
  - `avgSanctionsImposed`: `21.55` → `21.95`
  - `avgWorldGdpT`: `49.65` → `50.48`
  - `avgStability`: `73.9` → `75.9`
  - `avgOilPriceUsd`: `32.9` → `34.4`
  - `avgMaxInflationPct`: `9.8%` → `9.7%`
  - `collapses`: `5` (`IRN: 5`) → `5` (`IRN: 5`)
  - `worldTensionPerYear`:
    - Before (P2.9):  `[17, 33.9, 50.3, 45.5, 30.1, 20.5, 14.6, 18, 21, 18]`
    - After (P2.10):  `[16.7, 32.5, 47.3, 46.4, 36.5, 24.6, 18.3, 15.2, 13, 13.3]`
  - `winPathRates` (`avgFirstWinDay`): `1450` (`bloc 90% / econ 10%`) → `1442` (`bloc 95% / econ 5%`)
- **Reason:** P2.10 lengthened Casus Belli justification times to tiered historical values (`defensiveCoalition: 60d`, `unPariah: 60d`, `borderDispute: 90d`, `unpaidLoans: 90d`, `breachedInvestments: 90d`, `resourceClaim: 120d`, `regimeChange: 150d`) and added 3 new Casus Belli types (`unPariah`, `unpaidLoans`, `breachedInvestments`) with Arabic reasons in `src/sim-core/diplomacyWar.ts`, `src/sim-core/unsc.ts`, `src/sim-core/types.ts`, `src/i18n/ar.ts`, and `src/ui/DiplomacyTab.tsx`. Longer justification windows slightly lowered total 10y wars (`11.85` → `11.15`) and lifted average stability (`73.9` → `75.9`).

## P3.6 — Remove legacy force-package and theater-commander fields (2026-12-23)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 14`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P2.10):**
  - `avgWarsStarted`: `11.15` → `8.65` (`-2.50`)
  - `avgWarsActive`: `0.00` → `0.15` (`+0.15`)
  - `avgAlliancesFormed`: `64.60` → `70.75` (`+6.15`)
  - `avgSanctionsImposed`: `21.95` → `22.10` (`+0.15`)
  - `avgFocusesCompleted`: `197` → `197` (no change)
  - `avgWorldGdpT`: `50.48` → `50.36` (`-0.12`)
  - `avgStability`: `75.90` → `75.60` (`-0.30`)
  - `avgOilPriceUsd`: `34.40` → `34.00` (`-0.40`)
  - `avgMaxInflationPct`: `9.70` → `9.30` (`-0.40`)
  - `totalCollapseEvents`: `5` → `1` (`-4`)
  - `worldTensionPerYear`:
    - Before (P2.10): `[16.7, 32.5, 47.3, 46.4, 36.5, 24.6, 18.3, 15.2, 13.0, 13.3]`
    - After (P3.6):   `[12.3, 14.6, 24.1, 34.1, 35.6, 27.1, 21.3, 22.4, 16.3, 16.3]`
  - `armySize` metric unit changed from the removed 6-force-package sum to battalion-equivalent deployed division strength via `totalForces(w, c)` (e.g. `USA`: `339.84` → `35.19`, `CHN`: `214.20` → `35.15`, `SAU`: `82.25` → `35.92`).
- **Reason:** P3.6 removed `WorldState.forces` and `WorldState.activeCommander` plus `assignCommander`/`recruitForce` commands and migrated all combat, power, attrition, projection, and command bonuses to deployed divisions, equipment stockpiles, fleets, Field Marshals, and Generals. `SAVE_VERSION` bumped from `13` to `14` (older v2–v13 saves load cleanly ignoring the removed fields; unsupported versions throw the Arabic legacy-save message).

## R2.2 — One ruler per period in leader data (2026-12-24)
- **Snapshot file:** `scripts/baseline-10y.json` (`SAVE_VERSION = 14`)
- **Config:** 20 runs × 10y (3,650 days), 168 nations, `invalidRuns: 0`
- **Before vs After (vs P3.6; the tree before this part matched the P3.6 snapshot exactly):**
  - `avgWarsStarted`: `8.65` → `8.85`
  - `avgWarsActive`: `0.15` → `0.25`
  - `avgAlliancesFormed`: `70.75` → `70.10`
  - `avgSanctionsImposed`: `22.10` → `22.05`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.36` → `50.34`
  - `avgStability`: `75.60` → `75.50`
  - `avgOilPriceUsd`: `34.00` → `34.90`
  - `avgMaxInflationPct`: `9.30` → `9.60`
  - `collapses`: `1` (`JPN: 1`) → `1` (`JPN: 1`)
  - `inflation >=12%`: day 0 `9` → `9` | avg crossing/run `0.55` → `0.50`
  - `worldTensionPerYear`:
    - Before (P3.6): `[12.3, 14.6, 24.1, 34.1, 35.6, 27.1, 21.3, 22.4, 16.3, 16.3]`
    - After (R2.2):  `[12.3, 14.6, 24.1, 34.1, 35.2, 24.6, 22.8, 21.4, 17.1, 18.4]`
  - `winPathRates` (`avgFirstWinDay`): `1413` → `1413` (first winner `bloc 95% / econ 5%` unchanged; bloc achieved in any run `100%` → `95%`)
- **Reason:** `leaders` in the SAU, IRN, TUR and RUS content packs now holds one ruler per period, and crown prince / presidents under the Supreme Leader / Davutoglu / Gul's later offices moved to `ministers`. Leader trait bonuses weigh `0.5` and minister bonuses `0.25`, so the active bonuses changed: SAU stays under King Salman from 2017, IRN under the Supreme Leader, TUR under Erdogan after 2014, and RUS returns to Putin in 2012 (with no extra modifiers, so his year-2000 bonuses are not counted twice).

## P3.7b — Division reinforcement (2026-12-24)

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `8.85` → `9.2`
  - `avgWarsActive`: `0.25` → `0.1`
  - `avgAlliancesFormed`: `70.1` → `69.4`
  - `avgSanctionsImposed`: `22.05` → `22.35`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.34` → `50.17`
  - `avgStability`: `75.5` → `74.8`
  - `avgOilPriceUsd`: `34.9` → `36.2`
  - `avgMaxInflationPct`: `9.6` → `9.4`
  - `collapses`: `1` {'JPN': 1} → `1` {'IRQ': 1}
  - `worldTensionPerYear`: `[12.3, 14.6, 24.1, 34.1, 35.2, 24.6, 22.8, 21.4, 17.1, 18.4]` → `[12.3, 14.6, 25.5, 34.8, 36.5, 26.8, 24.3, 22.5, 18, 18.3]`
- **Reason:** Damaged divisions now regain 1 strength point a day, paid from the manpower pool and equipment stockpile. This repairs the attrition that the abstract war system (systems/war.ts) applies in AI wars and that nothing repaired before; the batch has zero land battles. Baseline update for session 3C was approved by the user.

## P2.11.2 — Year-2000 equipment (2026-12-24)

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `9.2` → `9.35`
  - `avgWarsActive`: `0.1` → `0`
  - `avgAlliancesFormed`: `69.4` → `70.6`
  - `avgSanctionsImposed`: `22.35` → `22.3`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.17` → `50.31`
  - `avgStability`: `74.8` → `75.1`
  - `avgOilPriceUsd`: `36.2` → `33`
  - `avgMaxInflationPct`: `9.4` → `9.1`
  - `collapses`: `1` {'IRQ': 1} → `0` {}
  - `worldTensionPerYear`: `[12.3, 14.6, 25.5, 34.8, 36.5, 26.8, 24.3, 22.5, 18, 18.3]` → `[12.3, 14.4, 25.1, 35, 41.7, 31.7, 26.7, 22.4, 16, 14.5]`
- **Reason:** CORE_EQUIPMENT_2000 now follows Table A of docs/data/FORCES_2000.md; FRA, GBR, DEU, IND and ISR scaled by 0.8; Iraq starts with no fleet. Allowed by session 2D.

## P2.11.3 — Year-2000 standing divisions (2026-12-24)

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `9.35` → `6.3`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `70.6` → `69.5`
  - `avgSanctionsImposed`: `22.3` → `22.55`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.31` → `50.46`
  - `avgStability`: `75.1` → `75.6`
  - `avgOilPriceUsd`: `33` → `35.9`
  - `avgMaxInflationPct`: `9.1` → `9.3`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.3, 14.4, 25.1, 35, 41.7, 31.7, 26.7, 22.4, 16, 14.5]` → `[12.2, 14.6, 21.5, 34.7, 32.2, 22.7, 18.7, 15.6, 14, 13.7]`
- **Reason:** The nine nations start with the divisions of Table B at reduced strength, placed on hostile borders first; all others keep the old rule. Under-strength divisions reinforce from day one (P3.7b). Year 1, 20 seeds: none of the nine goes bankrupt or collapses and none is at war before or after; year-1 treasury/inflation changes are small (USA 386.7→391.4 / 3.74→3.70, RUS 17.1→16.1 / 16.24→15.91, CHN 54.4→54.8 / 0.84→0.95, SAU 14.4→14.1 / 0.79→0.83, ARE 6.7→6.9 / 1.53→1.47, EGY 4.6→4.9 / 2.69→2.88, TUR 11.8→10.6 / 16.74→16.16, IRN 3.2→3.5 / 15.14→15.10, IRQ 1.2→1.2 / 14.28→14.50). Over 10 years avgWarsStarted falls because the large armies deter. Allowed by session 2D.

## BAL.1 — armor battalion defense 16 -> 24

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.3` → `8.1`
  - `avgWarsActive`: `0` → `0.1`
  - `avgAlliancesFormed`: `69.5` → `69.05`
  - `avgSanctionsImposed`: `22.55` → `22.6`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.46` → `49.94`
  - `avgStability`: `75.6` → `74.4`
  - `avgOilPriceUsd`: `35.9` → `33.6`
  - `avgMaxInflationPct`: `9.3` → `9.4`
  - `collapses`: `0` {} → `1` {'JPN': 1}
  - `worldTensionPerYear`: `[12.2, 14.6, 21.5, 34.7, 32.2, 22.7, 18.7, 15.6, 14, 13.7]` → `[12.2, 14.9, 20.2, 38.6, 40.8, 25.8, 24.2, 20, 14.8, 17.3]`
- **Reason:** Armor defense change shifts AI war decisions (more wars). The single JPN collapse was accepted by the user; JPN can already collapse on unchanged code in other seeds (2/60).

## P2.11.5 — Sourced force corrections (2026-12-24)

- **Snapshot file:** `scripts/baseline-10y.json` (not rewritten: no difference)
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:** identical in every field except `elapsedMs` (`avgWarsStarted` 8.1, `avgWorldGdpT` 49.94, `avgStability` 74.4, `collapses` unchanged).
- **Reason:** TUR artillery 1230 → 2950 and ARE armor 265 → 200, per docs/drafts/FORCES_2000_CHECK.md.

## 3E.1 — AI armies fight

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `8.1` → `11`
  - `avgWarsActive`: `0.1` → `0.05`
  - `avgAlliancesFormed`: `69.05` → `64.35`
  - `avgSanctionsImposed`: `22.6` → `22.8`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.94` → `49.35`
  - `avgStability`: `74.4` → `74.4`
  - `avgOilPriceUsd`: `33.6` → `37.8`
  - `avgMaxInflationPct`: `9.4` → `9.9`
  - `collapses`: `1` {'JPN': 1} → `0` {}
  - `worldTensionPerYear`: `[12.2, 14.9, 20.2, 38.6, 40.8, 25.8, 24.2, 20, 14.8, 17.3]` → `[14.2, 37.5, 47.1, 39.8, 31.5, 23.2, 19.2, 19.9, 22.2, 22.3]`
- **Reason:** The AI now trains divisions, covers borders, attacks and takes land (0 -> 336 land battles in the AI-only batch); it releases conquered nations it cannot afford. No nation collapses.

## 3E.2 — AI buildings, navy, air, mercenaries

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `11` → `9.05`
  - `avgWarsActive`: `0.05` → `0`
  - `avgAlliancesFormed`: `64.35` → `68.8`
  - `avgSanctionsImposed`: `22.8` → `22.95`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.35` → `49.95`
  - `avgStability`: `74.4` → `75`
  - `avgOilPriceUsd`: `37.8` → `31.2`
  - `avgMaxInflationPct`: `9.9` → `9.3`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[14.2, 37.5, 47.1, 39.8, 31.5, 23.2, 19.2, 19.9, 22.2, 22.3]` → `[12.7, 20.2, 25.2, 43.6, 39.6, 25.4, 24.9, 23.4, 17.7, 15.9]`
- **Reason:** The AI now builds (11342 projects over 20 runs), deploys fleets (2260), flies air missions (446) and hires mercenaries (6) with the player's functions and prices. No nation collapses.

## 3E.3 — AI casus belli

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `9.05` → `7`
  - `avgWarsActive`: `0` → `0.05`
  - `avgAlliancesFormed`: `68.8` → `69.7`
  - `avgSanctionsImposed`: `22.95` → `23`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.95` → `50.29`
  - `avgStability`: `75` → `74.6`
  - `avgOilPriceUsd`: `31.2` → `33.6`
  - `avgMaxInflationPct`: `9.3` → `9.4`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.7, 20.2, 25.2, 43.6, 39.6, 25.4, 24.9, 23.4, 17.7, 15.9]` → `[12.7, 20.2, 22, 29.4, 26.9, 19.2, 21, 24.3, 22.2, 22.1]`
- **Reason:** Regional AI powers no longer start wars without a casus belli; the batch counts 0 such wars (was 9 -> 7 wars per run).

## 3F.2 — successor traits replace the old head's

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7` → `6.1`
  - `avgWarsActive`: `0.05` → `0.05`
  - `avgAlliancesFormed`: `69.7` → `68.3`
  - `avgSanctionsImposed`: `23` → `23.2`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.29` → `48.88`
  - `avgStability`: `74.6` → `74.2`
  - `avgOilPriceUsd`: `33.6` → `34.2`
  - `avgMaxInflationPct`: `9.4` → `9.4`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.7, 20.2, 22, 29.4, 26.9, 19.2, 21, 24.3, 22.2, 22.1]` → `[12.7, 20.2, 21.6, 26.6, 25.5, 19.6, 20, 23.7, 19.4, 17.4]`
- **Reason:** Old head-of-state bonuses are dropped once a successor takes over, so late-game bonuses shrink; no nation collapses.

## 3G.1 — satellites and decision modifiers

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.1` → `4.1`
  - `avgWarsActive`: `0.05` → `0.1`
  - `avgAlliancesFormed`: `68.3` → `69.25`
  - `avgSanctionsImposed`: `23.2` → `22.1`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `48.88` → `50.04`
  - `avgStability`: `74.2` → `75.5`
  - `avgOilPriceUsd`: `34.2` → `34.3`
  - `avgMaxInflationPct`: `9.4` → `9.2`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.7, 20.2, 21.6, 26.6, 25.5, 19.6, 20, 23.7, 19.4, 17.4]` → `[12.1, 12.1, 21.5, 26, 25.1, 19.6, 17.1, 14.9, 14.1, 18.8]`
- **Reason:** Satellites added to 9 decision trees; defense cost, procurement cost, cohesion, intelligence and command now apply. AI wars per run 6.1 -> 4.1; no nation collapses.

## 3H — victory paths

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `4.1` → `4.1`
  - `avgWarsActive`: `0.1` → `0.1`
  - `avgAlliancesFormed`: `69.25` → `69.25`
  - `avgSanctionsImposed`: `22.1` → `22.1`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.04` → `50.04`
  - `avgStability`: `75.5` → `75.5`
  - `avgOilPriceUsd`: `34.3` → `34.3`
  - `avgMaxInflationPct`: `9.2` → `9.2`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 21.5, 26, 25.1, 19.6, 17.1, 14.9, 14.1, 18.8]` → `[12.1, 12.1, 21.5, 26, 25.1, 19.6, 17.1, 14.9, 14.1, 18.8]`
- **Reason:** Victory conditions now follow ROADMAP_RULES (1.5x world GDP share, regional alliance of 5+, chokepoints + top-3 army + capital never lost), counted from year 5. The batch's victory-race metrics change; gameplay does not.

## 4C.2 — AI under fog

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `4.1` → `6.05`
  - `avgWarsActive`: `0.1` → `0`
  - `avgAlliancesFormed`: `69.25` → `66.6`
  - `avgSanctionsImposed`: `22.1` → `22.65`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `50.04` → `49.07`
  - `avgStability`: `75.5` → `74.9`
  - `avgOilPriceUsd`: `34.3` → `39.6`
  - `avgMaxInflationPct`: `9.2` → `9.5`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 21.5, 26, 25.1, 19.6, 17.1, 14.9, 14.1, 18.8]` → `[12.1, 12.1, 20.5, 39.4, 36.8, 28.7, 19.2, 14.7, 12.7, 12.6]`
- **Reason:** The AI judges other armies by estimates and visible defenders. Wars per run 4.1 -> 6; no nation collapses.

## 4D.1 — terrain penalties

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.05` → `6.7`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `66.6` → `66.7`
  - `avgSanctionsImposed`: `22.65` → `22.5`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.07` → `49.25`
  - `avgStability`: `74.9` → `75.5`
  - `avgOilPriceUsd`: `39.6` → `39.9`
  - `avgMaxInflationPct`: `9.5` → `9.7`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 20.5, 39.4, 36.8, 28.7, 19.2, 14.7, 12.7, 12.6]` → `[12.1, 12.1, 20.7, 38.9, 36.5, 30, 20.2, 16.7, 14.7, 13.1]`
- **Reason:** ROADMAP_RULES terrain rule replaces the old mountain/desert multipliers and mountaineer bonus. BAL.2 desert expectation reversed (armor without desert capability no longer wins there). Land attacker win rate 72% -> 60% (AI batch), 47% -> 31% (war lab); no collapses.

## CTRL.1 — long marches

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.7` → `6.7`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `66.7` → `66.7`
  - `avgSanctionsImposed`: `22.5` → `22.5`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.25` → `49.25`
  - `avgStability`: `75.5` → `75.5`
  - `avgOilPriceUsd`: `39.9` → `40.8`
  - `avgMaxInflationPct`: `9.7` → `9.7`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 20.7, 38.9, 36.5, 30, 20.2, 16.7, 14.7, 13.1]` → `[12.1, 12.1, 20.7, 38.9, 36.5, 30, 20.2, 16.8, 14.7, 13.2]`
- **Reason:** One order now walks a division to any zone reachable through friendly ground (AI front planning benefits too): war lab battles 447 -> 396, attacker win rate 31% -> 44%; no collapses.

## 4D2.2 — bridges and military roads

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.7` → `6.5`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `66.7` → `66.7`
  - `avgSanctionsImposed`: `22.5` → `22.55`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.25` → `48.95`
  - `avgStability`: `75.5` → `75.4`
  - `avgOilPriceUsd`: `40.8` → `34.3`
  - `avgMaxInflationPct`: `9.7` → `9.5`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 20.7, 38.9, 36.5, 30, 20.2, 16.8, 14.7, 13.2]` → `[12.1, 12.1, 20.7, 38.8, 36.4, 29.1, 19.5, 17.7, 14.5, 12.3]`
- **Reason:** The AI now builds bridges and military roads on zones facing its enemies. No collapses.

## P5.11 — factory-based production

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.5` → `6.85`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `66.7` → `66.65`
  - `avgSanctionsImposed`: `22.55` → `22.6`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `48.95` → `49.04`
  - `avgStability`: `75.4` → `74.8`
  - `avgOilPriceUsd`: `34.3` → `39.2`
  - `avgMaxInflationPct`: `9.5` → `9.6`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 20.7, 38.8, 36.4, 29.1, 19.5, 17.7, 14.5, 12.3]` → `[12.1, 12.1, 20, 38.1, 34, 27.3, 20.5, 19, 18.6, 14.9]`
- **Reason:** Factory lines with efficiency and upkeep; GCC states make no heavy weapons; cash purchases are delayed imports. No collapses.

## 5E2.1 — weapon classes

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.85` → `6.5`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `66.65` → `66.7`
  - `avgSanctionsImposed`: `22.6` → `22.55`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `49.04` → `48.94`
  - `avgStability`: `74.8` → `74.2`
  - `avgOilPriceUsd`: `39.2` → `45.2`
  - `avgMaxInflationPct`: `9.6` → `9.8`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 20, 38.1, 34, 27.3, 20.5, 19, 18.6, 14.9]` → `[12.1, 12.1, 20.5, 39, 34.3, 24.9, 20, 18.2, 16.8, 15.1]`
- **Reason:** Five new weapon classes with their effects; pre-SAVE-29 arsenals are refused with the legacy message. No collapses.

## 5E2.2 — resource sources and needs

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.5` → `6.1`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `66.7` → `68.75`
  - `avgSanctionsImposed`: `22.55` → `22.5`
  - `avgFocusesCompleted`: `197` → `197`
  - `avgWorldGdpT`: `48.94` → `49.41`
  - `avgStability`: `74.2` → `74.8`
  - `avgOilPriceUsd`: `45.2` → `40.9`
  - `avgMaxInflationPct`: `9.8` → `9.5`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 20.5, 39, 34.3, 24.9, 20, 18.2, 16.8, 15.1]` → `[12.1, 12.1, 22.8, 36.8, 34.2, 21.3, 17.7, 16.1, 13.8, 18.8]`
- **Reason:** Prices follow scarcity; needs follow army, population and climate; pledges and sales. No collapses.

## 5F0.1 tree loader

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.1` → `6.35`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `68.75` → `62.45`
  - `avgSanctionsImposed`: `22.5` → `22.85`
  - `avgFocusesCompleted`: `197` → `198.3`
  - `avgWorldGdpT`: `49.41` → `48.05`
  - `avgStability`: `74.8` → `74.5`
  - `avgOilPriceUsd`: `40.9` → `33`
  - `avgMaxInflationPct`: `9.5` → `9.6`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.1, 12.1, 22.8, 36.8, 34.2, 21.3, 17.7, 16.1, 13.8, 18.8]` → `[12.3, 12, 19.1, 29, 33.1, 23.4, 21.8, 24.6, 19.3, 19.7]`
- **Reason:** SAU, IRQ, IRN and USA now follow their tree files (choices, dates, defaults); effects arrive in 5F0.2

## 5F0.2 tree effects

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.35` → `12.75`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `62.45` → `62`
  - `avgSanctionsImposed`: `22.85` → `22.85`
  - `avgFocusesCompleted`: `198.3` → `197.7`
  - `avgWorldGdpT`: `48.05` → `48.02`
  - `avgStability`: `74.5` → `75.1`
  - `avgOilPriceUsd`: `33` → `34.2`
  - `avgMaxInflationPct`: `9.6` → `9.6`
  - `collapses`: `0` {} → `1` {'JPN': 1}
  - `worldTensionPerYear`: `[12.3, 12, 19.1, 29, 33.1, 23.4, 21.8, 24.6, 19.3, 19.7]` → `[12.2, 12.9, 20.6, 73.7, 58.2, 34.8, 27.5, 22.3, 16.7, 17.6]`
- **Reason:** tree-file effects now act (world tension, relations, defence pacts), so AI wars per run rose from 6.35 to 12.75; one Japan collapse in 20 runs, within the rule

## 5F0.3 tree events

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `12.75` → `14.25`
  - `avgWarsActive`: `0` → `0.1`
  - `avgAlliancesFormed`: `62` → `59.5`
  - `avgSanctionsImposed`: `22.85` → `23.55`
  - `avgFocusesCompleted`: `197.7` → `198.2`
  - `avgWorldGdpT`: `48.02` → `47.72`
  - `avgStability`: `75.1` → `75.1`
  - `avgOilPriceUsd`: `34.2` → `38`
  - `avgMaxInflationPct`: `9.6` → `10`
  - `collapses`: `1` {'JPN': 1} → `0` {}
  - `worldTensionPerYear`: `[12.2, 12.9, 20.6, 73.7, 58.2, 34.8, 27.5, 22.3, 16.7, 17.6]` → `[12.2, 28.1, 82.4, 57.3, 34.3, 25.4, 19.7, 18.4, 16.4, 19.7]`
- **Reason:** dated tree-file events now fire, including the 2003 coalition war against Iraq

## NIGHT.1 calls to war and homecoming

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `14.25` → `14.9`
  - `avgWarsActive`: `0.1` → `0.05`
  - `avgAlliancesFormed`: `59.5` → `59.55`
  - `avgSanctionsImposed`: `23.55` → `23.6`
  - `avgFocusesCompleted`: `198.2` → `198.2`
  - `avgWorldGdpT`: `47.72` → `46.9`
  - `avgStability`: `75.1` → `73.8`
  - `avgOilPriceUsd`: `38` → `37.5`
  - `avgMaxInflationPct`: `10` → `9.8`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.2,28.1,82.4,57.3,34.3,25.4,19.7,18.4,16.4,19.7]` → `[12.2,28.1,82.4,58.7,33.8,25.3,21.7,20.5,20.6,20.3]`
- **Reason:** Divisions left on foreign ground go home after a peace, so the next war starts from its own lines; AI calls to war are unchanged. No collapses.

## NIGHT.2 — AI wars that make sense

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `14.9` → `7`
  - `avgWarsActive`: `0.05` → `0`
  - `avgAlliancesFormed`: `59.55` → `61.9`
  - `avgSanctionsImposed`: `23.6` → `23.9`
  - `avgFocusesCompleted`: `198.2` → `197.75`
  - `avgWorldGdpT`: `46.9` → `48.86`
  - `avgStability`: `73.8` → `75.5`
  - `avgOilPriceUsd`: `37.5` → `33.6`
  - `avgMaxInflationPct`: `9.8` → `9.7`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.2,28.1,82.4,58.7,33.8,25.3,21.7,20.5,20.6,20.3]` → `[12.8,24.8,18.1,52.2,26.7,20.4,36.6,28.3,16.7,17.2]`
- **Reason:** Truces after a war, frozen conflicts held back by a guarantor, coalition and claim rules that fit the case, and a cap on how much a power gap adds to the wish for war. Average wars per run fall from 14.9 to 7; combat numbers are unchanged.

## NIGHT.3 — tree effects that were pending

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7` → `7`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `61.9` → `61.9`
  - `avgSanctionsImposed`: `23.9` → `23.9`
  - `avgFocusesCompleted`: `197.75` → `197.75`
  - `avgWorldGdpT`: `48.86` → `48.86`
  - `avgStability`: `75.5` → `75.5`
  - `avgOilPriceUsd`: `33.6` → `33.6`
  - `avgMaxInflationPct`: `9.7` → `9.7`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.8,24.8,18.1,52.2,26.7,20.4,36.6,28.3,16.7,17.2]` → `[12.8,24.8,18.1,52.2,26.7,20.4,36.6,28.3,16.7,17.2]`
- **Reason:** borderDefense, borderClash, rentSlots, powerDemand, power, workforce, oilDependence, canJoinWar, neutralIn, keepAlly, foreignTroopsLeave, allies and leader now work.

## NIGHT.4 — AI parity

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7` → `7.7`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `61.9` → `63.5`
  - `avgSanctionsImposed`: `23.9` → `23.9`
  - `avgFocusesCompleted`: `197.75` → `198.15`
  - `avgWorldGdpT`: `48.86` → `48.31`
  - `avgStability`: `75.5` → `74.9`
  - `avgOilPriceUsd`: `33.6` → `32.9`
  - `avgMaxInflationPct`: `9.7` → `9.7`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.8,24.8,18.1,52.2,26.7,20.4,36.6,28.3,16.7,17.2]` → `[12.8,24.5,18.3,55.7,29.1,21.1,39.8,29.6,17.4,19.7]`
- **Reason:** The AI trains and equips divisions for terrain, moves factory lines, imports arms, trades resources with other AI nations, and pledges or rents a factory when in danger.

## P5.16 — favors between allies

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7.7` → `7.6`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `63.5` → `63.25`
  - `avgSanctionsImposed`: `23.9` → `23.9`
  - `avgFocusesCompleted`: `198.15` → `198.1`
  - `avgWorldGdpT`: `48.31` → `48.44`
  - `avgStability`: `74.9` → `75.3`
  - `avgOilPriceUsd`: `32.9` → `30.4`
  - `avgMaxInflationPct`: `9.7` → `9.6`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.8,24.5,18.3,55.7,29.1,21.1,39.8,29.6,17.4,19.7]` → `[12.8,24.5,18.4,55.7,29.4,21.3,39.8,29.9,17.2,18.9]`
- **Reason:** Major AI powers send war aid to allies at war and call in the favor when losing.

## P5.17 — diplomacy options

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7.6` → `7.6`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `63.25` → `63.25`
  - `avgSanctionsImposed`: `23.9` → `23.9`
  - `avgFocusesCompleted`: `198.1` → `198.1`
  - `avgWorldGdpT`: `48.44` → `48.44`
  - `avgStability`: `75.3` → `75.3`
  - `avgOilPriceUsd`: `30.4` → `30.4`
  - `avgMaxInflationPct`: `9.6` → `9.6`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[12.8,24.5,18.4,55.7,29.4,21.3,39.8,29.9,17.2,18.9]` → `[12.8,24.5,18.4,55.7,29.4,21.3,39.8,29.9,17.2,18.9]`
- **Reason:** Military access ends with wars and sanctions; offers need a player, so AI-only runs barely move.

## 5F1.1 — five more decision trees

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7.6` → `8.8`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `63.25` → `46.15`
  - `avgSanctionsImposed`: `23.9` → `23.75`
  - `avgFocusesCompleted`: `198.1` → `181.65`
  - `avgWorldGdpT`: `48.44` → `46.61`
  - `avgStability`: `75.3` → `73.7`
  - `avgOilPriceUsd`: `30.4` → `32.3`
  - `avgMaxInflationPct`: `9.6` → `9.7`
  - `collapses`: `0 {}` → `0 {}`
  - `worldTensionPerYear`: `[12.8,24.5,18.4,55.7,29.4,21.3,39.8,29.9,17.2,18.9]` → `[13.5,35.2,29.2,45.3,29.8,30.9,34.7,22.5,27.6,27.2]`
- **Reason:** Russia, China, Egypt, Turkey and the Emirates now follow their approved tree files instead of the generated decisions.

## P5.20 — dynamic crisis engine

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `8.8` → `7.8`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `46.15` → `47.45`
  - `avgSanctionsImposed`: `23.75` → `23.9`
  - `avgFocusesCompleted`: `181.65` → `181.6`
  - `avgWorldGdpT`: `46.61` → `47.5`
  - `avgStability`: `73.7` → `74.9`
  - `avgOilPriceUsd`: `32.3` → `38.3`
  - `avgMaxInflationPct`: `9.7` → `10`
  - `collapses`: `0` {} → `0` {}
  - `worldTensionPerYear`: `[13.5,35.2,29.2,45.3,29.8,30.9,34.7,22.5,27.6,27.2]` → `[13.9,30.8,27.6,41,23.8,25.8,33.3,21.8,22,22.9]`
- **Reason:** Crises weaken troubled states and cost help; run on top of the five new decision trees.

## E1 — fixed rules

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7.8` → `7.1`
  - `avgWarsActive`: `0` → `0.05`
  - `avgAlliancesFormed`: `47.45` → `45.35`
  - `avgSanctionsImposed`: `23.9` → `23.65`
  - `avgFocusesCompleted`: `181.6` → `181.65`
  - `avgWorldGdpT`: `47.5` → `47.5`
  - `avgStability`: `74.9` → `75.3`
  - `avgOilPriceUsd`: `38.3` → `37.4`
  - `avgMaxInflationPct`: `10` → `10`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[13.9,30.8,27.6,41,23.8,25.8,33.3,21.8,22,22.9]` → `[13.9,31.5,25.5,44.2,24.7,19.5,31.2,24.1,23.4,15.4]`
- **Reason:** Nations across a strait no longer share a land front, annexed land is the owner's own, and peace offers and friendship have a 30-day pause.

## E2 — the ground decides the war

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `7.1` → `6.3`
  - `avgWarsActive`: `0.05` → `0`
  - `avgAlliancesFormed`: `45.35` → `46.2`
  - `avgSanctionsImposed`: `23.65` → `23.15`
  - `avgFocusesCompleted`: `181.65` → `181.6`
  - `avgWorldGdpT`: `47.5` → `47.15`
  - `avgStability`: `75.3` → `74.4`
  - `avgOilPriceUsd`: `37.4` → `36.1`
  - `avgMaxInflationPct`: `10` → `10`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[13.9,31.5,25.5,44.2,24.7,19.5,31.2,24.1,23.4,15.4]` → `[13.9,32.6,24.6,41.6,23.8,17.9,30.1,20.7,23.1,15.4]`
- **Reason:** Only lost land beats a nation, exhaustion ends a war as a ceasefire, and AI victors no longer force a side to lose.

## E2B + E10 + E11 + E3 + E4 baseline

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `6.3` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `46.2` → `49.35`
  - `avgSanctionsImposed`: `23.15` → `23.05`
  - `avgFocusesCompleted`: `181.6` → `181.9`
  - `avgWorldGdpT`: `47.15` → `47.19`
  - `avgStability`: `74.4` → `74.8`
  - `avgOilPriceUsd`: `36.1` → `33.5`
  - `avgMaxInflationPct`: `10` → `9.6`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[13.9,32.6,24.6,41.6,23.8,17.9,30.1,20.7,23.1,15.4]` → `[13.7,19.9,13.1,26.8,14,12.2,16.7,12.1,14.2,12]`
- **Reason:** The AI weighs every war before it starts one (E11), so only the two wars of 2003 from the decision trees are left. No nation collapses.

## E5 and E6 — new map, sea transport, worn-out divisions leave battles

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `49.35` → `49`
  - `avgSanctionsImposed`: `23.05` → `23.55`
  - `avgFocusesCompleted`: `181.9` → `181.65`
  - `avgWorldGdpT`: `47.19` → `47.63`
  - `avgStability`: `74.8` → `75.4`
  - `avgOilPriceUsd`: `33.5` → `36.7`
  - `avgMaxInflationPct`: `9.6` → `9.8`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[13.7,19.9,13.1,26.8,14,12.2,16.7,12.1,14.2,12]` → `[13.7,19.9,13.1,25.6,13.7,12.2,16.3,12.3,13.8,12.3]`
- **Reason:** New tile shapes and capitals; far wars are fought on the ground after a sea voyage; divisions worn out in a battle now leave it; the AI weighs attacks by the measures of the battle.

## E7 — government decisions and loans

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `49` → `199.4`
  - `avgSanctionsImposed`: `23.55` → `19.2`
  - `avgFocusesCompleted`: `181.65` → `181.4`
  - `avgWorldGdpT`: `47.63` → `47.82`
  - `avgStability`: `75.4` → `74.9`
  - `avgOilPriceUsd`: `36.7` → `36.8`
  - `avgMaxInflationPct`: `9.8` → `9`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[13.7,19.9,13.1,25.6,13.7,12.2,16.3,12.3,13.8,12.3]` → `[22.2,43.8,31.6,41.2,28.2,24.4,31.1,26.1,25.3,19.6]`
- **Reason:** The AI now takes repeatable government decisions and loans by its most urgent need.

## E8 — falling resource prices, upkeep, bankruptcy steps

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `199.4` → `193.9`
  - `avgSanctionsImposed`: `19.2` → `20.4`
  - `avgFocusesCompleted`: `181.4` → `182`
  - `avgWorldGdpT`: `47.82` → `48.24`
  - `avgStability`: `74.9` → `73.8`
  - `avgOilPriceUsd`: `36.8` → `40.9`
  - `avgMaxInflationPct`: `9` → `9.9`
  - `collapses`: `0` → `1`
  - `worldTensionPerYear`: `[22.2,43.8,31.6,41.2,28.2,24.4,31.1,26.1,25.3,19.6]` → `[22.2,40.2,34.3,48,40.7,32,35.1,30,30.9,25.2]`
- **Reason:** Resource sales bring less, large armies cost the treasury, and every AI nation covers its overdraft with loans.

## E9 — research

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `193.9` → `193.95`
  - `avgSanctionsImposed`: `20.4` → `20.55`
  - `avgFocusesCompleted`: `182` → `181.6`
  - `avgWorldGdpT`: `48.24` → `48.54`
  - `avgStability`: `73.8` → `74.7`
  - `avgOilPriceUsd`: `40.9` → `34.7`
  - `avgMaxInflationPct`: `9.9` → `9`
  - `collapses`: `1` → `0`
  - `worldTensionPerYear`: `[22.2,40.2,34.3,48,40.7,32,35.1,30,30.9,25.2]` → `[22.2,39.8,33.7,48.6,41.8,29.6,35.2,29.5,32.6,27.2]`
- **Reason:** Every AI nation researches the approved table; finished items change its combat, production, manpower and electricity.

## E12 — plans

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `193.95` → `239.85`
  - `avgSanctionsImposed`: `20.55` → `19.5`
  - `avgFocusesCompleted`: `181.6` → `194.15`
  - `avgWorldGdpT`: `48.54` → `48.01`
  - `avgStability`: `74.7` → `79.1`
  - `avgOilPriceUsd`: `34.7` → `37.9`
  - `avgMaxInflationPct`: `9` → `7.7`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[22.2,39.8,33.7,48.6,41.8,29.6,35.2,29.5,32.6,27.2]` → `[23.1,42.1,48.9,70.6,49.6,31.8,25.5,15.2,15.4,14]`
- **Reason:** Every AI nation plans, budgets and races its rivals; free AI-only boosts and random stability are gone.

## F1 — starting research

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `239.85` → `242.35`
  - `avgSanctionsImposed`: `19.5` → `19.15`
  - `avgFocusesCompleted`: `194.15` → `194.8`
  - `avgWorldGdpT`: `48.01` → `49.03`
  - `avgStability`: `79.1` → `79.7`
  - `avgOilPriceUsd`: `37.9` → `37.4`
  - `avgMaxInflationPct`: `7.7` → `7.7`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[23.1,42.1,48.9,70.6,49.6,31.8,25.5,15.2,15.4,14]` → `[21.9,38.5,48.8,67.7,46,30.5,31.1,21.2,18.3,13.3]`
- **Reason:** GBR, FRA, DEU, JPN, ISR and PSE start with a few items.

## F2 — defense balance

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `242.35` → `241`
  - `avgSanctionsImposed`: `19.15` → `19.3`
  - `avgFocusesCompleted`: `194.8` → `194.9`
  - `avgWorldGdpT`: `49.03` → `49.02`
  - `avgStability`: `79.7` → `80`
  - `avgOilPriceUsd`: `37.4` → `35.9`
  - `avgMaxInflationPct`: `7.7` → `7.6`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[21.9,38.5,48.8,67.7,46,30.5,31.1,21.2,18.3,13.3]` → `[21.9,38.5,48.8,67.8,47.4,34.5,33.3,22.9,19.1,13.8]`
- **Reason:** Equal armies win 40-55% of their attacks on open ground; terrain, trenches and equipment decide the rest.

## F3 — old rivalries

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2.15`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `241` → `240.6`
  - `avgSanctionsImposed`: `19.3` → `20.05`
  - `avgFocusesCompleted`: `194.9` → `194.4`
  - `avgWorldGdpT`: `49.02` → `48.6`
  - `avgStability`: `80` → `79.6`
  - `avgOilPriceUsd`: `35.9` → `35`
  - `avgMaxInflationPct`: `7.6` → `7.7`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[21.9,38.5,48.8,67.8,47.4,34.5,33.3,22.9,19.1,13.8]` → `[23.5,39.3,47.2,66.5,47.1,34.3,32.1,22.3,19.7,13.5]`
- **Reason:** Rivals of the year 2000 move towards war as tension rises; historical events are counted apart.

## F4 — world war

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2.15` → `2.15`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `240.6` → `240.6`
  - `avgSanctionsImposed`: `20.05` → `20.05`
  - `avgFocusesCompleted`: `194.4` → `194.4`
  - `avgWorldGdpT`: `48.6` → `48.6`
  - `avgStability`: `79.6` → `79.6`
  - `avgOilPriceUsd`: `35` → `35`
  - `avgMaxInflationPct`: `7.7` → `7.7`
  - `collapses`: `0` → `0`
  - `worldTensionPerYear`: `[23.5,39.3,47.2,66.5,47.1,34.3,32.1,22.3,19.7,13.5]` → `[23.5,39.3,47.2,66.5,47.1,34.3,32.1,22.3,19.7,13.5]`
- **Reason:** A world war needs 90 days above 85 of non-historical tension; quiet campaigns never see one, so the batch does not move.

## G1 — fixes from the full review

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2.15` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `240.6` → `41`
  - `avgSanctionsImposed`: `20.05` → `19.95`
  - `avgFocusesCompleted`: `194.4` → `194.6`
  - `avgWorldGdpT`: `48.6` → `50.54`
  - `avgStability`: `79.6` → `80.8`
  - `avgOilPriceUsd`: `35` → `36.7`
  - `avgMaxInflationPct`: `7.7` → `8.3`
  - `worldTensionPerYear`: `[23.5,39.3,47.2,66.5,47.1,34.3,32.1,22.3,19.7,13.5]` → `[23.9,40.1,45.4,72.2,55.4,36.1,34.2,21,17.7,13.5]`
- **Reason:** Money is counted once, alliances need a common danger (240 became about 41), buildings take months, sanctions follow the size of the economy, a lone raider closes no ocean.

## E14 - Palestine as a main nation

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2.05`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `41` → `40.3`
  - `avgSanctionsImposed`: `19.95` → `19.2`
  - `avgFocusesCompleted`: `194.6` → `215.65`
  - `avgWorldGdpT`: `50.54` → `50.26`
  - `avgStability`: `80.8` → `79.1`
  - `avgOilPriceUsd`: `36.7` → `35.1`
  - `avgMaxInflationPct`: `8.3` → `7.6`
  - `worldTensionPerYear`: `[23.9,40.1,45.4,72.2,55.4,36.1,34.2,21,17.7,13.5]` → `[25.2,30.7,47.6,76.7,54.3,37.4,27.9,17.2,16.5,13.4]`
- **Reason:** Palestine has four zones and its own dated history, the occupation replaces the ordinary war between Israel and Palestine, its AI follows history through its tree, and an AI in recovery repays its debt with its surplus.

## E14b - the Israeli army of 2000

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2.05` → `2.15`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `40.3` → `40.35`
  - `avgSanctionsImposed`: `19.2` → `19.6`
  - `avgFocusesCompleted`: `215.65` → `215.2`
  - `avgWorldGdpT`: `50.26` → `50.51`
  - `avgStability`: `79.1` → `80`
  - `avgOilPriceUsd`: `35.1` → `38.6`
  - `avgMaxInflationPct`: `7.6` → `8`
  - `worldTensionPerYear`: `[25.2,30.7,47.6,76.7,54.3,37.4,27.9,17.2,16.5,13.4]` → `[25.2,32.5,47.5,74.8,55.9,41.1,32.3,17.3,16.1,13.8]`
- **Reason:** Israel starts with 10 divisions (6 armoured, 4 infantry) instead of 6, and an AI outnumbered by several neighbours together holds its line instead of attacking on all of them.

## Desert penalty 20/30

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2.15` → `2.15`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `40.35` → `40.35`
  - `avgSanctionsImposed`: `19.6` → `19.65`
  - `avgFocusesCompleted`: `215.2` → `215.15`
  - `avgWorldGdpT`: `50.51` → `50.36`
  - `avgStability`: `80` → `79.9`
  - `avgOilPriceUsd`: `38.6` → `39.3`
  - `avgMaxInflationPct`: `8` → `8`
  - `worldTensionPerYear`: `[25.2,32.5,47.5,74.8,55.9,41.1,32.3,17.3,16.1,13.8]` → `[25.2,32.5,47.5,74.8,55.9,41.1,34,18.3,16.2,13.7]`
  - `collapses`: `0` → `0`
- **Reason:** Decided by the user after `docs/balance/COMBAT.md`: deserts take 20% off an infantry attack and 30% off a heavy one, instead of 50% and 60%.

## F7 - calm peace, bloc members of 2000, alliances with a reason

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2.15` → `2`
  - `avgWarsActive`: `0` → `0`
  - `avgAlliancesFormed`: `40.35` → `26.55`
  - `avgSanctionsImposed`: `19.65` → `19.3`
  - `avgFocusesCompleted`: `215.15` → `215.3`
  - `avgWorldGdpT`: `50.36` → `52.65`
  - `avgStability`: `79.9` → `80.3`
  - `avgOilPriceUsd`: `39.3` → `38.1`
  - `avgMaxInflationPct`: `8` → `7.7`
  - `worldTensionPerYear`: `[25.2,32.5,47.5,74.8,55.9,41.1,34,18.3,16.2,13.7]` → `[10,14.3,10.6,22.9,10.3,9.9,9.9,9.7,10.1,9.3]`
  - `collapses`: `0` → `0`
- **Reason:** Requested by the user. World tension always falls in peace and everyday friction adds at most 1.5 points a month (border incidents added 10 each time before); an AI alliance needs a danger that threatens both today; NATO has its 19 members and the GCC five; AI nations no longer dissolve divisions for the upkeep of ships and aircraft; effects on relations with Europe work (they matched no country before).
- **Wars:** 2.15 → 2 in ten years. What is left are the two dated wars on Iraq; before, 3 more wars came in 20 runs (2 the AI chose itself), and none now, because the world is calm. NATO with 5 or with 19 members gives the same number (2). Below the hoped 3: logged, no war rule was loosened.

## N1 - generations, classes of 2000, army fuel

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgAlliancesFormed`: `26.55` → `18.45`
  - `avgSanctionsImposed`: `19.3` → `19.4`
  - `avgFocusesCompleted`: `215.3` → `215.45`
  - `avgWorldGdpT`: `52.65` → `52.15`
  - `avgStability`: `80.3` → `79.7`
  - `avgOilPriceUsd`: `38.1` → `37.4`
  - `avgMaxInflationPct`: `7.7` → `7.9`
  - `collapses`: `0` → `0`
- **Reason:** Requested by the user on 2026-12-26 (N1.1 to N1.3). Fewer alliances: a nation that is no neighbour counts as a danger only when it is clearly stronger.

## N2 - construction, electricity, four plants, corruption floor

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `2`
  - `avgAlliancesFormed`: `18.45` → `18.1`
  - `avgSanctionsImposed`: `19.4` → `19.8`
  - `avgWorldGdpT`: `52.15` → `53.64`
  - `avgStability`: `79.7` → `80.3`
  - `avgOilPriceUsd`: `37.4` → `32.6`
  - `avgMaxInflationPct`: `7.9` → `8.3`
  - `collapses`: `0` → `0`
  - Civilian and military factories of tier 1 in 2010: `45.8` → `92.4`
- **Reason:** Requested by the user on 2026-12-26 (N2.1 to N2.4). Nations work on several projects at once, so they build about twice as much.

## N3.1 to N3.4 - attrition, army sense, after the war, dated crises

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `2` → `4.65`
  - `avgAlliancesFormed`: `18.1` → `17.95`
  - `avgSanctionsImposed`: `19.8` → `20.5`
  - `avgWorldGdpT`: `53.64` → `53.41`
  - `avgStability`: `80.3` → `80`
  - `avgOilPriceUsd`: `32.6` → `31.1`
  - `avgMaxInflationPct`: `8.3` → `8.5`
  - `worldTensionPerYear`: `[10,14.3,10.3,23.8,10.3,10.1,10.4,9.7,10.1,9.9]` → `[11.7,14.8,10.2,16.8,10.1,9.6,11.4,9.5,12.8,9.7]`
  - `collapses`: `0` → `0`
- **Reason:** Requested by the user on 2026-12-26 (message 3). Four dated crises can end in a war of limited aim. The rules of `warRisk.ts` did not change.

## N3.5 and N3.6 - finer map, infrastructure, Bahrain, wider trees for Iraq and Iran

- **Snapshot file:** `scripts/baseline-10y.json`
- **Config:** 20 runs × 10y (3,650 days), invalidRuns: 0
- **Before vs After:**
  - `avgWarsStarted`: `4.65` → `4.65`
  - `avgAlliancesFormed`: `17.95` → `18.25`
  - `avgSanctionsImposed`: `20.5` → `19.05`
  - `avgWorldGdpT`: `53.41` → `53.47`
  - `avgStability`: `80` → `79.8`
  - `avgOilPriceUsd`: `31.1` → `36.4`
  - `avgMaxInflationPct`: `8.5` → `7.9`
  - `collapses`: `0` → `0`
- **Reason:** Requested by the user on 2026-12-26 (message 3, parts 5 and 6).
