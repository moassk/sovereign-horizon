# AGENTS.md — Sovereign Horizon 2000 (ميزان القوى 2000)

> **Precedence:** `docs/ROADMAP_RULES.md` wins on any conflict with this file.

## 1. Project Identity
- **Genre:** Single-player PC Grand Strategy & Modern Geopolitics (2000–2040), Real-Time with Pause (1x–5x).
- **UI Language:** Arabic-first (`dir="rtl"`), clean modern "War Room" dark aesthetic. All user-facing UI strings must be in natural Arabic (prepared for optional i18n later).
- **Target Platform:** Local Windows PC (Browser via Vite during dev, Tauri `.exe` packaging in M4). Must work **100% offline** (no external map tile servers, no external APIs).

## 2. Hard Architectural Boundaries (NEVER VIOLATE)
1. **Pure Headless Simulation (`src/sim-core/`):**
   - ZERO imports from `react`, `maplibre-gl`, `zustand`, `window`, or DOM APIs.
   - Must use a **deterministic seeded PRNG** (e.g., Mulberry32). Never call `Math.random()` inside `sim-core`.
   - Must support headless execution in Node/Vitest for batch balance testing (100+ AI-vs-AI runs).
   - Store bulk numeric entity arrays cleanly (avoid deep nested mutable object thrashing per tick).
2. **Multi-Rate Simulation Ticks:**
   - **Daily tick:** Active wars, missile/ammo exchanges, frontline progress.
   - **Weekly tick:** Economy, GDP, inflation, budget/debt, global resource market prices.
   - **Monthly tick:** Politics, domestic factions, diplomacy, 3-Tier AI decisions, crisis director.
3. **Web Worker & Throttled Diffs (`src/worker/`):**
   - `sim-core` runs inside a dedicated Web Worker.
   - NEVER `structuredClone` the entire world state every tick. Send compact state **deltas/diffs** throttled to 4–10 Hz for UI/map updates.
4. **Offline Map Stack (`src/map/`):**
   - Use **MapLibre GL JS** exclusively with local `GeoJSON/TopoJSON` data (`world-atlas` in M0/M1; hierarchical sub-regions later).
   - NEVER use PixiJS alongside MapLibre. In M4, use `@deck.gl/mapbox` overlay for animated ships, radars, and missile arcs.
5. **100% Data-Driven & Hierarchical IDs (`src/data/`):**
   - All countries, regions, force packages, tech, and events live in typed JSON/data modules.
   - Use hierarchical IDs from Day 1: `countryId` -> `regionId` -> `provinceId`, so expanding from ~160 countries to 950 provinces is a data-only change.

## 3. Core Design Pillars (Baked Into Data Model)
- **3-Tier AI:** Tier 1 (15 major powers: Utility AI), Tier 2 (40 regional powers: rule-based), Tier 3 (remaining countries: monthly statistical actors).
- **Progressive Depth:** Build systems at L0/L1 first; upgrade one system to L2 per milestone. Do NOT over-engineer future milestones early.
- **Causality Log (`CausalEvent`):** Every major economic/political/military shift must emit a structured causal link (`causeId -> effectId`) to power the "Why did this happen?" Causality Lens.
- **Attribution Fog:** Covert/cyber actions carry an `attributionConfidence` and `apparentActorId` (supporting False Flag operations in M2).
- **Modern War = Ammo Economy:** Use 6 fixed Force Packages + missile/drone/interceptor stockpiles instead of granular division designers.

## 4. Coding & Workflow Rules
- Run `npm test` (Vitest) after any `src/sim-core/` change; all tests must pass before finishing a task.
- Keep components modular; no monolithic 1000-line files.
- Never use unverified external or stock raster images; local stylized cartoon leader portraits in `public/assets/portraits/` (automatically checking `.png`, `.webp`, `.jpg` with a clean culturally-styled SVG fallback) are explicitly allowed.
- Multi-layer stylized SVG military equipment (`src/assets/units/TankSvg.tsx`), crisp map unit icons, `lucide-react` icons, and clean data visualizations are encouraged.
- Keep UI panels uncluttered using the visual tokens from `docs/ROADMAP_RULES.md`: ocean `#2C4A63`, surface `#161B22`, panel `#1E2530`, border `#2E3744`, gold accent `#D4A13E`, air-superiority green `#16A34A`, contested red `#DC2626`, supply/tension amber `#D97706`; bundled local fonts: `IBM Plex Sans Arabic` (UI), `Amiri` (newspaper and modal titles), and `IBM Plex Mono` with tabular numbers; hover transitions `<= 200 ms`; never show state by color alone; top bar stays single-line.
