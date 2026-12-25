# خطة العمل بالتوازي: Antigravity + Claude Code

ارفع هذا الملف إلى المجلد الرئيسي في المستودع باسم `PARALLEL_PLAN.md`. الأداتان تقرآن منه.

| | Antigravity (Gemini) | Claude Code |
| --- | --- | --- |
| الشغل | الواجهة والخريطة: الجلسات U1 إلى U10 | المحرك: الجلسات E0 إلى E12، ومعها E2B |
| الفرع | `ui/antigravity` | `engine/claude` |
| المكان | جهازك، مجلد `sovereign-ui` | السحابة |

---

نسخة 3 (25 ديسمبر 2026): فيها قرارات معاذ النهائية: E2B (الدولة التابعة)، وE9 وU10 (الأبحاث)، وE10 (الفوز بقفزة حقيقية)، وE11 (حساب المخاطر قبل الحرب)، وE12 (سباق الاقتصاد والجيش)، والتواريخ، وإنذار الاستقرار، والملحق.

# SHARED RULES (both agents read this first)

## Final user decisions (version 3; they win over older text here, in docs/ROADMAP_RULES.md and in AGENTS.md)
1. AI nations never win. Only the player's campaign can end. The great powers only show a development indicator, never victory conditions, a race or a "winner".
2. A nation that loses a war is never erased. It becomes a subject state of the victor and can win its freedom later. The same holds for the player: military defeat no longer ends the campaign.
3. Internal collapse stays a defeat for the player (stability under 10 for 180 days), with a clear warning when stability falls to 20.
4. Vision 2030, NEOM and the Aramco IPO open on their real dates. All other internal decisions stay without dates.
5. The research table is approved. It is in the APPENDIX of this file.
6. A victory condition that a nation already meets in 2000 never counts as a victory. The player must make a real leap above the 2000 position and hold it for 1 to 2 years (E10).
7. Every AI nation, not only the great powers, seriously builds its economy and army within its budget (E12).
8. No AI nation starts a foolish war. It weighs gain against sanctions, lost trade, intervention and losses first (E11).
If a session below was already finished under an older version of this file, do only what version 3 adds to it.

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
npm run typecheck, npm test, npm run build. The engine agent also runs npm run trees, determinism, save/load, and the 10-year batch. Baseline updates are allowed for the engine agent and logged in docs/BASELINE_LOG.md. Limits: no nation collapses in more than 30% of runs, and AI wars stay at 9 or less per 10 years. From E11 on, 6 is a hope and not a limit: 3 to 9 passes. Never loosen the war rules to raise the number. Below 3, log it and explain. Never weaken a test to pass. If a gate still fails after 3 honest attempts, do not push that part, log it, and go to the next independent part.

## Report
After each session write a short Arabic report: UI in docs/UI_LOG.md, engine in docs/NIGHT_ENGINE.md. List what changed, what you chose, what is unfinished, and screenshots for UI work.

## Look and feel
The reference is Hearts of Iron IV with the Millennium Dawn mod: its layout and mechanics only. Never copy its art, icons, text or names. Use our own images, lucide icons and visual tokens. Everything is mirrored for Arabic RTL. Text is never smaller than 11 px. Check 1280x720 and 1920x1080.

---

# ENGINE SESSIONS (Claude Code) in this order: E0, E1, E2, E2B, E10, E11, E3, E4, E6, E5, E7, E8, E9, E12

## E0 — Contract (do this first and push it fast: the UI waits for it)
1. docs/ROADMAP_RULES.md: point to PARALLEL_PLAN.md for ownership and branches. Add these user decisions: side panels keep the map visible; a second menu strip sits under the 56 px top bar; left-drag selects units; annexed land is not occupied land; the ground decides wars; government decisions cost political power (the decision tree stays time-only). Copy in the "Final user decisions" of this file and correct the old rules they replace: the player defeat rule and the 2003 Iraq exception.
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
   - Subject states: overlord, start day, autonomy 0-100, terms, what raises or lowers autonomy, freedom paths with available and reason. Commands: requestAutonomy, declareIndependence, releaseSubject, supportIndependence.
   - Victory progress for each path: the value in 2000, the value now, the target, whether it is met now, days held and days required.
   - Stability warning: active, days under 10, days left before collapse.
   - Tree decisions: opensOn (date) when a decision has one.
   - Research: slots, points per month and their sources, items with category, line, year, days now (early, on time, late), effect text, state and reason. Commands: startResearch, cancelResearch.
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
7. Dates: add an optional "opensOn" field to tree decisions (tree rules, scripts/check-trees.mjs, docs/TREES_GUIDE.md). Before that date the decision is refused with the Arabic reason and the date. Set only these three in SAU.json: sau_vision 2016-04-25, sau_neom 2017-10-24, sau_aramco 2019-12-11. Check that the whole tree is still reachable.
8. Stability warning: when the player's stability falls to 20 or less, one clear warning event says what is dragging it down, and that under 10 for 180 days ends the campaign. It can fire again only after stability has been above 25.
9. AI victory: the engine already never ends the campaign for an AI. Keep that, add a test for it, and rename the AI texts of the engine from victory and race to development ("مؤشر التطور"). The rules for a player who starts strong are in E10.
Tests for each item.

## E2 — The ground decides the war
Problem: a hidden war.front value and stability end wars, so a player who holds the enemy capital can lose with zero battles.
0. These rules are about wars. The internal collapse of the player stays as in the Final user decisions.
1. A nation is defeated only by losing land: the existing capital and zone thresholds.
2. The side that holds the enemy capital, or more enemy land than it lost, can never be the loser of a peace conference.
3. Low stability or full war weariness leads to a ceasefire on the current lines, never to a defeat.
4. The hidden front value stays only for AI-only wars between nations with no land or sea contact.
5. Before a surprise war, the preview lists which nations would join against the player and why.
6. occupyZone works: divisions spread over the zone's tiles by themselves and take them. Right-clicking a zone uses it.
Tests: the 2003 Yemen case from docs/DEEP_CRITIC_20H.md (C1) now ends in a Saudi win; Iraq 2003 still works; AI wars still end.

## E2B — Subject states and liberation
Now: PuppetRelation exists, but it only gives an alliance and better relations. It has no duties and no way out, and a military defeat of the player ends the campaign (playerMilitaryDefeat). The numbers below are starting values for balance: keep them in one constants file.
1. A nation that surrenders in a war becomes a subject of the main victor (highest war score). Its occupied land goes back to it, except zones annexed in the treaty. The capital zone can never be annexed, so no nation disappears. AI victors prefer a subject over annexing, and annex at most one bordering zone. A ceasefire or a negotiated peace creates no subject.
2. Terms: 10% of monthly income goes to the overlord, military spending is capped, the overlord may move and base troops there, and the subject cannot declare wars or join blocs against the overlord. It is called into the overlord's defensive wars. Keep its own flag, leader, tree, economy and army.
3. Autonomy starts at 20 of 100. It rises slowly with stability, GDP and military strength compared to the overlord, and with support from the overlord's rivals. It falls with unrest and with overlord pressure.
4. Three ways to freedom, none in the first 2 years except c: (a) peaceful, at autonomy 100; (b) an independence war from autonomy 50, which rivals of the overlord may join; winning means holding the own capital and most own zones, or a ceasefire after 1 year on those terms; losing it sets autonomy back to 10; (c) at once when the overlord itself becomes a subject or collapses.
5. The player: military defeat ends nothing. The campaign goes on as a subject, with the same terms and ways out. The player cannot win while a subject. The only campaign defeat left is internal collapse. Keep playerMilitaryDefeat and the defeat reason for the UI, marked deprecated.
6. Iraq 2003: when Baghdad falls the regime still changes and the war ends as now, and Iraq also becomes a subject of the USA, for the AI and for the player. All existing tree conditions about the regime keep working.
7. Subjects do not count toward the 5 members of the regional leadership victory.
8. The AI uses it from both sides: it raises autonomy, and may fight for independence when the overlord is weak or busy. An overlord may release a subject.
9. Clear news for: becoming a subject, autonomy steps, independence.
Tests: Iraq loses to the USA and becomes a subject; a player Iraq keeps playing after defeat and frees itself on path a and on path b; the fall of the overlord frees its subjects; the capital is never annexed; save and load. The batch reports subjects made and freed per 10 years. Baseline update: allowed.

## E10 — Victory needs a real leap (run it right after E2B)
Now: src/sim-core/victory.ts gives a victory at day 5*365 to whoever meets a path. In 2000 the USA already meets the regional path (8 members), and China and Russia already meet the security path, so the player wins in 2005 without playing. The economic target of the USA (1.5 x 30.7% = 46% of the world) is out of reach.
The numbers below are starting values: keep them in one constants file.
1. Store the 2000 value of every victory number for each nation at campaign start: GDP share, alliance members, army rank, army power, share of world army power, sea passages held. Add them to saves and the hash.
2. Economic: GDP share reaches the 2000 share x 1.5, or the 2000 share + 6 points when that is less. Debt under 60% and stability 70 or more, as now.
3. Regional leadership: lead the strongest defensive alliance in the region with at least 5 members AND at least 3 more than in 2000. Subject states do not count.
4. Security: the core passages and a top 3 army, capital never lost, as now. A nation that already met this in 2000 also needs all of: its share of world army power is 1.3 x its 2000 share; one more sea zone under its control than in 2000; and an army rank not worse than in 2000.
5. Hold: all conditions of one path stay true without a break for 365 days, or 730 days for a nation that met any full path in 2000 (now USA, CHN, RUS). Check at the end of each month with the month's average, so one bad day does not matter. A failed month resets the count to zero. The count may start before 2005, but no victory comes before the first 5 years, as now.
6. The rule is the same for every nation the player picks. AI nations never win.
7. An event when a hold starts, at half way, and when it breaks with the reason.
Tests: for each of the 9 core nations and 5 seeds, a player who gives no orders for 20 years never wins; if one does, raise the target of that path and log it. A scripted leap held long enough wins; a break resets it; save and load in the middle of a hold.

## E11 — The AI weighs a war before it starts one
Now: tier1.ts scores a war mostly by power ratio and bad relations, and deterrence only subtracts 0.65, so a big advantage beats it. In tier2.ts the branch for a ready casus belli does not check deterrence at all. Nobody counts sanctions, lost trade, losses or the budget.
1. New src/sim-core/ai/warRisk.ts: assessWar(w, attacker, target) returns the gain, each cost, the chance to win, the net result and a verdict with an Arabic reason. Put everything on one scale, share of the attacker's yearly GDP. It is deterministic, has no side effects, and uses only what the attacker can know (the fog of war estimates).
2. Gain: land and resources it can realistically take, a subject state, an end to a real threat, tree goals. All multiplied by the chance to win.
3. Costs:
   a. Sanctions: the likelihood and size of sanctions by nations and by the UN, from the casus belli, world tension and relations with the major powers, and the trade and import contracts lost with each of them and with the target.
   b. Intervention: allies, defense blocs, guarantees and overlord of the target, plus possible coalitions, each with its likelihood. Compare its own side with the target AND the likely helpers, not with the target alone.
   c. Losses: expected soldiers and equipment from strength, terrain, distance, supply and its stockpile; months of war cost against the treasury, debt and stability.
   d. Diplomacy: relations and influence lost.
   e. The danger that a hostile neighbor attacks while the army is away.
4. It declares war only if all are true: net result clearly positive (at least 20% above the costs), chance to win at least 60%, no expected bankruptcy or collapse, and its divisions can reach the target. Check when it starts to justify the war AND again on the day of the declaration, and drop the justification if the answer changed.
5. All AI war starts go through it: tier 1, tier 2, the nemesis, and offensive calls to war. Defending itself and honoring a defense treaty stay as they are. Dated historical wars in the tree files stay as they are.
6. When the answer is no, it does something useful instead that month: economy, arms, alliances, influence or sanctions on the target, by what blocked the war.
7. During a war it repeats the check each month and asks for peace early when continuing costs more than it brings.
8. Small personality differences by nation profile are fine (about 15%), never enough to turn a clearly bad war into a good one.
Tests: a weak nation does not attack a strong one; a strong nation does not attack a small one that has a strong ally; a nation that lives from trade does not risk heavy sanctions; a clearly good war still happens; a dropped justification; no AI started war with a negative result in the whole batch. The batch lists each AI war with its result, chance to win and outcome, and how many the attacker lost. Baseline update: allowed.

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

## E13 - Developer mode (added 2026-12-25; run it after E4, before E6)
Goal: the user and both agents reach any game situation in seconds instead of playing for years.
1. devMode (off by default) and devUsed on the world, in saves and the hash. setDevMode(on). Every dev command is refused with an Arabic reason while devMode is off. The first successful one sets devUsed for good, and such a campaign never records a victory; the progress bars still work.
2. Typed commands on the normal worker path, each answering ok or an Arabic reason, every input checked: devAdvance, devAdvanceTo (small steps, progress, cancel; a question in the news takes its first option and is listed), devSetNation, devSwitchPlayer, devAddDivision, devSetDivision, devRemoveDivision, devAddEquipment, devAddShips, devStartWar, devEndWar, devSetZoneOwner, devOpenPeace, devFinish, devFireEvent, devReveal (the player's view only). They use the existing functions of each system, never a second set of rules.
3. Read only data about one AI nation: its plan, last decisions with reasons, last war assessment ("قريبًا" until E11 and E12 exist).
4. src/sim-core/devScenarios.ts and devLoadScenario: iraq_2003, player_loses_war, player_is_subject, stability_20, near_collapse, near_victory, big_battle, encirclement, peace_as_winner, landing, bankrupt, news_with_decision. One that needs a missing system answers "قريبًا" and is completed in the session that builds it.
5. scripts/dev-scenario.ts (npx tsx): start a scenario or a save, run N days, print the key numbers as JSON.
6. "Developer mode" in docs/ENGINE_API.md with one example for each command, and docs/DEV_MODE.md in simple Arabic.
Tests: each command works and refuses bad input; all refused while off; the batch numbers do not change; save and load; same seed and commands give the same hash; each finished scenario runs 60 days.

## E14 - Palestine as a main nation (added 2026-12-25, approved by the user; after G1)
The full design is docs/PALESTINE_DESIGN.md. History happens on its real dates unless the player's decisions change its causes.
1. Land: Ramallah and the edge of Jerusalem, Nablus and Jenin, Hebron and Bethlehem, Gaza. Gaza is not connected by land to the rest.
2. The occupation: tax money held back, closures, a limit on the forces. Its own state in src/sim-core/palestine.ts; numbers in palestineRules.ts.
3. Gauges (unity, recognition, institutions, resilience, pressure, control, force) and three hard ways to liberation, none before 8 years.
4. Tree and events in src/data/trees/PSE.json. Ids that exist stay.
5. Its own research (8 items) and the analysis data for the UI.
6. The AI follows history: it never liberates Palestine by itself.
"دولة الشام" (E15) is postponed.

## E6 — Natural tile shapes and correct capitals
The user says our tiles look ugly: straight Voronoi cells.
1. scripts/build-tiles.mjs: borders between tiles become natural irregular lines. Follow mountains, rivers and coasts where they exist, otherwise use a fixed-seed noise. Two neighbors share exactly the same line: no gaps, no overlaps.
2. Tile sizes are more even, and city tiles are small. Keep ids and neighbors stable where possible.
3. The capital zone and tile of each nation sit on its real capital, at least for the 9 core nations and Yemen.
Tests: no gaps, every tile reachable, city tiles contain their city. Put a picture in docs/screenshots/engine-tiles.webp.

## E5 — Sea transport and far wars
1. transportDivisions: from a friendly port to a friendly or allied port, or a landing on an enemy coast. It needs transport ships and enough naval control on the route, takes real days, and supply follows.
2. Default fleets for the big navies in more than one sea.
3. The AI uses it for wars it is part of. The USA and the UK really reach Iraq in 2003. The reach check of assessWar (E11) counts sea transport too.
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

## E9 — Research
1. src/sim-core/research.ts: 2 slots at the start, up to 4. Points come from a fixed share of GDP plus universities, research centers and scholarships abroad (paid yearly, useful after a few years), scaled by stability, with diminishing returns so the largest economies do not run away. Use the existing researchSpeed effect of the trees.
2. Timing: the days in the APPENDIX count when research starts in its year. Earlier is slower: an item of 209 days takes about 800 when started 2 years early. Later is faster, down to 70% of the days.
3. Data: copy the APPENDIX exactly into src/data/research/*.json (one file per category, editable by hand), with a check script and docs/RESEARCH_GUIDE.md in simple Arabic. Test that there are 49 items.
4. Every effect changes a real number in an existing system. If the system does not exist (drones, for example), use the closest existing one, say so in the effect text, and list it in the report. Do not build a new system for it.
5. Starting research by nation: see the end of the APPENDIX.
6. The AI fills its slots with simple priorities. No slot stays empty for more than 30 days.
Tests: early, on time and late; points and stability; one effect per category; save and load. Baseline update: allowed.

## E12 — A real race of economies and armies (last, after E8 and E9)
Now: only the 15 tier 1 nations pick tree decisions and weigh policies. The 40 tier 2 nations only react to debt and low stability. The 113 tier 3 nations get random stability and a debt limit, and skip aiEconomy. Nobody manages inflation.
1. Every AI nation has a plan it reviews each 6 months from its real situation: recover (debt, inflation or stability in trouble), grow, catch up with a rival, or arm against a threat. Log the plan and the reason.
2. Compare with rivals: each nation looks at 2 or 3 neighbors or equals and tries not to fall behind in GDP per person, factories, research and army quality. That is the race. It gives no bonus and no cheat: same rules, costs and limits as the player.
3. Economy for all tiers: tax, spending, debt payments, inflation, factories, infrastructure, resources and contracts, loans (E7), government decisions (E7), research (E9). Tier 2 nations with a tree also choose decisions. Tier 3 gets a light version of the same rules in place of random numbers.
4. Army for all tiers within a budget: upkeep (E8) plus orders stay under a share of income that depends on the threat. Quality before number: fill, train and modernize existing divisions before new ones. It shrinks the army when the money does not cover it.
5. Safety: no new spending in the recover plan except defense in a war, keep a cash reserve, and act at stability 35 and debt 100% before it is a crisis.
6. Keep it real: poor nations do not become great powers in 10 years. World GDP after 10 years stays within 15% of the old baseline, unless the report shows why not.
7. Speed: the monthly tick may get at most 15% slower. Spread the reviews over the month if needed.
Tests: each tier moves through the plans; a threatened nation arms and a safe one grows; inflation and debt come down in recover; no nation with a balanced start collapses in peace. The batch reports by tier: GDP growth, factories, debt, inflation, stability, army strength, collapses, before and after. Collapses must not rise. Baseline update: allowed.

---

# UI SESSIONS (Antigravity) in this order: U1, U2, U3, U4, U5, U6, U7, U8, U9, U10
U1, U2, U3 and U8 need nothing from the engine. Before U4, U5, U6, U7, U9 and U10 check that docs/ENGINE_API.md is on origin/main. If it is not, do another session first. If a command answers "قريبًا", build the screen anyway and show that reason.

## U1 — Top bar and menu strip
1. TopBar.tsx keeps one line and 56 px. From the right: flag, political power, stability, manpower, divisions, factories, fuel, supply, ships, then treasury and debt side by side, then date and speeds. Icon plus number at 1280, name too at 1920. No two numbers may look alike.
2. New src/ui/MenuStrip.tsx, 40 px, directly under the bar. One icon each, with an Arabic name under it at 1920 and a tooltip with the shortcut: القرارات السياسية، الشجرة، الأبحاث (locked, "قريبًا")، الدبلوماسية، التجارة، البناء، الإنتاج العسكري، التجنيد والفرق، المخزون، القادة والخبرة.
3. Beside it, small alert icons that never pause the game: stability at 20 or less (red, with the days left when it is under 10), no tree decision running, idle factories, divisions without orders, low supply, unread news. A click opens the right place.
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
5. The victory panel in the top bar shows the real conditions from src/sim-core/victory.ts, the same as VictoryPanel.tsx. Great powers show only "مؤشر التطور", with no victory conditions and no word about winning or a race. For the player, each path shows the value in 2000, now, the target, and a hold bar such as "صمدت 120 من 365 يومًا".
6. Subject states: a side panel for a subject (overlord, terms, autonomy bar, what raises and lowers it, the three ways to freedom with their reason when locked) and for an overlord (its subjects, release). On the map a subject keeps its own color and name, with a thin outline in the overlord's color and a small chain icon. When the player loses a war, the screen says: you are now a subject of X, these are the terms, this is how to become free. It is not a game over screen.

## U7 — One decision tree and government decisions
1. FocusTreeModal: all branches side by side on one canvas that can be dragged and zoomed. No tabs. Side buttons (السياسة، الاقتصاد، الجيش، العالم) move the camera there. Add a search box. Satellites become one area of the same canvas.
2. Locked decisions say exactly why, with the opening date (opensOn in ENGINE_API).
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
5. The stability warning opens once in the center, says why and what helps, and then stays as the red alert icon.

## U10 — Research window
Do this only when the research part of docs/ENGINE_API.md works (E9). Until then the icon stays locked with "قريبًا".
1. A large window like the tree: six categories, each line drawn left to right by year for reading ease inside an RTL window, with the slots at the top.
2. Each item shows year, days if started now, early (amber), on time (green) or late (blue) with a word and not only a color, its effect, and why it is locked.
3. Start and cancel use the real commands. A finished item gives a small notice and never pauses the game. An empty slot adds an alert icon to the menu strip.

## U11 - Developer panel (needs E13 on main)
1. A switch for the developer mode in the settings, off by default, and a clear «وضع المطور» mark while it is on or was used (`devUsed`).
2. A panel with the commands of E13 in groups: time, nation, army, war and land, finish and events, view. Show the Arabic reason of a refusal.
3. A list of the scenarios with one button each; the ones not ready show «قريبًا».
4. Time jumps show progress and a cancel button, and list the choices taken for the player.
5. A read only view of one AI nation: plan, last decisions, last war assessment.
Everything it needs is in the "Developer mode" section of docs/ENGINE_API.md. The panel uses commands only and never changes the world by itself.

---

## U12 - The Palestine panel (needs E14 on main)
Everything it needs is in the section "Palestine (E14)" of docs/ENGINE_API.md: gauges with their trend, the three ways with their conditions, what blocks you now, the most useful steps, the effect of each decision on the gauges, and a comparison with real dates.

# APPENDIX — Approved research table (49 items)
Each item needs the one before it in the same line. Format: name | year | days | effect. Years are approximate and effects are balance values.

## Artillery (12)
Line مضاد دروع:
- صواريخ موجهة بالسلك | 2000 | 150 | ضد الدبابات +10%
- صواريخ أطلق وانسَ | 2005 | 200 | ضد الدبابات +15%
- صواريخ تضرب من فوق | 2012 | 220 | ضد الدبابات +15%
- صواريخ بعيدة خارج خط النظر | 2020 | 260 | ضد الدبابات +15%، وتضرب قبل الاشتباك
Line دعم:
- مدفعية ذاتية الحركة حديثة | 2000 | 150 | هجوم المدفعية +10%
- قذائف موجهة بالأقمار | 2007 | 210 | هجوم المدفعية +12%
- راجمات دقيقة | 2010 | 220 | هجوم المدفعية +12%، وتضعف التحصين
- ربط المدفعية بالمسيّرات | 2018 | 240 | هجوم المدفعية +15%
Line مضاد طيران:
- صواريخ محمولة على الكتف | 2000 | 120 | ضد الطيران +10%
- دفاع قصير المدى متحرك | 2004 | 190 | ضد الطيران والمروحيات +12%
- دفاع متوسط المدى | 2010 | 230 | ضد الطيران +15%
- دفاع ضد المسيّرات | 2019 | 220 | ضد المسيّرات +25%

## Tanks (5)
- تحديث الدبابات القديمة | 2000 | 150 | جاهزية الدبابات القديمة +10%
- مناظير حرارية وتحكم بالنيران | 2003 | 200 | هجوم الدبابات +10%
- درع مركّب حديث | 2008 | 230 | دفاع الدبابات +12%
- حماية نشطة | 2015 | 260 | خسائر الدبابات من الصواريخ -20%
- الدبابة الوطنية الثانية | 2018 | 365 | تفتح تصميم دبابة ثانية

## Air (13)
Line جو-جو:
- صواريخ رادارية نشطة | 2000 | 180 | قتال جوي +10%
- رادار حديث متعدد الأهداف | 2006 | 230 | قتال جوي +12%
- مقاتلات الجيل 4.5 | 2010 | 270 | قتال جوي +15%
- مقاتلات شبح | 2016 | 400 | قتال جوي +25%، وصعب كشفها
Line جو-أرض:
- قنابل موجهة بالأقمار | 2000 | 160 | ضرب الأرض +10%
- قنابل صغيرة دقيقة | 2007 | 200 | ضرب الأرض +12%
- صواريخ من خارج مدى الدفاع | 2013 | 250 | ضرب الأرض +12%، وخسائر أقل
Line متعدد المهام:
- طائرات تبدّل مهمتها | 2000 | 200 | مهمتان لنفس الطائرة، كل وحدة بقوة 85%
- صواريخ مضادة للسفن | 2004 | 200 | تضرب السفن
- دمج أجهزة الاستشعار | 2014 | 260 | قوة كل مهمة 95%
Line نقل:
- رفع حمولة النقل | 2000 | 140 | حمولة +15%
- تزويد بالوقود في الجو | 2005 | 210 | مدى كل الطائرات +20%
- نقل استراتيجي ثقيل | 2011 | 240 | حمولة +25%، وتنقل المدرعات

## Helicopters (6)
Line نقل:
- مروحيات نقل متوسطة | 2000 | 140 | تنقل المشاة فوق الأنهار والجبال
- طيران ليلي ومنخفض | 2006 | 190 | خسائر النقل -20%
- مروحيات نقل ثقيلة | 2013 | 230 | تنقل المدفعية أيضًا
Line هجومية:
- مروحيات هجومية | 2000 | 160 | دعم المعارك +10%
- رادار وصواريخ أطلق وانسَ | 2005 | 220 | ضد الدبابات +15%
- العمل مع المسيّرات | 2015 | 240 | دعم المعارك +12%، وخسائر أقل

## Navy (5)
- صواريخ سفن حديثة | 2000 | 170 | هجوم السفن +10%
- حماية القوافل | 2004 | 180 | خسائر السفن التجارية -20%
- دفاع جوي للسفن | 2008 | 230 | حماية السفن من الطيران +15%
- كشف الغواصات | 2012 | 220 | ضد الغواصات +15%
- إنزال برمائي حديث | 2016 | 240 | هجوم الإنزال +15%

## Industry, health, electricity (8)
Line صناعة:
- خطوط إنتاج آلية | 2000 | 180 | كفاءة المصانع +5%
- تصنيع بالحاسب | 2008 | 230 | كفاءة المصانع +7%
- مصانع ذكية | 2018 | 280 | كفاءة المصانع +8%
Line صحة:
- مستشفيات ميدانية حديثة | 2002 | 170 | ترجع 10% من خسائر الجنود
- نظام صحي وطني | 2010 | 220 | استقرار +2، قوى بشرية +3%
Line كهرباء:
- محطات غاز عالية الكفاءة | 2000 | 180 | كهرباء +10%
- ربط شبكات الكهرباء | 2009 | 210 | ضرر قصف المحطات -20%
- طاقة شمسية كبيرة | 2017 | 240 | كهرباء +12%، واستهلاك نفط أقل

## Starting research
- USA, RUS, CHN start with all military items of the year 2000 done.
- TUR, EGY, IRN, IRQ start with some of them, matching the weapons they build in the game.
- GBR, FRA, DEU, JPN, ISR and PSE start with a few items each (src/data/research/start.json, decided by the user on 2026-12-25).
- SAU, ARE start with no weapon research. They catch up by buying licenses, transferred know-how, scholarships and universities.
