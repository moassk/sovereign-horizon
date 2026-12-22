---
name: independent-code-review
description: Performs a strictly read-only code review against docs/ROADMAP_RULES.md. Invoke only when the user explicitly requests a code review.
---

# Independent Code Review (Read-Only, Explicit Request Only)

## Activation Rule

- Run this skill **only on explicit user request** (e.g., "review this diff", "audit these changes", "code review").
- **Strictly read-only:** Do not edit, create, delete, format, or commit any files, and do not modify tests or baselines.

## Review Checklist (against `docs/ROADMAP_RULES.md`)

1. **Scope & task discipline:** Did the change stay within the requested task and the 1-3 listed files (except `serialize.ts`, `hash.ts`, and `SAVE_VERSION` for a new world-state field)? Any unrequested features or unrelated refactors?
2. **Untouchable areas:** Check `TopBar.tsx` (`h-14` / 56px, single-line), MapLibre projection sync / date-line fix, `.webp` assets, `src-tauri/`, and `.github/`.
3. **Simulation purity:** In `src/sim-core/`, flag any `Math.random`, `Date.now`, DOM usage, or UI imports.
4. **Offline-first & i18n:** Flag any CDN, remote font, network call, or hard-coded user-facing string outside `i18n/ar.ts`.
5. **Saves & determinism:** If world state changed, verify `serialize.ts`, `hash.ts`, and a `SAVE_VERSION` bump (+1), with no legacy save converters.
6. **Baseline discipline:** Flag any unauthorized edit to `scripts/baseline-10y.json` (must have `"Baseline update: allowed"` and a `docs/BASELINE_LOG.md` entry).
7. **Worker & UI contract:** Verify player actions send typed commands and UI reacts only to `{ id, ok: true | false }` without optimistic success toasts.
8. **Tests:** Confirm rule changes have corresponding tests in `src/sim-core/__tests__/`.

## Output Format

Report findings concisely ordered by severity (`Blocker`, `Warning`, `Note`) with exact file paths, line references, and concrete rule violations. If no issues are found, state that clearly and note any unverified checks.
