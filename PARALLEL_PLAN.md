# خطة العمل بالتوازي: Antigravity + Claude Code

ارفع هذا الملف إلى المجلد الرئيسي في المستودع باسم `PARALLEL_PLAN.md`. الأداتان تقرآن منه.

| | Antigravity (Gemini) | Claude Code |
| --- | --- | --- |
| الشغل | الواجهة والخريطة: الجلسات U1 إلى U9 | المحرك: الجلسات E0 إلى E8 |
| الفرع | `ui/antigravity` | `engine/claude` |
| المكان | جهازك، مجلد `sovereign-ui` | السحابة |

---

# SHARED RULES (both agents read this first)

Read docs/ROADMAP_RULES.md and AGENTS.md too. If they conflict with this file on file lists, branches or stopping, this file wins. All other rules there still apply: Arabic RTL, fully offline, Tauri, sim-core purity, no force push.

## File ownership: never edit a file you do not own
- UI AGENT (Antigravity) owns: src/ui/**, src/map/**, src/App.tsx, src/main.tsx, src/styles.css, src/i18n/**, src/assets/**, public/assets/** (new files only, never overwrite), docs/UI_LOG.md, docs/requests/UI_TO_ENGINE.md, docs/screenshots/**.
- ENGINE AGENT (Claude Code) owns: src/sim-core/**, src/worker/**, src/data/**, public/data/**, scripts/**, all other files in docs/ and the root .md files.
- LOCKED for both: package.json, package-lock.json, vite.config.ts, tsconfig.json, src-tauri/**, .github/**. Do not add dependencies.
- Tests belong to the folder they are in.
- Need something from the other side? Write it in your requests file (docs/requests/UI_TO_ENGINE.md or docs/requests/ENGINE_TO_UI.md), use a safe fallback, and continue. Read the other side's file at the start of each session.
- The engine agent only ADDS fields, commands and exports that the UI can see. It never renames or removes one. Mark old ones "deprecated" instead.

## Git, in every session
1. git fetch origin. Work only on your own branch. If it does not exist, create it from origin/main.
2. git merge origin/main. Commit small, with the session id in the message, for example "U1.2: menu strip".
3. At the end: git fetch origin, git merge origin/main, run the GATE on the merged code, git push origin HEAD:<your branch>, then git push origin HEAD:main.
4. If the push to main is refused, main moved: repeat step 3. Never force push, never rebase pushed commits.
5. A merge conflict means someone broke ownership. For a file you do not own take the other side's version. Report it.
6. Never work in the same folder as the other agent.

## GATE
npm run typecheck, npm test, npm run build. The engine agent also runs npm run trees, determinism, save/load, and the 10-year batch. Baseline updates are allowed for the engine agent and logged in docs/BASELINE_LOG.md. Limits: no nation collapses in more than 30% of runs, and AI wars stay between 6 and 9 per 10 years. Never weaken a test to pass. If a gate still fails after 3 honest attempts, do not push that part, log it, and go to the next independent part.

## Report
After each session write a short Arabic report: UI in docs/UI_LOG.md, engine in docs/NIGHT_ENGINE.md. List what changed, what you chose, what is unfinished, and screenshots for UI work.

## Look and feel
The reference is Hearts of Iron IV with the Millennium Dawn mod: its layout and mechanics only. Never copy its art, icons, text or names. Use our own images, lucide icons and visual tokens. Everything is mirrored for Arabic RTL. Text is never smaller than 11 px. Check 1280x720 and 1920x1080.

---

# ENGINE SESSIONS (Claude Code) in this order: E0, E1, E2, E3, E4, E6, E5, E7, E8

## E0 — Contract (do this first and push it fast: the UI waits for it)
1. docs/ROADMAP_RULES.md: point to PARALLEL_PLAN.md for ownership and branches. Add these user decisions: side panels keep the map visible; a second menu strip sits under the 56 px top bar; left-drag selects units; annexed land is not occupied land; the ground decides wars; government decisions cost political power (the decision tree stays time-only).
2. Create docs/ENGINE_API.md: every new field and command below with one example each. Keep it current in later sessions.
3. Add types, exposed data and commands. A command whose system is not built yet is refused with the Arabic reason "قريبًا":
   - News: NewspaperEvent.needsDecision. True only when the news concerns the player's nation (a party, its ally, its neighbor at war, or its own tree and economy) AND its choices have really different effects. The worker's pause lock uses it.
   - Annexed zones: which zones were annexed by treaty and by whom, separate from occupied ones.
   - Zone progress: held tiles / total tiles, and whether the city tile is held.
   - Front plan: id, generalId, or the field marshal for several generals; target country; front tiles; goal tiles; arrow start and end; state (preparing, attacking, paused); bonus percent. Commands: setFrontPlan, startFrontPlan, pauseFrontPlan, deleteFrontPlan.
   - occupyZone(divisionIds, zoneId) and transportDivisions(divisionIds, portZoneId).
   - Division status: ready, moving, fighting, retreating, recovering; with estimated days to full strength.
   - War losses for each side: killed, recovered, equipment lost, equipment captured, divisions destroyed.
   - Government decisions list: id, Arabic name, category, cost, days, cooldown, effects text, available, reason. Command: enactGovDecision.
   - Loans: quote (amount, interest, new debt, reason if refused). Commands: takeLoan, repayLoan.
4. City shapes: download https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_urban_areas.geojson (public domain) outside the repo, simplify it, and write public/data/urban_areas.geojson, at most 1.5 MB. Full detail for the Middle East.
Done when: everything compiles, the old UI still works, the batch is identical, and docs/ENGINE_API.md is on main.

## E1 — Broken rules and free wins
1. A training order keeps its own copy of the template, so editing the template later changes nothing in training.
2. SEA_LINKS pairs are never land neighbors. Moscow must not touch Chicago. Short crossings stay usable by ship.
3. Peace offers and "improve relations" have a 30-day cooldown per country, with the reason shown.
4. News: set needsDecision correctly everywhere. Distant wars get one plain button. The oil shock news appears only for a real new shock with a different price and text. The end of any war the player was in creates a news item. A finished tree decision creates a notice event.
5. Peace: annexed zones become the winner's land at once. Clear occupation, tile control, resistance and stripes data for them. Occupied tiles count for war score in proportion to their share of the zone.
6. Tree icons: open the images in public/assets/focus and change only the "icon" values in src/data/trees/*.json that do not fit the decision (for example the financial market shows a jet, KAUST a tank). List decisions without a fitting image in ENGINE_TO_UI.md.
Tests for each item.

## E2 — The ground decides the war
Problem: a hidden war.front value and stability end wars, so a player who holds the enemy capital can lose with zero battles.
1. A nation is defeated only by losing land: the existing capital and zone thresholds.
2. The side that holds the enemy capital, or more enemy land than it lost, can never be the loser of a peace conference.
3. Low stability or full war weariness leads to a ceasefire on the current lines, never to a defeat.
4. The hidden front value stays only for AI-only wars between nations with no land or sea contact.
5. Before a surprise war, the preview lists which nations would join against the player and why.
6. occupyZone works: divisions spread over the zone's tiles by themselves and take them. Right-clicking a zone uses it.
Tests: the 2003 Yemen case from docs/DEEP_CRITIC_20H.md (C1) now ends in a Saudi win; Iraq 2003 still works; AI wars still end.

## E3 — Front lines and attack arrows
1. setFrontPlan: divisions spread evenly along the front tiles. The field marshal can command a front made of several generals.
2. startFrontPlan: they attack together toward the goal tiles, keep the line connected, send reserves to gaps and do not run into encirclement. Capturing tiles moves the line. pause and delete work. Manual orders always win over the plan.
3. The preparation bonus follows the existing planning rule.
4. The AI uses the same plans.
Tests: a plan takes a zone without manual orders; pausing stops it; deleting frees the divisions; AI battles still happen.

## E4 — Retreat, recovery and encirclement
The user wants what he saw in the video: a beaten division does not die. It falls back, refills from manpower and the equipment stockpile, and needs time.
1. Organization (green bar) recovers in days. Strength (amber bar) recovers slower and only from real manpower and equipment. With an empty stockpile it stays weak.
2. Entrenched divisions recover organization faster than moving ones.
3. An encircled division loses fast and surrenders. Part of its equipment goes to the winner's stockpile. A normal retreat loses little.
4. Fill the war losses data of E0 from real numbers.
Tests for each. Report attacker win rate before and after. Target 50 to 65%.

## E6 — Natural tile shapes and correct capitals
The user says our tiles look ugly: straight Voronoi cells.
1. scripts/build-tiles.mjs: borders between tiles become natural irregular lines. Follow mountains, rivers and coasts where they exist, otherwise use a fixed-seed noise. Two neighbors share exactly the same line: no gaps, no overlaps.
2. Tile sizes are more even, and city tiles are small. Keep ids and neighbors stable where possible.
3. The capital zone and tile of each nation sit on its real capital, at least for the 9 core nations and Yemen.
Tests: no gaps, every tile reachable, city tiles contain their city. Put a picture in docs/screenshots/engine-tiles.webp.

## E5 — Sea transport and far wars
1. transportDivisions: from a friendly port to a friendly or allied port, or a landing on an enemy coast. It needs transport ships and enough naval control on the route, takes real days, and supply follows.
2. Default fleets for the big navies in more than one sea.
3. The AI uses it for wars it is part of. The USA and the UK really reach Iraq in 2003.
Tests: the USA lands divisions in Kuwait or Saudi Arabia with permission and fights in Iraq; without transports it is refused with a clear reason.

## E7 — Government decisions and loans
1. About 20 repeatable government decisions for every nation, plus 8 for Saudi Arabia, in src/data/govDecisions/*.json. Categories: internal, economy, army, diplomacy, GCC. They cost political power, take days, have a cooldown and clear effects that use existing systems. This gives political power a real use.
2. Loans: take and repay, with interest that rises with debt and a refusal at the credit limit.
3. The AI uses both with simple rules.
Tests: cost, cooldown, refusal reasons, save and load.

## E8 — Money that makes sense
1. The price falls as more oil is sold, and each buyer has a limit based on its real need. Ten quick sales no longer give endless money. The shown monthly balance includes contracts.
2. Tax income uses the average of the month, not the setting on settlement day.
3. Every division, ship and aircraft has a monthly upkeep.
4. Bankruptcy has steps: a warning, dearer credit, then lower readiness and stability. No hard stop at -500.
Tests: the tricks C6 and H6 from docs/DEEP_CRITIC_20H.md no longer work; normal Saudi play stays positive but tight; no nation breaks the collapse limit.

---

# UI SESSIONS (Antigravity) in this order: U1, U2, U3, U4, U5, U6, U7, U8, U9
U1, U2, U3 and U8 need nothing from the engine. Before U4, U5, U6, U7 and U9 check that docs/ENGINE_API.md is on origin/main. If it is not, do another session first. If a command answers "قريبًا", build the screen anyway and show that reason.

## U1 — Top bar and menu strip
1. TopBar.tsx keeps one line and 56 px. From the right: flag, political power, stability, manpower, divisions, factories, fuel, supply, ships, then treasury and debt side by side, then date and speeds. Icon plus number at 1280, name too at 1920. No two numbers may look alike.
2. New src/ui/MenuStrip.tsx, 40 px, directly under the bar. One icon each, with an Arabic name under it at 1920 and a tooltip with the shortcut: القرارات السياسية، الشجرة، الأبحاث (locked, "قريبًا")، الدبلوماسية، التجارة، البناء، الإنتاج العسكري، التجنيد والفرق، المخزون، القادة والخبرة.
3. Beside it, small alert icons that never pause the game: no tree decision running, idle factories, divisions without orders, low supply, unread news. A click opens the right place.
4. Every number has a tooltip card: the current value, where it comes from, and what changes it, green for good and red for bad, always with + or -.
Done when: nothing overlaps at both sizes and every old button still has a place.

## U2 — Side panels instead of center windows
1. New src/ui/components/SidePanel.tsx: opens on the right under the menu strip, about 420 px wide, slides in 200 ms or less. The map stays visible and usable. One panel at a time. Escape closes it.
2. Move into separate side panels: policies and budget, trade and resources, construction, military production, recruitment and conscription, stockpile, diplomacy. No control may be lost: list each control and its new place in the log.
3. Conscription shows the current law, the other laws and exactly what each changes, with green and red numbers. Explain "في الخدمة".
4. The tree and the division designer stay large windows.
5. Split any file over 1000 lines.
Done when: with trade or construction open, the map can still be moved and clicked.

## U3 — Units on the map
1. F1 shows land units only, F2 ships only, F3 aircraft only, F4 supply. The hint text says so.
2. Zooming out first merges nearby units into one counter with a total, then hides them before they cover borders. Never a counter outside its own country at rest.
3. Fleets: a small ship icon with a tiny flag that always stays on water. Merge fleets in one sea area. Full cards only in F2 or near zoom. Convoys are one line and one icon, not a grid of boxes.
4. Left-drag draws a selection box and selects all own divisions inside. Move the map with right-drag, middle-drag, the arrow keys or the screen edge. A short right click still marches. Add a setting for the old way and a one-time hint.
5. Friendly foreign fleets never have a red frame.
Keep MapLibre sync and the date-line fix untouched. Tests for box selection and for click versus drag.

## U4 — Cities, tiles and land after peace
1. Draw public/data/urban_areas.geojson as a dark built-up texture with fine streets, made by code, visible from middle zoom. No white dots. A star for the capital, a small square for big cities, with their names.
2. Tile borders are thin dashed lines, zone borders thicker, national borders thickest. Tiles get clearer when a unit is selected.
3. Annexed zones (ENGINE_API) show no stripes and no old border: they join the owner's outline and gold border. Only occupied land has stripes. A click on annexed land opens the owner's panel, and your own land never shows actions against yourself.
4. Country names are large, spaced and follow the shape of the land the country owns now, so the name grows after annexation. They fade at near zoom.
5. The start camera is on the player's country, and the selection screen never covers it.

## U5 — Fronts, arrows and the army list
1. Bottom bar: the field marshal in the middle, larger, with his generals beside him, each with portrait and division count such as 10/24. Drag divisions onto a general to assign them.
2. Selecting a general opens a list at the side: his card with attack, defense, planning and logistics, unit type counts, and one row per division with an icon, a green organization bar, an amber strength bar, its name and what it is doing. Use the existing side panel.
3. Plan tools above the bar: draw front, draw attack arrow, start, pause, delete. The front is a toothed line along the tiles with "10 فرق · الجيش 1" on it. The attack is a wide striped arrow. Preparing, attacking and paused differ by shape as well as color.
4. A move shows a green path with the arrival time, an attack a red one. Each battle is a round badge with its percent, green when winning and red when losing. If an order is refused, show why at the pointer.
Drawing must stay smooth with 100 divisions. Tests for turning a drawn line into tile ids.

## U6 — War, battle and peace windows
1. War window: both sides next to each other with divisions, killed, recovered, equipment lost and captured, surrender progress, and "3 من 6 قطع" for contested zones.
2. Battle window: show flanking, entrenchment, encirclement, retreat shock, terrain and plan bonus, each with its number and an icon.
3. Enemy strength is shown as an estimate range, and as "؟" when nothing is known, with a tooltip on how to learn more.
4. Peace: the map stays visible and demanded zones light up on it. The loser gets a clear screen: you lost, why, what they demand. Never "you can annex" on the loser's own land.
5. The victory panel in the top bar shows the real conditions from src/sim-core/victory.ts, the same as VictoryPanel.tsx.

## U7 — One decision tree and government decisions
1. FocusTreeModal: all branches side by side on one canvas that can be dragged and zoomed. No tabs. Side buttons (السياسة، الاقتصاد، الجيش، العالم) move the camera there. Add a search box. Satellites become one area of the same canvas.
2. Locked decisions say exactly why, with the opening date.
3. When a decision finishes: a card with its image, two lines and its real effects, a sound, and "اختر التالي". It never pauses the game.
4. New side panel "القرارات السياسية" for the government decisions of ENGINE_API, grouped by category, with cost, days, cooldown and reason.
5. A loan card in the policies panel: amount, interest, new debt, take and repay.

## U8 — Division designer
1. The layout the user liked: battalion columns with + cells, a support column, all numbers on the other side in three groups (basic, combat, cost), terrain chips with plus and minus for attack, defense and movement, and a soldier or tank image.
2. Every change shows the difference before saving: soldiers, equipment, days, attack, defense, organization, speed, in green and red.
3. Explain in one line that a bigger division is stronger but slower to train and costs more.
4. Keep the current limits: 9 battalions and 4 support companies. Do not invent new stats.

## U9 — News, saving and polish
1. Only news with needsDecision opens in the center. Everything else goes to the small icon and an optional corner notice. After a war news item closes, the old speed returns but never above 2x while the player is at war.
2. Autosave every game month in 3 rotating slots of their own, never touching manual slots. Unread news, the guide and the speed survive loading. Saving over a used slot asks first.
3. The number keys never open windows hidden behind another one.
4. Play Saudi Arabia for one game year with a war on Yemen, using a real mouse. Fix what you find in UI files. Put engine problems in UI_TO_ENGINE.md.
