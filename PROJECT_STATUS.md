# PROJECT_STATUS.md — Sovereign Horizon 2000 (ميزان القوى 2000)

- **Last Verified:** 2026-12-20
- **Encoding:** Clean UTF-8 Markdown (LF/CRLF safe, no RTL PDF corruption)
- **Repository:** `C:\Users\moass\.gemini\antigravity\scratch\sovereign-horizon-2026`
- **Platform Target:** Offline-only Windows PC Grand Strategy (2000–2040), Arabic-first RTL War Room UI, Vite web build + Tauri v2 desktop wrapper

---

## 1. Current Verified State

| Gate / Check | Command | Verified Result |
| --- | --- | --- |
| **TypeScript Typecheck** | `npm run typecheck` | **PASS** — 0 errors (`tsc --noEmit`) |
| **Unit & Integration Tests** | `npm test` | **PASS** — **9/9 test files, 41/41 tests green** (16.38s) |
| **Production Build & Footprint** | `npm run build` | **PASS** — built in 3.45s; `dist/` = **3,984,357 bytes (3.80 MB)** (< 4 MB target, local `maplibre-gl-worker`, local fonts, 9 `.webp` portraits, zero external requests) |
| **10-Year Balance Batch** | `npm run sim:batch -- --10y` | **PASS** — 20 runs × 3,650 days (34.3s), **0 `invalidRuns`**, **0 `NaN`** |
| **2-Year Balance Batch** | `npm run sim:batch -- --2y --runs=10` | **PASS** — 10 runs × 730 days (6.0s), **0 `invalidRuns`**, **0 `NaN`** |
| **Top-Level UI Density** | `TopBar.tsx` / `CausalityPanel.tsx` | **PASS** — 0 new top-level drawers added; causality graph wired into existing `CausalityPanel.tsx` |
| **Git Hygiene** | `git check-ignore -v` | **PASS** — `node_modules`, `dist`, `target/`, and `src-tauri/target/` excluded in `.gitignore` |
| **Tauri Windows Desktop Build** | Local toolchain audit | **BLOCKED (Toolchain Missing)** — `src-tauri/` config & icons verified; `rustc`, `cargo`, MSVC `cl.exe`/`link.exe`, and local `@tauri-apps/cli` are not installed on this machine (no `.exe` fabricated) |

### Key Verified Tests Added in This Engineering Pass
File: `src/sim-core/__tests__/engineeringPass.test.ts`
1. **Determinism with Player Commands:** Same seed (`20260401`) + identical multi-checkpoint player command schedule (policy levers, 3-pillar budget, focus, force recruitment, ammo stockpiling, foreign investment, industry upgrade, sanctions, cyber op, OPEC+ bloc motion, alliance, strategic munitions, newspaper decisions) produces **byte-identical `hashWorld`**, identical `victory`, identical `causalLinks`, and identical numeric TypedArrays (`gdpBillions`, `inflation`, `stability`); altering one command diverges the hash.
2. **Mid-Run Save/Load Over 5 Years:** Run 1 year (`365` days) with player commands → JSON serialize (`exportWorldState`) → reload (`importWorldState`) → continue both worlds for **5 full years (`1,825` days, to Day `2,190`)** with identical post-reload commands → **identical `hashWorld`**, **identical `victory` outcome**, **identical `lastCause`**, and **identical post-reload `causalLinks`**.
3. **Causality Graph & Legacy Save Compatibility:** Verifies `economic_cycle_shift -> newspaper_decision` directed `causeId -> effectId` edges, `causalEffects` forward traversal, `causalTrace` bidirectional traversal, and deterministic reconstruction of `causalLinks` when loading older saves without `causalLinks`.

---

## 2. Causality Lens (`causeId -> effectId`) Audit & Wiring

### Audit Finding
Previously, `src/sim-core/` had a **partial** backward-only implementation (`CausalEvent.causeId` / `causes[]` and `causalChain` in `src/sim-core/causality.ts`), with three gaps:
1. No explicit directed `causeId -> effectId` edge ledger (`CausalLink[]`) or forward/bidirectional trace helpers (`causalEffects`, `causalTrace`).
2. `pulse.ts` emitted `economic_cycle_shift` without storing its event ID, and `resolveNewspaperChoice` emitted `newspaper_decision` with an empty `causes: []` array; `victory.ts` also emitted `victory_achieved` and `campaign_defeat` with `causes: []`.
3. `CausalityPanel.tsx` only displayed backward causes (`causalChain`), not forward consequences (`causeId -> effectId`) or explicit edge IDs.

### Exact Wired File Paths
- `src/sim-core/types.ts` — Added `CausalLink` (`{ causeId, effectId, day, countryIndex, kind }`), `NewspaperEvent.triggerEventId`, `WorldState.lastEconomicCycleEventId`, and `WorldState.causalLinks`.
- `src/sim-core/world.ts` — Initialized `lastEconomicCycleEventId: -1` and `causalLinks: []`.
- `src/sim-core/causality.ts` — Populated and bounded `w.causalLinks` deterministically inside `emitEvent`; added `rebuildCausalLinks`, `causalEffects` (`causeId -> effectId` forward walk), and `causalTrace` (bidirectional graph + edges).
- `src/sim-core/pulse.ts` — Stored `w.lastEconomicCycleEventId`, propagated `triggerEventId` across newspaper triggers, and wired `newspaper_decision` causes + downstream cause slots.
- `src/sim-core/economy.ts` — Linked `inflation_spike`, `debt_stress`, `gdp_contraction`, and `gdp_expansion` to `w.lastEconomicCycleEventId` when the global cycle contributes.
- `src/sim-core/victory.ts` — Linked `campaign_defeat` and `victory_achieved` to upstream `CAUSE_SLOT` events.
- `src/sim-core/actions.ts`, `src/sim-core/blocs.ts`, `src/sim-core/deterrence.ts`, `src/sim-core/industry.ts`, `src/sim-core/shadowWar.ts`, `src/sim-core/succession.ts`, `src/sim-core/unsc.ts` — Passed triggering `eventId` into newspaper triggers (and linked `crisis_deescalated` in `deterrence.ts`).
- `src/sim-core/serialize.ts` & `src/sim-core/hash.ts` — Serialized/restored `lastEconomicCycleEventId` and `causalLinks` (backward-compatible with existing v7 saves via `rebuildCausalLinks`), and included `w.lastCause`, `w.lastGlobalEnergyEventId`, and `w.lastEconomicCycleEventId` in `hashWorld`.
- `src/sim-core/diff.ts`, `src/ui/store.ts`, `src/ui/CausalityPanel.tsx` — Streamed incremental `causalLinks` in worker snapshots/deltas and surfaced `#causeId → #effectId` badges, upstream causes, and clickable downstream effects inside the existing `CausalityPanel.tsx`.

---

## 3. 10-Year Balance Batch Metrics (`npm run sim:batch -- --10y`)

Verified run (`20` seeds `20000000..20000019`, `3,650` days / 10 years, `0 invalidRuns`, `0 NaN`, `34,268 ms`):

- **Macro Averages:** World GDP `$48.67T`, Avg Stability `73.9`, Avg Oil Price `$32.6/bbl`, Avg Max Inflation `16.1%`, Avg Wars Started `17.1`, Alliances `59.6`, Sanctions `21.35`, Focuses Completed `197.0`.
- **Internal Collapses (`stability < 10` for 180 consecutive days):**
  - `totalCollapseEvents`: **69** across 20 runs (`collapseRunRatePct`: 100%)
  - `collapseCountPerNation`: `AGO`: 20, `BLR`: 18, `ECU`: 18, `IRQ`: 13 (no other nation collapsed).
- **Tier-1 Win-Path Rates:**
  - `firstWinnerRatePct`: `bloc`: **95.0%**, `economic`: **5.0%**, `military`: **0.0%**, `none`: **0.0%** (`avgFirstWinDay`: **1,502** ≈ Year 4.1)
  - `anyAchievedRatePct`: `economic`: **100.0%**, `bloc`: **95.0%**, `military`: **0.0%**
  - `avgPeakProgressPct`: `economic`: `100.0%`, `bloc`: `99.9%`, `military`: `84.0%`
  - `winnersByNation`: `SAU`: 7, `FRA`: 4, `GBR`: 3, `ARE`: 2, `DEU`: 2, `CHN`: 1, `USA`: 1.
- **Inflation Onset Timing (crossing `>= 12%` from `< 12%` at Day 0):**
  - Started `>= 12%` at Day 0: **32** nations
  - Runs with new onset: **20/20 (100%)**, avg **28.7** nations crossing per run
  - First new onset day: earliest **Day 7**, median **Day 21**, average **Day 30**
  - Most frequent onset nations: `PRK` (100%, avg day 65), `MDG` (95%, avg day 43), `NIC` (85%, avg day 672), `HND` (85%, avg day 1148), `MNG` (80%, avg day 598), `CRI` (80%, avg day 1200), `YEM` (80%, avg day 1264), `KEN` (75%, avg day 1363).

*2-year mode remains available via `npm run sim:batch` / `npm run sim:batch:2y` (default 100 runs × 730 days; `--runs=N` supported).*

---

## 4. Tauri v2 Desktop Packaging Status (Windows)

### Config & Prerequisites Audit
- **Verified Ready:**
  - `src-tauri/tauri.conf.json` (Tauri v2 schema, `com.sovereignhorizon.game2000`, `beforeBuildCommand: npm run build`, `frontendDist: ../dist`, window `1440×900`, min `1280×720`, targets `nsis` + `msi`).
  - `src-tauri/Cargo.toml`, `src-tauri/build.rs`, `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`, `src-tauri/capabilities/default.json`.
  - Icons present: `src-tauri/icons/32x32.png` (1,208 B), `128x128.png` (5,387 B), `icon.ico` (1,230 B).
  - **Node.js / npm:** `v26.15.1` / `11.21.3` (installed).
  - **WebView2 Runtime:** `Microsoft Edge WebView2 Runtime v159.0.4402.72` (installed).
- **Exact Blocking Toolchain Messages (Not Installed Locally):**
  - `rustc`: `The term 'rustc' is not recognized as the name of a cmdlet, function, script file, or operable program.` (`%USERPROFILE%\.cargo\bin` absent)
  - `cargo`: `The term 'cargo' is not recognized as the name of a cmdlet, function, script file, or operable program.`
  - `cl` / `link` (MSVC): `The term 'cl' is not recognized...` (`vswhere.exe not found`)
  - `@tauri-apps/cli`: Not installed in local `node_modules` (`tauri-cli-local: False`).
- **Expected Output Paths (Once Rust + MSVC + `@tauri-apps/cli` Are Installed and `npm run tauri:build` Runs):**
  - `src-tauri/target/release/sovereign-horizon-2000.exe`
  - `src-tauri/target/release/bundle/nsis/Sovereign Horizon 2000_0.1.0_x64-setup.exe`
  - `src-tauri/target/release/bundle/msi/Sovereign Horizon 2000_0.1.0_x64_en-US.msi`

### Save-File Storage Paths & Hardware Notes
- **Quick Save Slots (1–3) & Settings (`localStorage`):**
  `%LOCALAPPDATA%\com.sovereignhorizon.game2000\EBWebView\Default\Local Storage\leveldb\` (keys `sh2000_save_slot_1..3`, `sh2000_settings_v1`).
- **Portable JSON Export (`downloadSaveJson`):**
  `%USERPROFILE%\Downloads\sovereign-horizon-2000-<COUNTRY_ID>-day<DAY>.json` (or user-selected path).
- **Expected RX 6600 XT (8 GB VRAM, Medium, 1080p–1440p) Envelope *(architecture estimate — not measured from a local `.exe`)*:**
  - **FPS:** 60 FPS locked (120+ FPS capable during pan/zoom; brief 1–2 frame dips only possible at 5x speed across month-boundary AI ticks; `reducedEffects` option available in `SettingsModal.tsx`).
  - **Memory:** ~250–450 MB total system RAM (~15–25 MB Tauri Rust shell + ~150–250 MB WebView2 + ~60–120 MB MapLibre/Worker/terrain) and ~120–220 MB VRAM.

---

## 5. Section 6 — Engineering Rules & Architectural Guardrails

All future changes MUST comply with these hard engineering rules (consolidated from `AGENTS.md`, `ARCHITECTURE.md`, and `DECISIONS.md`):

1. **Pure Headless Simulation (`src/sim-core/`):**
   - ZERO imports from `react`, `react-dom`, `maplibre-gl`, `zustand`, `@deck.gl`, `pixi.js`, `window`, `document`, or DOM storage APIs.
   - ZERO `Math.random()` calls; every stochastic branch must consume the deterministic `Mulberry32` PRNG (`w.rng`).
   - Store bulk per-country / matrix state in flat Structure-of-Arrays (`Float64Array`, `Float32Array`, `Int32Array`, `Uint16Array`, `Uint8Array`).
2. **Multi-Rate Tick Separation:**
   - **Daily:** commands, focus/industry progress, shadow ops, war combat, loss tracker, pulse hooks.
   - **Weekly:** 5-resource market, oil price sync, macro economy, military production, munitions economy.
   - **Monthly:** politics, UNSC, trade/influence, blocs, deterrence, succession, economic cycles, Nemesis AI, 3-Tier AI, victory status.
3. **Web Worker & Throttled Sparse Diffs (`src/worker/` & `src/sim-core/diff.ts`):**
   - Run `sim-core` exclusively inside the dedicated Web Worker (`src/worker/sim.worker.ts`).
   - NEVER `structuredClone` the entire `WorldState` or `n×n` matrices per tick; emit sparse `WorldDelta` payloads throttled to **≤ 6 Hz** (`MIN_FLUSH_INTERVAL_MS = 167`).
4. **100% Offline Map & Assets Stack (`src/map/`, `public/`):**
   - Use MapLibre GL JS with the local worker (`maplibre-gl-worker.mjs`), Antimeridian polygon unwrapping, baked offline terrain, local fonts, and `.webp` portraits (`256×256`) with SVG fallback. Zero external tiles, fonts, APIs, or PixiJS.
   - Keep `dist/` lean (< 4 MB; currently `3.80 MB`).
5. **100% Data-Driven & Hierarchical IDs (`src/data/`):**
   - All countries, regions, provinces, profiles, and content packs live in typed data modules using `countryId -> regionId -> provinceId`.
6. **Structured Causality Ledger (`causeId -> effectId`):**
   - Major economic, political, diplomatic, pulse, and military shifts must emit structured `CausalEvent` records and deterministic `CausalLink` (`causeId -> effectId`) edges preserved across save/load and exposed in `CausalityPanel.tsx`.
7. **UI Restraint & Arabic-First RTL Quality:**
   - Do NOT add cluttered top-level UI drawers or expand `TopBar.tsx` beyond a single 56px row at `1280×720` / `1920×1080`. Integrate sub-systems into existing tabs/modals.
8. **Mandatory Verification Gates & Honest Reporting:**
   - Every `src/sim-core/` change must keep `npm run typecheck` (0 errors), `npm test` (100% pass including determinism and 5-year mid-run save/load tests), `npm run build`, and `npm run sim:batch` (`0 invalidRuns`, `0 NaN`) green.
   - Never fabricate desktop builds, benchmarks, or test passes; report exact blocking errors or exact output paths.

---

## 6. Prioritized Next Steps

1. **Install Windows Desktop Build Toolchain & Produce Signed/Unsigned `.exe`:**
   - Install Rust via `https://rustup.rs/`, Visual Studio Build Tools (*Desktop development with C++* + Windows SDK), and add `@tauri-apps/cli` (`npm install -D @tauri-apps/cli`), then run `npm run tauri:build` and capture real RX 6600 XT FPS/RAM measurements on the built binary.
2. **10-Year Balance Tuning (Data-Driven Findings from `sim:batch -- --10y`):**
   - **Military AI Win-Path (`0%`):** Allow Tier-1 AI nations at Defense Industry `L3` to deterministically finalize a national tank design (`customTankDesigned[c] = 1`) so all 3 victory paths are genuinely contested in 10-year AI races.
   - **Bloc First-Winner Dominance (`95%` at avg Day 1,502):** Slightly tighten Tier-1 bloc victory pacing (e.g., higher `targetKeyNations` or minimum campaign year/influence floor) so `economic` and `military` paths share the 10-year win distribution more evenly.
   - **Fragile Nation Collapses (`AGO`, `BLR`, `ECU`, `IRQ`) & Early Inflation Onset (`MDG`, `PRK`):** Audit Year-2000 baseline stability/inflation anchors and Tier-3 stabilization AI so non-sanctioned fragile states do not deterministically collapse in 90–100% of runs.
3. **Optional Desktop Save Integration (Post-Toolchain):**
   - Add a Tauri filesystem plugin (`tauri-plugin-fs` / `tauri-plugin-dialog`) only if native `.json` save directory management in `%APPDATA%` is desired beyond WebView2 `localStorage` + browser JSON export/import.
