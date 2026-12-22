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
