# Sovereign Horizon 2000 — Roadmap rules (read before every task)

**File ownership, branches and session order for the two parallel agents are in `PARALLEL_PLAN.md`; on those points it wins over this file.**

Base commit: 0a7ad0c. Primary language and layout: Arabic, RTL. Fully offline game (Tauri).

## How a task runs
1. One task per session. Do only the task in the prompt. Make the one design choice the prompt states; do not invent features.
2. Edit only the files listed in the task (1–3 files). Exception: a new world-state field also requires src/sim-core/serialize.ts, src/sim-core/hash.ts and a SAVE_VERSION bump. If you need any other file, STOP and tell me why before editing.
3. Read the listed files fully before editing. Keep changes minimal; do not reformat or rename unrelated code.
4. All new user-facing text goes into i18n/ar.ts (Arabic) with keys; no hard-coded strings in components.
5. Add or update tests for every rule you change (src/sim-core/__tests__/).
6. Finish with the GATE and the REPORT below. Never say "done" without the gate output.
7. Every completed session that passes the GATE ends with a clean `git commit` followed immediately by `git push origin main` (verify the push succeeds). If any gate check fails, STOP and report without pushing.
8. Cloud sessions: the executor is Claude Code on the web. Before editing run git fetch origin and build on the latest origin/main. Run npm ci if node_modules is missing. Rule 7 means: git push origin HEAD:main. Never force push. If the push is refused, push your own branch, open a pull request into main, and tell the user in Arabic to merge it before the next session.

## Untouchable
- TopBar.tsx height stays h-14 (56px), single line.
- MapLibre projection sync and the date-line fix.
- .webp assets, src-tauri/, .github/.
- Fully offline build: no CDN, no network fonts, no remote calls.
- src/sim-core/ purity: no Math.random, no Date.now, no DOM, no UI imports. Use the seeded RNG only.

## Saves
- Any new world-state field: add it to serialize.ts AND hash.ts, bump SAVE_VERSION by 1 (it is 12 at base).
- No converters. Old saves either load or show a clear Arabic "legacy save" message. They must never crash.

## The GATE (run after every task, paste the output)
1. npm run typecheck, npm test, npm run build — all pass.
2. Determinism: same seed + same commands = same world hash.
3. Save/load: save, load, run 5 years = running straight through (same hash).
4. npm run sim:batch:10y compared with the saved baseline: run it after a part that changes the simulation or balance, and once at the end of every session (skip it after UI-only parts). Report the differences.
5. Remind me to do my 60-second manual smoke test: start, pause, open the decision tree, resume, answer one news item, save, load.

## Baseline rule
- Never overwrite the baseline snapshot unless the task says "Baseline update: allowed".
- When allowed: write the old vs new key numbers and the reason in docs/BASELINE_LOG.md, then update the snapshot.
- If the batch differs and the task does not allow an update, STOP and report; do not "fix" the test.

## Confirmed design decisions
- AI nations never win. Only the player's campaign can end. The great powers only show a development indicator («مؤشر التطور»), never victory conditions, a race or a winner.
- A nation that loses a war is never erased. It becomes a subject state of the victor and can win its freedom later. The same holds for the player: military defeat does not end the campaign.
- Internal collapse is the only campaign defeat (stability under 10 for 180 days), with a clear warning when stability falls to 20.
- Vision 2030, NEOM and the Aramco IPO open on their real dates. All other internal decisions stay without dates.
- A victory condition that a nation already meets in 2000 never counts. The player makes a real leap above the 2000 position and holds it for 1 to 2 years.
- Every AI nation, not only the great powers, seriously builds its economy and army within its budget.
- No AI nation starts a foolish war. It weighs gain against sanctions, lost trade, intervention and losses first.
- The research table in the appendix of `PARALLEL_PLAN.md` is approved.
- Side panels keep the map visible; big windows never cover it without need.
- A second menu strip sits under the 56 px top bar.
- Left-drag on the map selects units.
- Annexed land is the owner's own land, not occupied land.
- The ground decides wars: a nation loses only by losing land, never by a hidden number.
- Government decisions cost political power. The decision tree stays time-only.
- Commands: every player action sends a typed command to the worker; the UI reacts only to { id, ok: true } or { id, ok: false, reason }. No optimistic success toasts.
- Pause lock: held by the worker for news that needs the player's decision and for the peace conference; closing the last one restores the previous speed. A new campaign starts paused.
- Speeds: 1x = 3 s per day, 3x = 1 s per day, 5x = 0.15 s per day (2x and 4x in between).
- A nation surrenders when its capital falls and 65% of its zones are held, or 75% of its zones without the capital. In the 2003 coalition war against Iraq the fall of Baghdad changes the regime and ends the war; Iraq is not erased and becomes a subject of the USA, for the AI and for the player.
- Player victory (any one, play may continue): (a) Economic: the player nation's share of world GDP reaches 1.5x its 2000 share (2.5x for a nation that already met a path in 2000, and never more than 6 points above it), debt < 60% of GDP, stability >= 70%. (b) Regional leadership: lead the strongest defensive alliance in the region with 5+ members. (c) Security: control your core strategic chokepoints and be in the top 3 armies, without having lost the capital.
- War: territory can be attacked only during an official war. At 5 years an AI-only war gets an imposed ceasefire; the player gets a ceasefire offer and may refuse it at a heavy stability and world-tension cost; war weariness pushes toward peace before that.
- Terrain: nothing is ever blocked. Mountains and rivers only weaken the attacker: infantry 30%, heavy equipment (armor, artillery) 50%; a mixed division takes the average of its battalions. Capabilities subtract points: specialized troops or terrain training (mountain: mountaineers; river: marines or paratroopers) 15; terrain equipment (mountain kit or amphibious equipment) 20; engineer company 10; military road (mountain) or bridge (river) 20; air superiority or attack helicopters (mountain only) 10. Floor: infantry 0%, heavy 10%. Deserts: infantry 50%, heavy 60%, reduced by desert training 15, desert equipment 20 and engineer company 10, same floors. The AI follows the same rules.
- Weapons: import contracts and local factories both exist. GCC states (SAU, ARE, KWT, QAT, BHR, OMN) start with NO local production of tanks, aircraft, helicopters or ships: they must buy them. Localization comes later and is expensive. Year-2000 equipment has a simple readiness factor (age, sanctions).
- Fog of war applies to the player AND the AI. Enemy numbers (strength, organization, stockpile) show as approximate ranges; own numbers are exact.
- Decision tree: time-only progression, no political power or money cost.
- Research points come from GDP (fixed share), universities and research centers, scaled by stability. Not from the decision tree. Year-based timing: early penalty, on-time, late bonus.
- Dynamic crises replace the 3 scripted chapters: max 3 at once; big ones need a player decision, small ones are news only.
- Map tiles: strategic zones are split into small tiles. Divisions move tile by tile along a path; ships do the same on sea tiles. The Middle East and its seas come first; everywhere else one zone = one tile, so one engine serves the whole world. A zone belongs to whoever holds its main-city tile and more than half of its tiles.
- Flanking: attacking from 2 directions gives +15%, from 3 +30%, from 4 or more, or a full encirclement, +60%. The bonus is cancelled if the defender has more than twice the attackers' strength. An encircled division cannot retreat or reinforce; when its organization runs out it surrenders and is lost.
- Entrenchment: a division that stands still gains +2% defense per day, up to 30%. Enemy air superiority halves it, stronger enemy artillery halves it again, and encirclement removes it.
- Planning: a front with an attack plan gains +2% attack per day of preparation, up to 20%, and loses 4% per day while attacking. Manual orders are always allowed.
- Retreat shock: a division beaten in 3 days or less retreats disorganized and recovers no organization for 3 days.
- News arrives as a small newspaper icon at the top with a counter; it never opens by itself and never pauses. Only news that needs the player's decision opens and holds the pause lock.
- Selecting a country keeps its own color and adds only a gold border #D4A13E. Occupied land shows the occupier's color with diagonal stripes.
- Decision tree: about 12-15 clear nodes per nation, except Saudi Arabia, which gets a large HOI4-style tree of about 46 nodes tied to historical events.
- Resources come from 4 sources: own land, occupied land (gradually, and only while guarded), buying with cash, or pledging a company or factory to another country for the contract term. Each country's needs differ by its industry, army, population and climate, and prices follow supply and demand.
- The player can also rent foreign companies or factories that work for him.
- Weapon classes: artillery 3 (anti-tank, support, anti-air); helicopters 2 (attack, transport); aircraft 4 (air-to-air, air-to-ground, multirole that can carry anti-ship missiles, transport); a simple navy with no ship designer. One national tank; a second one unlocks later through research.
- Map zoom has 3 levels: far = capitals and cities, no units; middle = small counters; near = unit models.
- Political parties are postponed. Satellites stay light.
- Mercenaries: cash-upkeep contract. L3 tank exports sell from the factory stockpile. Helicopters (transport and attack) exist in the research tree from the start. Template-edit Army XP cost is off by default, with a toggle.
- Graphics: 3 tiers (Low, Medium, High).

## Visual tokens
Ocean #2C4A63, surface #161B22, panel #1E2530, border #2E3744, gold accent #D4A13E, air-superiority green #16A34A, contested red #DC2626, supply/tension amber #D97706.
Fonts (bundled locally): IBM Plex Sans Arabic (UI), Amiri (newspaper and modal titles), IBM Plex Mono with tabular numbers.
Hover transitions <= 200 ms. Never show state by color alone. Top bar stays single-line.

## Keyboard (one central manager)
Escape: close confirm dialog, then wide modal, then clear selection, then open pause/main menu. B: railway redeploy. F1–F4: map lenses. Shift-click: max build. Ctrl-click: top of queue.

## REPORT format (end of every task)
- Files changed (list).
- What changed and why (short).
- Tests added.
- Gate output (every automated step that was due).
- SAVE_VERSION before/after (if changed).
- Anything you were unsure about.
