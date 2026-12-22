---
name: verification-gate
description: Runs the required Sovereign Horizon 2000 verification gate and final report after every task, skipping sim:batch:10y for UI-only changes. Use before finishing any task or claiming completion.
---

# Verification Gate

Run this gate after every task in `sovereign-horizon-2000`. Never say "done" without pasting the gate output.

## Steps

1. Run the core automated checks:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   All three must pass.
2. Verify determinism: confirm tests cover `same seed + same commands = same world hash`.
3. Verify save/load integrity: confirm tests cover `save, load, run 5 years = running straight through (same hash)`.
4. Run `npm run sim:batch:10y` and compare against the saved baseline **only** after a task that changes the simulation or balance, and once at the end of a simulation session.
   - **Skip `npm run sim:batch:10y` for UI-only changes** (and note that it was skipped because the change is UI-only).
   - Never overwrite the baseline snapshot unless the task explicitly says `"Baseline update: allowed"`.
   - When a baseline update is allowed, record old vs. new key numbers and the reason in `docs/BASELINE_LOG.md`, then update the snapshot.
   - If the batch differs and the task does not allow an update, **STOP and report** — do not "fix" the test or overwrite the baseline.
5. Remind the user to run the 60-second manual smoke test:
   - start -> pause -> open the decision tree -> resume -> answer one news item -> save -> load.

## Required Final Report

End every task with:
- **Files changed** (list)
- **What changed and why** (short)
- **Tests added**
- **Gate output** (every automated step that was due, plus note if `sim:batch:10y` was skipped for UI-only changes)
- **SAVE_VERSION before/after** (if changed)
- **Anything you were unsure about**
