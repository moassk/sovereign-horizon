@AGENTS.md

## Autonomous & Unattended Execution Rules
When executing multi-step tasks or long sessions without the user present:
1. **Never stop to ask the user:** Do not pause waiting for confirmation or choices.
2. **Use an internal reviewer for decisions:** Whenever you hit a design choice, trade-off, or unexpected failure, spawn a reviewer subagent to read `docs/ROADMAP_RULES.md` and the current plan, pick the safest option that matches the project rules, log the decision, and keep going.
3. **Skip blocked items, never halt the whole run:** If a specific task requires user approval, misses a required file/asset/tool, hits a blocked host/permission, or fails the GATE after 3 honest attempts:
   - Leave that specific task untouched (do not break or force it).
   - Log it clearly under a `## Needs User Decision` section in the session report (explaining what was blocked and what is needed).
   - Immediately move on and complete all remaining independent tasks.
4. **Safe Git fallback:** Never force push. If pushing directly to `main` is blocked by the environment, push to your session branch and continue without stopping.
