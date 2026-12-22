---
name: single-task-executor
description: Enforces disciplined one-task-per-session execution for Sovereign Horizon 2000 following docs/ROADMAP_RULES.md. Use at the start of every implementation task.
---

# Single-Task Executor

Follow `docs/ROADMAP_RULES.md` strictly for every task.

## Execution Rules

1. **One task per session.** Execute only the task stated in the prompt. Make only the design choice the prompt specifies; do not invent features or expand scope.
2. **Strict file scope (1-3 files).** Edit only the files listed in the task.
   - Exception: adding a new world-state field also requires updating `src/sim-core/serialize.ts`, `src/sim-core/hash.ts`, and bumping `SAVE_VERSION` by 1.
   - If any other file is needed, **STOP and ask why before editing**.
3. **Read fully before editing.** Read every target file completely before making changes. Keep edits minimal; do not reformat or rename unrelated code.
4. **Preserve untouchable areas:**
   - `TopBar.tsx` height stays `h-14` (56px), single line.
   - MapLibre projection sync and the date-line fix.
   - `.webp` assets, `src-tauri/`, and `.github/`.
   - Fully offline build (no CDN, no network fonts, no remote calls).
   - `src/sim-core/` purity: no `Math.random`, no `Date.now`, no DOM, no UI imports; use the seeded RNG only.
5. **Saves & migrations:**
   - No save converters. Old saves must either load cleanly or show a clear Arabic "legacy save" message without crashing.
6. **Worker command discipline:**
   - Every player action sends a typed command to the worker. The UI reacts only to `{ id, ok: true }` or `{ id, ok: false, reason }`. No optimistic success toasts.
   - Respect worker-held pause lock for news and the peace conference.
7. **Tests & i18n:**
   - Add or update tests in `src/sim-core/__tests__/` for every simulation rule changed.
   - Put all new user-facing text in `i18n/ar.ts` with keys; no hard-coded strings in components.
8. **Baseline protection:**
   - Never modify `scripts/baseline-10y.json` unless the task explicitly states `"Baseline update: allowed"`.
9. **Close with the gate and push.** Run the `verification-gate` skill before reporting completion. Every completed session that passes the gate ends with a clean `git commit` followed immediately by `git push origin main` (verify push success). If any gate step fails, STOP and report without pushing.
