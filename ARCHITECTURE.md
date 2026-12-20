# Architecture — Sovereign Horizon 2000 (ميزان القوى 2000)

This document defines the strict folder boundaries and architectural contracts for **Milestone M1** (Playable Year-2000 Grand Strategy vertical slice) and future milestones (M2–M4).

## Folder Boundaries

| Directory | Responsibility | Hard Boundary / Rules |
| --- | --- | --- |
| `src/data/` | 100% data-driven Year-2000 baselines, resources, force packages, adjacency, scenario, and historical country profiles (`src/data/profiles/`). | Hierarchical IDs from Day 1 (`countryId` → `regionId` → `provinceId`). Pure TypeScript/JSON data — zero runtime side effects. |
| `src/sim-core/` | Pure headless simulation engine (`world.ts`, `engine.ts`, `calendar.ts`, `rng.ts`, `actions.ts`, `commands.ts`, `causality.ts`, `diff.ts`, `hash.ts`, `serialize.ts`, `headless.ts`, `systems/*`, `ai/*`). | **ZERO** imports from `react`, `maplibre-gl`, `zustand`, `window`, or DOM APIs. **ZERO** `Math.random()` calls (uses seeded `Mulberry32`). Bulk numeric arrays stored in Structure-of-Arrays (`Float64Array`/`Float32Array`). |
| `src/worker/` | Dedicated Web Worker bridge (`protocol.ts`, `sim.worker.ts`, `simClient.ts`). | Owns the live `sim-core` instance off the main thread. Handles `INIT`, `START_CAMPAIGN`, `SET_SPEED`, `PAUSE`, `RESUME`, `STEP_DAY`, `COMMAND`, `EXPORT_SAVE`, `LOAD_SAVE`. Sends compact sparse diffs (`WorldDelta`) throttled to **max 6 Hz**. |
| `src/map/` | 100% Offline MapLibre GL JS natural terrain renderer (`worldGeoJson.ts`, `terrainBaker.ts`, `MapLabelsCanvas.tsx`, `WorldMap.tsx`). | Local `maplibre-gl-worker.mjs`, antimeridian polygon unwrapping, baked offline Mercator relief + biome hillshade texture, zoom-interpolated political tint, 3 lenses, and canvas-rendered RTL Arabic labels. Zero external tile/glyph/sprite URLs. |
| `src/ui/` | Arabic-first RTL War Room HUD (`store.ts`, `saveLoad.ts`, `CountrySelectOverlay.tsx`, `TopBar.tsx`, `LensBar.tsx`, `InspectorDrawer.tsx`, `EconomyPolicyTab.tsx`, `MilitaryTab.tsx`, `DiplomacyTab.tsx`, `FocusTreeModal.tsx`, `WarsDrawer.tsx`, `CausalityPanel.tsx`, `VictoryModal.tsx`). | Thin presentation layer subscribing to Zustand (`src/ui/store.ts`). All UI text in natural Arabic (`src/i18n/ar.ts`). |

## Multi-Rate Tick Schedule (M1 — 2000–2040)

- **Daily tick:** Deterministic calendar (`2000-01-01` → `2040-12-31`), player command execution, active focus decision progress, and active war combat (6 Force Packages + commander bonus + missile/drone/interceptor ammo economy + adjacency/projection).
- **Weekly tick:** Global 5-resource market prices, policy-driven economy (Tax, Defense Spending, Infrastructure Investment, Debt Repayment tradeoffs), sanctions impact, and defense industry production.
- **Monthly tick:** Political stability & war weariness drift, active **3-Tier AI** (Tier-1 Utility AI, Tier-2 rule-based regional powers, Tier-3 statistical actors), structured `CausalEvent` emission, and Victory condition tracking.
