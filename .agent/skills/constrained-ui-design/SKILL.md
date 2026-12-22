---
name: constrained-ui-design
description: Enforces Sovereign Horizon 2000 UI constraints including 56px single-line TopBar, Arabic RTL layout, offline-first assets, visual tokens, keyboard manager, and worker-confirmed state updates. Use for any UI or styling change.
---

# Constrained UI Design

All UI work in `sovereign-horizon-2000` must preserve the following hard constraints from `docs/ROADMAP_RULES.md`.

## Hard Layout & Runtime Constraints

- **TopBar:** `TopBar.tsx` height **must stay `h-14` (56px)** and **single-line**. Never wrap items onto a second row or grow the bar height.
- **Arabic RTL:** Primary language and layout are Arabic (`RTL`). Use logical CSS properties and RTL-safe spacing/alignment.
- **i18n:** Put all new user-facing strings in `i18n/ar.ts` with keys. Never hard-code user-facing strings in components.
- **Offline-first (Tauri):** Zero CDNs, zero network fonts, zero remote API calls or external asset URLs. Use only locally bundled assets and fonts.
- **State feedback:** Never show optimistic success toasts. React only to worker replies (`{ id, ok: true }` or `{ id, ok: false, reason }`).
- **Accessibility / clarity:** Never communicate state by color alone (pair with icon, label, or shape). Keep hover transitions `<= 200 ms`.
- **Do not touch:** MapLibre projection sync, the date-line fix, `.webp` assets, `src-tauri/`, or `.github/`.

## Visual Tokens

- Ocean: `#2C4A63`
- Surface: `#161B22`
- Panel: `#1E2530`
- Border: `#2E3744`
- Gold accent: `#D4A13E`
- Air-superiority green: `#16A34A`
- Contested red: `#DC2626`
- Supply / tension amber: `#D97706`

## Typography (bundled locally)

- UI: `IBM Plex Sans Arabic`
- Newspaper and modal titles: `Amiri`
- Numbers / telemetry: `IBM Plex Mono` with tabular numbers

## Keyboard (one central manager)

- `Escape`: close confirm dialog -> close wide modal -> clear selection -> open pause/main menu.
- `B`: railway redeploy.
- `F1`-`F4`: map lenses.
- `Shift-click`: max build.
- `Ctrl-click`: top of queue.

## Verification

- For UI-only changes, run `npm run typecheck`, `npm test`, and `npm run build` via `verification-gate` (skip `npm run sim:batch:10y`).
