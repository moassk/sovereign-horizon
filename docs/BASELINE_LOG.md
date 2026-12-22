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
