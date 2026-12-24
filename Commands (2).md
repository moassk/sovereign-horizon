# الأوامر المدمجة (51 أمرًا)

## طريقة الاستخدام

هذه نفس المهام الموجودة في التبويب الأول، لكن مدموجة في 51 أمرًا بدل 102. كل أمر يجمع من 2 إلى 5 مهام متقاربة.

1. **الأمر صفر لم يتغير.** إذا لم تنفّذه بعد، خذه من التبويب الأول ونفّذه أولًا. كل الأوامر هنا تعتمد على ملف القواعد الذي ينشئه.
2. **جلسة جديدة لكل أمر**، والصقه كما هو.
3. **الوكيل ينفّذ الأجزاء بالترتيب.** بعد كل جزء يشغّل البوابة، وإذا نجحت يسوّي commit باسم الجزء ثم ينتقل للجزء التالي. وإذا فشل أي جزء يتوقف فورًا ولا يبدأ ما بعده. هكذا تقدر ترجع لآخر جزء سليم.
4. **العب 60 ثانية بعد كل أمر** (وليس بعد كل جزء). آخر أمر في كل مرحلة فيه فحص بوابة المرحلة كاملًا.
5. **إذا توقف الوكيل في منتصف أمر:** افتح جلسة جديدة، والصق نفس الأمر، وأضف في أوله سطرًا مثل: `Parts 1 and 2 are already committed. Start from part 3.`
6. **إذا تعثّر جزء معيّن أكثر من مرة**، ارجع للتبويب الأول ونفّذ أمر تلك المهمة وحدها.

**التنفيذ على Claude Code السحابي:** افتح جلسة جديدة على مستودع `moassk/sovereign-horizon` والصق الأمر. الأمر FIX يضيف قاعدة الرفع على `main` لكل ما بعده. لو ما انقبل الرفع، يفتح طلب دمج (Pull request) وأنت تدمجه قبل الأمر التالي.

الأمر 2D يحمل جداول القوات داخله، فلا يحتاج أي ملفات منك.

**مؤجَّل حتى تصير اللعبة الأساسية ممتعة:** الأمر 4E (المحافظات)، والجزء P5.16 (نظام الفضل) من 5F، والجزء P5.20 (الأزمات) من 5K. نفّذ باقي أجزاء 5F وفحص المرحلة في 5K كالمعتاد.

**الترتيب من هنا:** FIX ثم KEYS ثم R2 ثم 3C ثم 4B2 ثم ART ثم 2D ثم 2G ثم 3C2 ثم BAL ثم COMB ثم 3D ثم 3D2 ثم 3D3 ثم 3E، وبعدها كالمعتاد. الأمر 4B2 موجود في قسم المرحلة 4 لكنه يُنفَّذ مبكرًا، لأنه يغيّر شكل الخريطة فقط، ويحتاج R2 قبله. القطع الصغيرة في 3D2 حلّت محل ملف المحافظات في 4E، فلا تنفّذ 4E إلا إذا أردت توسيع القطع خارج الشرق الأوسط لاحقًا. الأوامر الجديدة موجودة في هذا التبويب فقط.

**لم تُنفَّذ بعد:** 2D و2G. نفّذهما بعد 3C وقبل 3C2. الأمران 2E و2F دُمجا في 2D.

## المرحلة 1: شبكة الأمان (6 أوامر)

### 1A أداة اختبار التراجع (P1.1)

```text
SESSION 1A — Regression harness. Read docs/ROADMAP_RULES.md first and follow it.
This session has 1 part.

PART 1 — P1.1 Regression harness
Files: src/sim-core/__tests__/ (new test files), scripts/batch.ts
Do:
1. Determinism test: run the headless sim twice with the same seed and the same command list for 2 game years; assert identical world hash.
2. Save/load test: run 5 years straight vs run 2.5 years, serialize, deserialize, run 2.5 more; assert identical hash.
3. Make npm run sim:batch:10y write a JSON snapshot (per nation: GDP, inflation, debt, stability, army size; global: wars started, wars active, world tension per year, collapses). Commit it as the baseline.
4. Add a comparison mode that prints differences vs the baseline.
Baseline update: allowed (this creates it). Log it in docs/BASELINE_LOG.md.
Done when: the existing 56 tests plus the new ones pass; baseline JSON committed.

AFTER THE PART: run the GATE. If it passes, git commit with message "P1.1: regression harness". If anything fails, STOP and report.
End with the REPORT from the rules file.
```

### 1B العامل: الأخطاء والإيقاف والأوامر المؤكدة (P1.2 + P1.5 + P1.12a)

```text
SESSION 1B — Worker safety, pause lock, confirmed commands. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P1.2 Worker error safety
Files: src/worker/sim.worker.ts, src/ui/store.ts
Do: wrap the worker tick loop (stepDay and command handling) in try/catch. On error: pause the sim and post { type: "simError", message, stack } to the UI. The store shows a dismissible Arabic error banner and keeps the game paused.
Done when: a throw injected in stepDay (test or dev-only flag) pauses the game and shows the banner; the UI stays responsive.

PART 2 — P1.5 Start paused + worker pause lock
Files: src/worker/sim.worker.ts, src/ui/store.ts, src/ui/TopBar.tsx
Do: a new campaign starts paused. Clear Paused/Running indicator in the top bar (icon + text, not color alone; height stays 56px). Pause lock in the worker: news items and the peace conference each acquire a lock; while any lock is held the sim is paused; when the last lock is released, restore the previous speed.
Done when: new campaign starts paused; a news item pauses and closing it resumes at the previous speed; two stacked news items resume only after both close; height still 56px.

PART 3 — P1.12a Worker-confirmed commands
Files: src/worker/sim.worker.ts, src/ui/store.ts
Do: every command carries an id; the worker always replies { id, ok: true } or { id, ok: false, reason } with an Arabic i18n key as reason. Success toasts only after ok; rejections show the real reason. Remove all optimistic "done" toasts.
Done when: a rejected command shows its real error; no false "done"; a test covers the reply contract.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 1C نهاية الحملة والتوتر والحرب (P1.3 + P1.4 + P1.6 + P1.7)

```text
SESSION 1C — Campaign-ending rules, tension, official war. Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order.

PART 1 — P1.3 Remove AI victory as a campaign ender
Files: src/sim-core/victory.ts, src/sim-core/systems/victory.ts
Do: AI victory can no longer end the player's campaign. Keep the existing type/field so old saves load. Stop showing rival progress as a countdown. Do not add player victory conditions yet.
Baseline update: allowed. Log it.
Done when: an idle player survives the full 10-year batch; old saves load.

PART 2 — P1.4 Military defeat rules
Files: src/sim-core/actions.ts, src/sim-core/occupation.ts
Do: the player is defeated only when the capital falls OR 75% or more of the player's zones are lost. Losing a minor or expeditionary war never ends the campaign.
Done when: tests — minor war lost: no defeat; capital captured: defeat; 74% lost: no defeat; 75%: defeat.

PART 3 — P1.6 World tension starts at 6%
Files: src/sim-core/world.ts, src/data/scenario2000.ts
Do: change starting world tension from 26% to 6%. Nothing else.
Baseline update: allowed. Log the year-1 tension curve before/after.
Done when: batch shows no tension spike in year 1 above the old baseline.

PART 4 — P1.7 Attacks only during an official war
Files: src/sim-core/combat.ts, src/sim-core/theater.ts
Do: remove the shortcut that allows attacking when relations are below -40. Territory can be attacked only between nations at official war. A refused move returns a rejection reason through the command path.
Baseline update: allowed. Log it.
Done when: test — a hostile border crossing in peace is refused with a reason.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 1D الواجهة: المنزلقات والدبلوماسية ولوحة المفاتيح (P1.8 + P1.12b + P1.13)

```text
SESSION 1D — Sliders, diplomacy reasons, keyboard manager. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P1.8 Policy sliders charge once
Files: src/ui/EconomyPolicyTab.tsx
Do: while dragging show a preview only; send one command on pointer release (and keyboard commit). Political power is charged once per change.
Done when: a drag through 20 ticks costs 5 PP once, not 20 times.

PART 2 — P1.12b Diplomacy disabled reasons
Files: src/ui/DiplomacyTab.tsx
Do: every disabled diplomacy button shows why (Arabic tooltip or inline text). All diplomacy actions use the confirmed-command path.
Done when: each disabled button explains itself; no diplomacy success shows before the worker confirms.

PART 3 — P1.13 Central keyboard manager
Files: src/ui/keyboard.ts (new), src/ui/store.ts
Do: one global keyboard manager with register(key, handler, priority). Implement the Escape chain: confirm dialog, then wide modal, then clear selection, then pause/main menu. Ignore keys while typing in inputs. Later tasks register B, F1–F4 and click modifiers here.
Done when: Escape follows the chain; a unit test covers the order.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 1E الفرق ومجلس الأمن والمرتزقة + فحص المرحلة (P1.9 + P1.10 + P1.11)

```text
SESSION 1E — Division designer, UNSC, mercenaries, Phase 1 check. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts plus a phase check. Do them in order.

PART 1 — P1.9 Division designer fixes
Files: src/sim-core/divisions.ts, src/ui/MilitaryTab.tsx
Do: add a "New template" button. Editing a template affects only divisions created afterwards. On save enforce the 6% special-forces cap and check equipment and manpower; reject with a reason if not met.
Done when: test — editing a used template cannot convert existing divisions for free; over-cap template rejected.

PART 2 — P1.10 UN Security Council
Files: src/sim-core/unsc.ts, src/ui/UnscPanel.tsx (+ serialize.ts, hash.ts, SAVE_VERSION bump if a cooldown field is needed)
Do: a resolution costs political power and has a cooldown; show a vote preview of the 5 permanent members before submitting; remove the hard-coded Iran sanctions line.
Done when: a second resolution inside the cooldown is refused with a reason.

PART 3 — P1.11 Mercenaries
Files: src/sim-core/mercenaries.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump if a grace counter is needed)
Do: grace period (about 30 days) before disbanding at zero treasury; upkeep scaled to GDP; stays a cash-upkeep contract.
Baseline update: allowed. Log it.
Done when: hiring does not disband them the next day; test for the grace period.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.

PHASE 1 CHECK (only if all parts passed, no code changes): run the full GATE again and give me a manual checklist: new campaign starts paused at about 6% tension; top bar clean at 1080p; slider drag charges once; entering a hostile neighbor in peace is refused; a news item pauses and resumes; an injected worker error shows a banner without freezing; Escape chain works; batch matches the logged baseline.
End with one REPORT per part.
```

### 1F تحسينات مرئية مبكرة (P4.2 + P4.3 + P4.4 + P5.0)

```text
SESSION 1F — Early visual upgrade. Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order.

PART 1 — P4.2 Enemy armies stay visible at war
Files: src/map/TacticalMapOverlay.tsx
Do: enemy divisions of nations at war with the player stay visible regardless of which country is selected.
Done when: enemy divisions remain visible after clicking your own country.

PART 2 — P4.3 Live occupation recolor
Files: src/map/WorldMap.tsx, src/sim-core/diff.ts
Do: occupation and annexation recolor the map live, and back again when the front moves back.
Done when: capturing then losing a zone flips the color both ways.

PART 3 — P4.4 New unit icons
Files: src/map/unitSprites.tsx, src/map/TacticalMapOverlay.tsx
Do: replace the black squares (DivisionIconSvg) with counters in a HOI4-like palette: flag, unit-type symbol, organization and strength bars. Own and foreign ships clearly different by shape, not only color.
Done when: the black squares are gone; own vs foreign is readable without color.

PART 4 — P5.0 Bundle fonts locally
Files: src/assets/fonts/, the global font CSS file (create src/ui/fonts.css if none exists), package.json
Do: bundle IBM Plex Sans Arabic, Amiri and IBM Plex Mono as local files (the @fontsource npm packages are fine); remove any network font links; tabular numbers for the mono font.
Done when: fonts show with the network disabled; the build contains no remote font URL.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

## المرحلة 2: الإيقاع والتوازن (5 أوامر)

### 2A السرعات ودالة التوتر الموحّدة (P2.1 + P2.12)

```text
SESSION 2A — Game speeds and single tension adjuster. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P2.1 Re-time game speeds
Files: src/worker/sim.worker.ts, src/ui/store.ts
Do: real time per game day: 1x = 3 s, 2x = 2 s, 3x = 1 s, 4x = 0.5 s, 5x = 0.15 s. The sim result must not depend on speed.
Done when: a test measures ticks per second per speed within 10%; same seed gives the same hash at 1x and 5x.

PART 2 — P2.12 Single world-tension adjuster (in steps)
Files: src/sim-core/util.ts plus at most 2 caller files per step
Do: add adjustWorldTension(world, delta, reason) in util.ts. List every place that changes world tension directly. Migrate them 2 caller files per step. Run the GATE and commit after each step. Stop after 5 steps even if callers remain, and tell me how many remain.
Done when: migrated callers use the adjuster; the globe never lags a month behind; results unchanged vs baseline.

AFTER EACH PART (and each step of part 2): run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP and report.
End with one REPORT per part.
```

### 2B الاقتصاد: التضخم والتدفق النقدي والدين (P2.2 + P2.3)

```text
SESSION 2B — Inflation, cash flow, sovereign debt. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P2.2 Fix the inflation epidemic and certain collapses
Files: src/data/countries.ts, src/sim-core/economy.ts
Do: first fix starting data (inflation, debt, reserves) for the outliers, starting with Angola, Belarus, Ecuador and Iraq; only then adjust rules if still needed. Explain each data change.
Baseline update: allowed. Log before/after inflation and collapse numbers.
Done when: batch shows 10 or fewer nations above 12% inflation at day 0, year 5 and year 10; no nation collapses in more than 30% of runs. Report the worst 5 nations.

PART 2 — P2.3 Monthly cash flow and sovereign debt
Files: src/sim-core/economy.ts, src/sim-core/systems/economy.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump if new state is needed)
Do: the player (Saudi Arabia) starts with a sensible positive monthly flow. High debt has real consequences: rising interest, lower stability, credit refusal above a threshold.
Baseline update: allowed. Log it.
Done when: Saudi starts positive; a test shows high debt raises interest and lowers stability.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 2C قواعد الحرب (P2.4 + P2.5 + P2.9 + P2.10)

```text
SESSION 2C — War rules. Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order.

PART 1 — P2.4 War weariness and max war length
Files: src/sim-core/systems/war.ts, src/sim-core/peaceConference.ts
Do: war weariness grows with time and casualties and lowers stability. Low stability pushes toward negotiated peace (border zones, reparations, ceasefire). At 5 years an AI-only war gets an imposed ceasefire (fighting stops, lines freeze, a peace conference opens). A war involving the player gets a ceasefire offer the player may refuse at a heavy stability and world-tension cost. The player still signs any final treaty.
Baseline update: allowed. Log it.
Done when: batch shows no AI-only war longer than 5 years; tests for the imposed ceasefire and for the player refusing the offer.

PART 2 — P2.5 Expansion cost
Files: src/sim-core/occupation.ts, src/sim-core/deterrence.ts
Do: garrison need, administration cost, resistance and world tension rise with the total occupied territory (cost per zone grows).
Baseline update: allowed. Log it.
Done when: test — occupying a large neighbor costs more per zone than a small one.

PART 3 — P2.9 Fewer early wars
Files: src/sim-core/ai/tier1.ts, src/sim-core/diplomacyWar.ts
Do: the AI declares war only with enough world tension AND a valid casus belli.
Baseline update: allowed. Log wars started in year 1 before/after.
Done when: batch shows far fewer wars in year 1 than the original baseline.

PART 4 — P2.10 Justification time and new casus belli
Files: src/sim-core/diplomacyWar.ts, src/sim-core/unsc.ts
Do: reasonable justification time. New casus belli: target is a pariah under UN sanctions; unpaid loans; breached investments. Each shows its reason in Arabic.
Done when: each new casus belli has its own test.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 2D قوات عام 2000 للدول التسع (P2.11)

```text
SESSION 2D — Real year-2000 forces, 9 nations. Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order. It may edit more than 3 files.

PART 1 — Data file
Files: docs/data/FORCES_2000.md (new)
Do: save the two tables below exactly as given, with this note: "Values are ready-for-service numbers at game start (total holdings x readiness). keep = keep the current game value. Marked * = estimate."

Table A — equipment
| Nation | armor | artillery | warships | fighters | casBombers | transportPlanes |
|---|---|---|---|---|---|---|
| USA | 6800* | 5200 | 165 | 1600* | 440* | 580 |
| RUS | 8700* | 8000* | 60* | 660* | 440* | 190* |
| CHN | 5300 | 11800 | 110 | 800 | 350 | 100 |
| SAU | 680 | 370 | 10 | 220 | 76 | 32 |
| ARE | 265 | keep | 7 | 31 | 26* | keep |
| EGY | 2900 | 920 | 15 | 315* | 90* | keep |
| TUR | 2900 | 1230* | 36* | 255* | 95* | keep |
| IRN | 965 | 2380 | 13 | 94* | 67* | keep |
| IRQ | 1100 | 1050 | 0 | 90 | 68 | 6 |

Table B — standing divisions on 1 January 2000
| Nation | armoured | infantry | starting strength % |
|---|---|---|---|
| USA | 6 | 7 | 95 |
| RUS | 5 | 23 | 60 |
| CHN | 5 | 23 | 75 |
| SAU | 2 | 4 | 85 |
| ARE | 1 | 2 | 85 |
| EGY | 4 | 8 | 80 |
| TUR | 6 | 12 | 85 |
| IRN | 4 | 13 | 75 |
| IRQ | 6 | 17 | 60 |

PART 2 — Equipment
Files: src/sim-core/equipment.ts (CORE_EQUIPMENT_2000), related tests
Do: apply Table A. infantryGear, supportGear and transportShips keep their current values, except IRQ transportShips = 0. For FRA, GBR, DEU, IND and ISR multiply armor, artillery, warships, fighters, casBombers and transportPlanes by 0.8 so they stay on the same scale. Iraq starts with no fleet.
Baseline update: allowed. Log it.
Done when: a test reads every value of Table A back from a new world.

PART 3 — Divisions
Files: src/sim-core/divisions.ts (initializeDivisionsForWorld), related tests
Do: today every tier-1 nation starts with the same 4 infantry + 2 armoured units. Use Table B for these 9 nations; all others keep the current rule. Spread the divisions over the nation's zones, hostile borders first, never all in the capital. Manpower must stay within the nation's pool.
Baseline update: allowed. Log it. Report how money, inflation and wars changed for the 9 nations. If any of them goes bankrupt or collapses in year 1, STOP and report.
Done when: a test reads Table B back from a new world, and no nation has all its divisions in one zone.

PART 4 — Airbase capacity
Files: src/sim-core/air.ts (getAirbaseCapacity), related tests
Do: today every large nation starts with 3 airbases = 180 aircraft, so the USA cannot use most of its air force. Add a fixed national allowance on top of the current formula: USA +1860, RUS +920, CHN +970, SAU +120, EGY +230, TUR +170; ARE, IRN, IRQ and all others +0. Keep it as a constant table in code, not in the save file. Do not change the number of airbase buildings, their limit of 10, or their combat bonus. New airbases still add 60 each.
Baseline update: allowed. Log it.
Done when: a test shows that each of the 9 nations can assign all its starting fighters and casBombers, and still cannot go over its capacity.

AFTER EACH PART: run the GATE. If it passes, git commit with message "P2.11.<part>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### 2G الجيوش والاحتلال + فحص المرحلة (P2.6 + P2.7 + P2.8)

```text
SESSION 2G — AI army caps, occupation, liberation, Phase 2 check. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts plus a phase check. Do them in order. (All P2.11 sessions must be done first.)

PART 1 — P2.6 Cap AI armies
Files: src/sim-core/systems/military.ts, src/sim-core/ai/tier1.ts
Do: an AI nation cannot grow its army beyond what its treasury upkeep, equipment stock and manpower allow. Compute an upkeep ceiling per nation.
Baseline update: allowed. Log it.
Done when: batch shows no AI army above its upkeep ceiling in any year.

PART 2 — P2.7 No permanent erasure
Files: src/sim-core/occupation.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump if new state is needed)
Do: a nation occupied for a long time keeps a dormant identity; resistance can grow into a rebellion, or a third party can liberate it.
Baseline update: allowed. Log it.
Done when: a seeded test shows a nation held 10 years regaining independence.

PART 3 — P2.8 Third power takes an occupied nation
Files: src/sim-core/ai/tier1.ts, src/sim-core/occupation.ts
Do: when a third power captures an occupied nation, it decides: liberate it as a puppet, or negotiate (return or share), based on relations and interests.
Done when: both outcomes occur in a seeded test.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.

PHASE 2 CHECK (only if all parts passed, no code changes): run the full GATE again and report: nations above 12% inflation at day 0, year 5 and year 10; nations collapsing in more than 30% of runs; longest AI-only war (must be 5 years or less); any AI army above its upkeep ceiling; wars in year 1 vs the original baseline. Then remind me to play one Saudi year and judge the pace.
End with one REPORT per part.
```

## المرحلة 3: محرك الحرب (12 أمرًا)

### 3A الجو والبحرية والإنزال المظلي (P3.1 + P3.2 + P3.3)

```text
SESSION 3A — Air wings, fleets, airdrop. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P3.1 Air wings from the interface
Files: src/sim-core/air.ts, src/ui/MilitaryTab.tsx
Do: assign an air wing to a mission and recall it (recallAirMission) from the Military tab, without needing an existing map icon. Use confirmed commands.
Known issue: in assignAirMission (src/sim-core/air.ts) both branches of each mission ternary are identical; check the intended rule.
Done when: assign then recall works in the game; test for recall.

PART 2 — P3.2 Fleets
Files: src/sim-core/naval.ts, src/ui/MilitaryTab.tsx
Do: create a fleet and move it between sea zones (deployFleet) from the interface.
Known issue: weeklyNavalTick (src/sim-core/naval.ts) passes a hard-coded 'mena' region to primarySeaZoneForCountry.
Done when: a new fleet appears and can change sea zone; test for deployFleet.

PART 3 — P3.3 Paratrooper airdrop
Files: src/sim-core/divisions.ts, src/map/TacticalMapOverlay.tsx
Do: an airdrop button for paratrooper divisions; show its conditions (air superiority, range, organization) and why it is disabled when not met.
Done when: airdrop executes when conditions are met and is refused with a reason otherwise.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 3B الجبهات وحذف الأنظمة القديمة (P3.4 + P3.5 + P3.6)

```text
SESSION 3B — Peacetime fronts and legacy removal. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P3.4 Draw a front before war
Files: src/ui/ArmyBar.tsx, src/sim-core/theater.ts
Do: allow drawing a front line on any neighbor border in peacetime (defensive posture; no crossing until war).
Done when: a front can be set on any bordering country in peace.

PART 2 — P3.5 Hide legacy force UI
Files: src/ui/MilitaryTab.tsx, src/ui/ArmyBar.tsx
Do: hide the 6 legacy force packages and the old theater commanders from the UI. Do NOT touch the engine in this part.
Done when: the interface shows only divisions and generals.

PART 3 — P3.6 Remove legacy force and auto-front code
Files: src/sim-core/systems/war.ts, src/sim-core/serialize.ts, src/sim-core/hash.ts
Do: remove the legacy force-package and auto-front code. Bump SAVE_VERSION. Old saves either load (ignoring the old fields) or show the Arabic legacy-save message.
Baseline update: allowed. Log it.
Done when: no code reads the old fields (grep proof in the report); an old save loads or shows the message, never crashes.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### FIX قواعد السحابة وخللا القتال (الأول)

```text
SESSION FIX — Cloud work rules and two combat bugs. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order. Start from the latest origin/main and run npm ci first.

PART 1 — Cloud rules (documentation only)
Files: docs/ROADMAP_RULES.md
Do: under "How a task runs" add rule 8: "Cloud sessions: the executor is Claude Code on the web. Before editing run git fetch origin and build on the latest origin/main. Run npm ci if node_modules is missing. Rule 7 means: git push origin HEAD:main. Never force push. If the push is refused, push your own branch, open a pull request into main, and tell the user in Arabic to merge it before the next session."
Done when: the rule is in the file.

PART 2 — Two combat bugs
Files: src/sim-core/combat.ts, src/sim-core/__tests__/battleFlags.test.ts (new)
Bug A: a division that is defending in an active battle still gets the stationary organization recovery every day. It must get none while it defends in a battle.
Bug B: an ordinary land attacker keeps moveProgress at 100 while it fights, so from the second day it is flagged as an airdrop. A division already listed in an existing battle for that zone and attacker is not a new airdrop. A real airdrop must keep its flag.
Do: fix both with the smallest change. Add 3 tests: a defender in battle does not recover; an ordinary attacker is not flagged as airdrop on day 2; a real airdrop stays flagged.
Done when: the 3 tests pass and the first two fail on the old code.

AFTER EACH PART: run the GATE. If it passes, git commit with message "FIX.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: push to main as rule 8 says. End with one REPORT per part.
```

### KEYS زر المسافة و Esc

```text
SESSION KEYS — Space and Escape. Read docs/ROADMAP_RULES.md first and follow it.
This session has 1 part. UI only: the simulation must not change.

PART 1 — Space always pauses, one Escape handler
Files: src/App.tsx, src/ui/TopBar.tsx, src/ui/store.ts
Known problem: in App.tsx, Space does nothing for the game when a button has focus, so it presses that button again instead of pausing. Escape is handled by the chain registerStoreEscapeChain in store.ts and also by separate keydown listeners in App.tsx and TopBar.tsx.
Do: while playing, Space toggles pause even when a button has focus, and it must not also click that button (handle keydown and keyup). Typing in inputs, selects and text areas is unchanged, and Enter still presses a focused button. Keep the store chain as the only Escape logic: remove the Escape branch in App.tsx, and make the TopBar popovers close through keyboardManager, one layer per press.
Done when: after clicking any button, Space pauses and resumes; each Escape press closes one layer; tests cover both; the batch is identical.

AFTER THE PART: run the GATE. If it passes, git commit with message "KEYS.1: space and escape". If anything fails, STOP and report.
FINAL STEP: push to main as rule 8 says. End with one REPORT.
```

### R2 تحديث القواعد وإصلاح الحكّام (قبل 3C)

```text
SESSION R2 — Rules update and leader data. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order. It may edit more than 3 files.

PART 1 — Update docs/ROADMAP_RULES.md (documentation only)
In "Confirmed design decisions", replace the "Provinces" line with the first line below, and add the others:
- Map tiles: strategic zones are split into small tiles. Divisions move tile by tile along a path; ships do the same on sea tiles. The Middle East and its seas come first; everywhere else one zone = one tile, so one engine serves the whole world. A zone belongs to whoever holds its main-city tile and more than half of its tiles.
- Flanking: attacking from 2 directions gives +15%, from 3 +30%, from 4 or more, or a full encirclement, +60%. The bonus is cancelled if the defender has more than twice the attackers' strength. An encircled division cannot retreat or reinforce; when its organization runs out it surrenders and is lost.
- Entrenchment: a division that stands still gains +2% defense per day, up to 30%. Enemy air superiority halves it, stronger enemy artillery halves it again, and encirclement removes it.
- Planning: a front with an attack plan gains +2% attack per day of preparation, up to 20%, and loses 4% per day while attacking. Manual orders are always allowed.
- Retreat shock: a division beaten in 3 days or less retreats disorganized and recovers no organization for 3 days.
- News arrives as a small newspaper icon at the top with a counter; it never opens by itself and never pauses. Only news that needs the player's decision opens and holds the pause lock. (Update the "Pause lock" line to match.)
- Selecting a country keeps its own color and adds only a gold border #D4A13E. Occupied land shows the occupier's color with diagonal stripes.
- Decision tree: about 12-15 clear nodes per nation, except Saudi Arabia, which gets a large HOI4-style tree of about 46 nodes tied to historical events.
- Resources come from 4 sources: own land, occupied land (gradually, and only while guarded), buying with cash, or pledging a company or factory to another country for the contract term. Each country's needs differ by its industry, army, population and climate, and prices follow supply and demand.
- The player can also rent foreign companies or factories that work for him.
- Weapon classes: artillery 3 (anti-tank, support, anti-air); helicopters 2 (attack, transport); aircraft 4 (air-to-air, air-to-ground, multirole that can carry anti-ship missiles, transport); a simple navy with no ship designer. One national tank; a second one unlocks later through research.
- Map zoom has 3 levels: far = capitals and cities, no units; middle = small counters; near = unit models.
- Political parties are postponed. Satellites stay light.

PART 2 — Leader data
Files: src/data/content-packs/nations/{sau,irn,tur,rus,chn}.ts (+ related tests)
Do: "leaders" must hold one ruler per period: the king in SAU, the Supreme Leader in IRN, the head of state in RUS and CHN, the chief executive in TUR (prime minister until 2014, then president). Move crown princes and other office holders to "ministers". In CHN, "PLARF" (chn_li_shangfu_ref) is a force, not a person: replace it with a real commander or remove it. In SAU, the frigate class in service in 2000 is Al Madinah (F2000S), not Al Riyadh (F3000S).
Baseline update: allowed (leader bonuses may shift the numbers). Log it.
Done when: a test shows each of the 5 nations resolves the expected ruler in 2000, 2010 and 2020. Old saves still load.

AFTER EACH PART: run the GATE. If it passes, git commit with message "R2.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### 3C حياة الفرقة والخسائر (P3.7a + P3.7b + P3.7c + P3.8)

```text
SESSION 3C — Division lifecycle and real casualties. Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order.

PART 1 — P3.7a Destroy encircled or zero-strength divisions
Files: src/sim-core/divisions.ts
Do: a division encircled (no supply path) for N days, or at zero strength, is destroyed; its remaining equipment is lost.
Done when: test — an encircled division is destroyed after N days.

PART 2 — P3.7b Reinforcement
Files: src/sim-core/divisions.ts, src/sim-core/manpower.ts
Do: damaged divisions reinforce over time from the national manpower pool and equipment stockpile; nothing is free.
Done when: test — reinforcement deducts exactly from both pools.

PART 3 — P3.7c Supply for standing divisions
Files: src/sim-core/divisions.ts
Do: supply updates every day for all divisions, including those not moving or fighting.
Done when: test — a standing division cut from supply loses organization over time.

PART 4 — P3.8 Real casualties
Files: src/sim-core/combat.ts, src/sim-core/manpower.ts
Do: battle losses are deducted from manpower and equipment pools and recorded as numbers per war.
Done when: test — war casualty totals match the pool reductions.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 3C2 التطويق والتحصّن وخطة الهجوم

```text
SESSION 3C2 — Flanking, entrenchment, planning. Read docs/ROADMAP_RULES.md first and follow it. (Session 3C must have passed.)
This session has 3 parts. Do them in order. Use the exact numbers in the rules file.

PART 1 — Flanking and surrender
Files: src/sim-core/combat.ts, src/sim-core/divisions.ts
Do: count the distinct neighboring zones the attackers come from and apply the Flanking rule. Encircled divisions cannot retreat or reinforce, and surrender when their organization runs out.
Baseline update: allowed. Log it.
Done when: tests — 1, 2, 3 and 4 directions give rising bonuses; a defender with more than twice the strength cancels them; an encircled division surrenders.

PART 2 — Entrenchment and retreat shock
Files: src/sim-core/combat.ts, src/sim-core/divisions.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: apply the Entrenchment and Retreat shock rules.
Baseline update: allowed. Log it.
Done when: tests — entrenchment grows while standing, resets on moving, and falls with air superiority, artillery and encirclement; a quick defeat stops recovery for 3 days.

PART 3 — Attack planning
Files: src/sim-core/theater.ts, src/sim-core/combat.ts, src/ui/ArmyBar.tsx (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: apply the Planning rule. Show the current planning bonus on the general's card.
Baseline update: allowed. Log it.
Done when: test — a prepared front attacks better than an unprepared one; manual orders still work at any time.

AFTER EACH PART: run the GATE. If it passes, git commit with message "3C2.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### BAL توازن الدبابات وأسعار السلاح (يُنفَّذ بعد 3C2)

```text
SESSION BAL — Tank role and weapon prices. Read docs/ROADMAP_RULES.md first and follow it. (Session 3C2 must have passed.)
This session has 3 parts. Do them in order.
Background: battalion stats were compared with a modern Hearts of Iron IV mod. Attack values are already close, so keep them. Do NOT copy the mod's organization (armor 22, artillery 5): battles here remove a set number of organization points per day, so low values make divisions collapse. Keep armor organization 30 and artillery 15.
Two combat bugs were fixed before this session: every land attack was marked as an airdrop from its second day, and defenders recovered 1.5 organization per day while fighting. Both are covered by src/sim-core/__tests__/battleFlags.test.ts; if that file is missing, STOP and report, because Part 2 cannot work without the fix. Known problem after the fix: an all-armor division (9 battalions) attacking 9 infantry battalions on plains still loses on day 6. The "defense" stat is only used when defending, so raising it does not help tanks attack.

PART 1 — Armor defense
Files: src/sim-core/divisions.ts (BATTALION_DEFS), related tests
Do: armor defense 16 -> 24. Change nothing else in the table.
Baseline update: allowed. Log it.
Done when: a test shows 9 infantry battalions attacking 9 armor battalions on plains no longer win at full strength.

PART 2 — Breakthrough for attacking armor
Files: src/sim-core/combat.ts, src/sim-core/divisions.ts (+ types.ts), related tests
Do: an attacking division loses less organization according to its share of armor battalions: loss x (1 - 0.6 x armorShare). Full effect on plains, desert and coastal; half effect in urban; none in mountains, in amphibious landings or in airdrops. No effect when defending. Compute it from the division's battalions; do not add state to the save. Keep the 0.6 as one named constant. Show it in the division designer as "اختراق".
Baseline update: allowed. Log it.
Done when: tests — at equal supply, without generals, air support, entrenchment or an attack plan, 9 armor attacking 9 infantry wins (expected around day 12) on plains and in desert, and loses in urban and mountains; one standard armored brigade does not beat one standard infantry division alone, so numbers and support still matter.

PART 3 — Purchase prices
Files: src/sim-core/equipment.ts (EQUIPMENT_DEFS), related tests
Do: unitTreasuryCostB: armor 0.015 -> 0.008, artillery 0.011 -> 0.006, warships 0.45 -> 0.60. Keep fighters 0.085, casBombers 0.075, transportPlanes 0.09 and the rest. One fighter then costs about 11 tanks and one warship 75.
Baseline update: allowed. Log it.
Done when: a test reads the new prices; the purchase screen shows them.

In the report, list for the batch: wars started, wars won by the attacker and average war length, before and after. If any nation collapses that did not collapse before, STOP and report.
AFTER EACH PART: run the GATE. If it passes, git commit with message "BAL.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### COMB عرض الجبهة وتوازن الهجوم (بعد BAL)

```text
SESSION COMB — Frontline width and attack balance. Read docs/ROADMAP_RULES.md first and follow it. (Session BAL must have passed.) Also read docs/HOI4_COMBAT.md as background.
This session has 3 parts. Do them in order. The numbers here are first estimates; keep each as a named constant.

PART 1 — Battle metrics
Files: scripts/batch.ts, src/sim-core/combat.ts
Do: the batch reports the number of land battles and the attacker win rate. The simulation must not change. If the AI-only batch has zero land battles, add a seeded test war that measures both.
Done when: the report shows the two numbers.

PART 2 — Frontline width
Files: src/sim-core/combat.ts, related tests
Do: in one battle the defender fights with at most 4 divisions; the attacker with at most 4, plus 2 for each extra attack direction. The others wait in reserve, lose no organization, and replace divisions that drop out. The AI follows the same rule.
Baseline update: allowed. Log it.
Done when: tests — 10 divisions in one zone do not all fight at once; a second direction lets more attackers in.

PART 3 — Defense ratio and capital garrison
Files: src/sim-core/combat.ts, src/sim-core/divisions.ts, related tests
Do: (a) a standard infantry division on plains now defends about 1.8 times as strongly as it attacks; bring it to about 1.25. (b) The AI and the start setup keep part of the army in the capital and place the rest in border zones.
Baseline update: allowed. Log it.
Done when: tests — one infantry division still does not beat one equal infantry division; the BAL tests still pass (if not, STOP and report); a neighbor nation at war has divisions on the border.

AFTER EACH PART: run the GATE. If it passes, git commit with message "COMB.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: push to main as rule 8 says. End with one REPORT per part.
```

### 3D الفرق العالقة وصفات الجنرالات (P3.9 + P3.10)

```text
SESSION 3D — Stranded divisions and general traits. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P3.9 No stranded divisions
Files: src/sim-core/theater.ts, src/sim-core/divisions.ts
Do: divisions assigned to a front that are far from it move back; none sit idle outside their front for more than N days.
Done when: test war — no division idle outside the front for more than N days.

PART 2 — P3.10 General traits in combat
Files: src/sim-core/generals.ts, src/sim-core/combat.ts, src/map/unitSprites.tsx
Do: traits (speed, hard attack, supply reduction) change combat and movement numbers; portraits match their traits.
Known issue: getGeneralPortraitSrc (src/map/unitSprites.tsx) checks 'logistics_wizard' and 'panzer_leader', but the engine uses 'logisticsWizard' and 'armorExpert'.
Done when: test — the same battle with and without a trait gives a different result.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 3D2 القطع الصغيرة في البر (الشرق الأوسط)

```text
SESSION 3D2 — Land tiles, Middle East. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order. It may edit more than 3 files; list every file in the report.

PART 1 — Tile data
Files: scripts/build-tiles.mjs (new), src/data/generated/tiles.json (new), src/data/tiles.ts (new)
Do: an offline, deterministic script that splits each strategic zone of SAU, IRQ, IRN, ARE, KWT, QAT, BHR, OMN, YEM, JOR, SYR, ISR, PSE, LBN, EGY and TUR into small tiles, using the bundled world-atlas 50m borders. Large zones get 4–8 tiles, small countries 1–3; the walk from the Eastern Province to Riyadh must take 3–4 tiles. Each tile stores: id, parent zone, polygon, center inside the polygon, terrain, neighbors, main-city flag, and which neighbors lie across a major river (from public/data/rivers.geojson). Every other zone in the world gets exactly one tile.
Done when: tests — neighbors are symmetric; no tile is isolated from its country; every zone has one main-city tile; no center lies outside its country.

PART 2 — Tile movement and combat
Files: src/sim-core/theater.ts, src/sim-core/combat.ts, src/sim-core/divisions.ts, src/sim-core/types.ts, src/sim-core/diff.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: a division has a tile and a path. It moves one tile at a time; low supply and hard terrain slow it. Battles happen on tiles, and a captured tile changes owner at once. The Flanking rule now counts neighboring tiles. Zone ownership follows the Map tiles rule; supply, construction, occupation and peace talks keep working on zones. Front lines spread over border tiles. AI orders to a zone become a path to its main-city tile.
Baseline update: allowed. Log it.
Done when: tests — Eastern Province to Riyadh takes 3–4 steps; a zone flips only under the ownership rule; determinism and save/load pass; the 10-year batch takes at most twice the old time.

PART 3 — Tiles on the map
Files: src/map/WorldMap.tsx, src/map/TacticalMapOverlay.tsx
Do: thin tile borders at middle and near zoom, thicker zone borders, thick country borders. Click a tile to send the selected divisions; show the path as an arrow with progress. Captured tiles recolor at once, with diagonal stripes while they are only occupied. Remove the fake "province-lines" layer.
Done when: a division visibly walks tile by tile, and the map stays smooth during a war.

AFTER EACH PART: run the GATE. If it passes, git commit with message "3D2.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### 3D3 القطع الصغيرة في البحر

```text
SESSION 3D3 — Sea tiles. Read docs/ROADMAP_RULES.md first and follow it. (Session 3D2 must have passed.)
This session has 2 parts. Do them in order. It may edit more than 3 files.

PART 1 — Sea tiles and ship movement
Files: scripts/build-tiles.mjs, src/data/generated/tiles.json, src/sim-core/naval.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: split the Arabian Gulf, Strait of Hormuz, Red Sea, Bab el-Mandeb and the eastern Mediterranean into sea tiles; other seas stay one tile each. Fleets, troop transports and trade convoys move tile by tile along a path. Naval battles and convoy raids happen on a tile. Naval supremacy is still reported per sea zone.
Baseline update: allowed. Log it.
Done when: tests — a fleet crosses the Gulf in several steps; a hostile fleet on a convoy's path can raid it; Hormuz can be blocked.

PART 2 — Sea tiles on the map
Files: src/map/WorldMap.tsx, src/map/TacticalMapOverlay.tsx
Do: show sea-tile borders and convoy routes in the navy lens (F2). Own, allied and enemy ships differ by shape and color. Ships never appear on land.
Done when: clicking a sea tile moves the selected fleet there, step by step.

AFTER EACH PART: run the GATE. If it passes, git commit with message "3D3.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### 3E الذكاء الاصطناعي بنفس قواعدك (P3.11 + P3.12 + P3.13)

```text
SESSION 3E — AI uses the same war engine and rules. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P3.11 AI moves and trains divisions
Files: src/sim-core/ai/tier1.ts, src/sim-core/divisions.ts
Do: the AI trains divisions within its caps, assigns them to fronts, holds lines and attacks with the same division system and tiles as the player. It always covers its hostile borders, keeps about 20% of its divisions in reserve behind the front to close breakthroughs, tries to flank and encircle, and attacks when it has the advantage instead of standing still.
Baseline update: allowed. Log it.
Done when: batch shows AI armies moving during wars; tests — no hostile border is left empty while divisions are available, and a breakthrough is met by the reserve.

PART 2 — P3.12 AI builds and uses navy, air and mercenaries
Files: src/sim-core/ai/tier1.ts, src/sim-core/construction.ts
Do: the AI builds structures and uses navy, air wings and mercenaries under exactly the same rules and costs as the player.
Baseline update: allowed. Log it.
Done when: batch shows the AI using all three.

PART 3 — P3.13 AI follows casus belli and sanctions rules
Files: src/sim-core/ai/tier1.ts, src/sim-core/diplomacyWar.ts
Do: the AI goes through the same casus belli, justification and sanctions checks as the player.
Done when: batch shows no free wars (every AI war has a recorded casus belli).

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 3F مؤتمر السلام والخلافة والأخبار (P3.14 + P3.19)

```text
SESSION 3F — Peace conference, succession, news queue. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P3.14 Peace conference
Files: src/sim-core/peaceConference.ts, src/ui/PeaceConferenceModal.tsx
Do: "Pass turn" runs the AI demands; nothing is auto-closed or auto-puppeted; the player always signs the final treaty. Uses the pause lock.
Done when: test — the conference cannot close without the player's signature.

PART 2 — P3.19 Leader traits on succession + news queue
Files: src/sim-core/succession.ts, src/ui/NewspaperModal.tsx, src/ui/store.ts
Do: on succession, replace the old leader's traits instead of stacking. News items are queued and shown one after another; none are lost.
Done when: test — traits do not stack; several news on one day all appear.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 3G الأقمار والدبابة الوطنية والقوافل وحرب الظل (P3.15 + P3.16 + P3.17 + P3.18)

```text
SESSION 3G — Satellites, national tank, convoys, shadow war. Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order.

PART 1 — P3.15 Satellites and ignored modifiers
Files: src/sim-core/systems/focus.ts, src/data/content-packs/nations/*.ts (only the satellite entries)
Do: open the 3 satellites in the 9 nations' trees. Apply 5 of the 6 ignored modifiers: defense cost, procurement cost, cohesion, intelligence, command. Leave research speed for later (P5.13).
Done when: each modifier changes a number the interface shows (a test per modifier).

PART 2 — P3.16 National tank
Files: src/sim-core/equipment.ts, src/sim-core/tradeInfluence.ts, src/ui/TankCustomizerModal.tsx, src/ui/InfluenceMarketModal.tsx
Do: design cost drives production cost; L3 export pays the treasury; the export button checks sanctions and refuses sanctioned parts with a reason.
Known issue: canListL3 in src/ui/InfluenceMarketModal.tsx contains a literal "&& false" that bypasses sanctions.
Done when: export raises cash; sanctioned parts are refused.

PART 3 — P3.17 Convoy raiding
Files: src/sim-core/naval.ts, src/sim-core/strategicResources.ts
Do: sunk convoys reduce resource imports for the target.
Done when: test — sinking convoys visibly cuts imports.

PART 4 — P3.18 Shadow war attribution
Files: src/sim-core/shadowWar.ts, src/sim-core/causality.ts
Do: when an operation is unattributed, the victim's log hides the true actor (a false flag shows the fake actor). Fix the attribution preview.
Done when: test — a false-flag actor is not shown to the victim.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 3H شروط الفوز + فحص المرحلة (P3.20 + P3.21)

```text
SESSION 3H — Player victory conditions, Phase 3 check. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts plus a phase check. Do them in order.

PART 1 — P3.20 Player victory conditions (engine)
Files: src/sim-core/victory.ts, src/sim-core/serialize.ts, src/sim-core/hash.ts
Do: implement the 3 victory paths from the rules file (economic, regional leadership, security). Reaching any one records a victory; the player may keep playing. Track progress of each path. AI progress is stored as an indicator only and never ends the campaign. Bump SAVE_VERSION.
Done when: a seeded test triggers each path; the campaign continues after victory.

PART 2 — P3.21 Victory UI and rival indicator
Files: src/ui/VictoryPanel.tsx (new), src/ui/store.ts
Do: a panel with progress on the 3 player paths, a victory announcement with a "continue playing" button, and a rival development indicator (not a countdown). Arabic RTL.
Done when: the panel numbers match the engine; the victory screen lets the game continue.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.

PHASE 3 CHECK (only if all parts passed, no code changes): run the full GATE again and give me a manual checklist: draw a front on a neighbor border before war; declare war with a valid casus belli; manual orders plus air, naval and airdrop commands; watch the AI defend and build within budget; finish a multi-turn peace conference; check the victory panel. (Terrain is tested in Phase 4.)
End with one REPORT per part.
```

## المرحلة 4: الخريطة والضباب (7 أوامر)

### 4A إحداثيات الدول وجيوش العدو والتلوين (P4.1 + P4.2 + P4.3)

```text
SESSION 4A — Coordinates, enemy visibility, live recolor. Skip any part already committed in session 1F (P4.2, P4.3). Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P4.1 Fix non-core nation coordinates
Files: src/sim-core/theater.ts, src/map/worldGeoJson.ts
Do: place armies and battles of non-core nations using real country label anchors (a point inside the country polygon), not raw centroids.
Done when: no army or battle appears in an ocean or the wrong country (test over all nations).

PART 2 — P4.2 Enemy armies stay visible at war
Files: src/map/TacticalMapOverlay.tsx
Do: enemy divisions of nations at war with the player stay visible regardless of which country is selected.
Done when: enemy divisions remain visible after clicking your own country.

PART 3 — P4.3 Live occupation recolor
Files: src/map/WorldMap.tsx, src/sim-core/diff.ts
Do: occupation and annexation recolor the map live, and back again when the front moves back.
Done when: capturing then losing a zone flips the color both ways.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 4B الأيقونات والعلامات (P4.4 + P4.5)

```text
SESSION 4B — Unit icons, markers. Skip any part already committed in session 1F (P4.4). Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P4.4 New unit icons
Files: src/map/unitSprites.tsx, src/map/TacticalMapOverlay.tsx
Do: replace the black squares (DivisionIconSvg) with counters in a HOI4-like palette: flag, unit-type symbol, organization and strength bars. Own and foreign ships clearly different by shape, not only color.
Done when: the black squares are gone; own vs foreign is readable without color.

PART 2 — P4.5 Cleaner city and region markers
Files: src/map/WorldMap.tsx
Do: flat, clean city and region markers (no 3D-looking icons); unit badges must not cover the player's country name.
Done when: country labels stay readable at default zoom.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 4B2 دقة الخريطة والزوم والمدن والتمرير المستمر (يُنفَّذ بعد 3C)

```text
SESSION 4B2 — Map detail, zoom levels, cities, world wrap. Read docs/ROADMAP_RULES.md first and follow it. (Session R2 must have passed.)
This session has 5 parts. Do them in order. UI only: the simulation must not change.

PART 1 — Sharper borders
Files: src/map/worldGeoJson.ts
Do: load world-atlas countries-50m instead of countries-110m for display, so Europe has its real shape. Keep the adjacency data and country indices as they are; new small territories that match no country stay neutral.
Done when: Europe, the Gulf and Greece look right; the date-line fix still holds; the batch is identical.

PART 2 — Three zoom levels
Files: src/map/TacticalMapOverlay.tsx, src/map/MapLabelsCanvas.tsx
Do: apply the Map zoom rule. Counters are smaller, never cover a neighboring country at default zoom, and nearby stacks merge into one with a number.
Done when: at full zoom-out no unit shows; at default zoom Saudi counters no longer cover Egypt or Iraq.

PART 3 — Cities and selected country
Files: src/map/WorldMap.tsx
Do: big cities (Riyadh, Jeddah, Cairo, Baghdad, Tehran) get larger, denser building clusters than small towns; no square blocks. The selected country keeps its own color and gets only a gold border #D4A13E, never light blue. Add the clouds toggle if it is missing.
Done when: Riyadh is clearly larger than Tabuk; no selected country can be mistaken for water.

PART 4 — Lighter unit art
Files: public/assets/units/*.png, src/map/unitSprites.tsx
Do: convert the 4 PNG files (2048 px, about 21 MB in total) to transparent WebP at 256 px and update the paths. Leave the existing .webp files alone.
Done when: the 4 files total under 200 KB and look the same in the game.

PART 5 — Continuous world scrolling (P4.6)
Files: src/map/WorldMap.tsx (+ src/map/TacticalMapOverlay.tsx only if needed)
Do: enable renderWorldCopies: true. The date-line fix and the overlay projection sync must still hold. If they break, revert this part and report instead of patching around them.
Done when: panning across the date line keeps units and borders aligned.

AFTER EACH PART: run the GATE. If it passes, git commit with message "4B2.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### ART تركيب الصور الجديدة (يُنفَّذ بعد 4B2)

قبل هذا الأمر ارفع `sovereign_pack.zip` إلى المجلد الرئيسي للمستودع من موقع GitHub (Add file ثم Upload files).

```text
SESSION ART — Install new art and tree data. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order. UI only: the simulation must not change.
If sovereign_pack.zip is in the repository root, unzip it there with overwrite, then delete the zip and include that in the commit of part 1. After that these files must be in the project: new .webp files in public/assets/units, focus and buildings; src/data/trees/SAU.json, IRQ.json and IRN.json; scripts/check-trees.mjs; docs/TREES_GUIDE.md. Do not redraw, resize or rename them. If any is missing, STOP and say which.

PART 1 — Commit the files
Do: run node scripts/check-trees.mjs, add an npm script "trees" that runs it, and commit the files as they are. The game does not read the tree files yet; session 5F0 does that.
Done when: npm run trees passes.

PART 2 — Building pictures
Files: src/ui/EconomyPolicyTab.tsx (BUILDING_IMAGE_MAP)
Do: airbase = airbase.webp, navalBase = naval_base.webp, supplyHub = supply_hub.webp, fuelMunitionsSilo = fuel_silo.webp, coastalFort = coastal_fort.webp, extractionSite = extraction_site.webp. Leave the other buildings.
Done when: these 6 buildings show their own pictures; no missing image in the console; the batch is identical.

AFTER EACH PART: run the GATE. If it passes, git commit with message "ART.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### MAP2 التضاريس والألوان وترتيب الخريطة (بعد 4B)

```text
SESSION MAP2 — Terrain look and map clutter. Read docs/ROADMAP_RULES.md first and follow it. (Sessions 4B2 and 4B must have passed.) Also read docs/HOI4_MAP.md as background. Skip anything already done.
This session has 3 parts. Do them in order. UI only: the simulation must not change. Offline data only.

PART 1 — Sharper terrain
Files: src/map/terrainBaker.ts
Do: a higher-resolution texture for the Middle East; a climate mask so land outside deserts is not all green; mountain ranges as multi-point lines with branches, including the Yemen highlands.
Done when: Yemen and the Gulf stay sharp at near zoom; load time is reported.

PART 2 — Lighter political layer
Files: src/map/WorldMap.tsx
Do: a light, less saturated fill with a stronger color band on borders so terrain shows; a button for a terrain view. The red war border shows only for the player's enemies.
Done when: mountains are visible under the colors; a war between two other nations draws no red border.

PART 3 — Less clutter
Files: src/map/MapLabelsCanvas.tsx, src/map/WorldMap.tsx
Do: hide small rivers and fleet badges when zoomed out; size country names by area and draw them above badges; collapse the quick guide and side panel when a war starts.
Done when: the Gulf and the Levant are readable at default zoom.

AFTER EACH PART: run the GATE (skip the batch). If it passes, git commit with message "MAP2.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: push to main as rule 8 says. End with one REPORT per part.
```

### MAP3 أيقونات الوحدات والنصوص (بعد MAP2)

```text
SESSION MAP3 — Unit icons and readable text. Read docs/ROADMAP_RULES.md first and follow it. (Sessions ART and 4B must have passed.) Skip anything already done.
This session has 2 parts. Do them in order. UI only: the simulation must not change.

PART 1 — Unit types and counters
Files: src/map/unitSprites.tsx, src/map/TacticalMapOverlay.tsx
Do: mountaineers, marines and paratroopers no longer look like infantry: use special_forces.webp with a different flat symbol for each, readable at 14 px. Use the new images in public/assets/units wherever that unit type is drawn. Nations without a flag show their 3-letter code. A counter shows strength and division count as two clearly different things.
Done when: the six land types are told apart without color.

PART 2 — Arabic names and font size
Files: src/ui/ArmyBar.tsx, src/ui/InspectorDrawer.tsx, src/map/TacticalMapOverlay.tsx
Do: replace raw zone codes and labels like T1 and L2 with Arabic names; no visible text smaller than 11 px.
Done when: no raw code is visible in these three places.

AFTER EACH PART: run the GATE (skip the batch). If it passes, git commit with message "MAP3.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: push to main as rule 8 says. End with one REPORT per part.
```

### 4C ضباب الحرب (P4.7 + P4.7b + P4.8)

```text
SESSION 4C — Fog of war for player and AI. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P4.7 Fog of war rules
Files: src/sim-core/fogOfWar.ts (new), src/sim-core/types.ts, src/sim-core/diff.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump if visibility state is stored)
Do: per-nation visibility: foreign armies and ships are hidden unless revealed by radar, intelligence coverage or satellites. Deterministic; seeded RNG only. Hidden units are removed from the diff sent to the UI.
Done when: test — a hidden unit is absent from the diff; determinism and save/load pass.

PART 2 — P4.7b AI decides under fog
Files: src/sim-core/ai/tier1.ts, src/sim-core/fogOfWar.ts
Do: AI military decisions read enemy forces through its own visibility (approximate ranges), not the true world state.
Baseline update: allowed. Log it.
Done when: test — the AI does not react to a unit it cannot see.

PART 3 — P4.8 Fog rendering and approximate stats
Files: src/map/TacticalMapOverlay.tsx, src/ui/InspectorDrawer.tsx
Do: render fogged areas; foreign figures (strength, organization, stockpile) show as ranges that narrow as intelligence improves. Own figures stay exact.
Done when: foreign figures show ranges until intelligence improves.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 4D التضاريس والتحكم بالفرق ونوافذ الحرب (P4.9 + P4.10 + P4.11)

```text
SESSION 4D — Terrain, unit control, war windows. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P4.9 Terrain effects
Files: src/sim-core/theater.ts, src/sim-core/combat.ts
Do: apply the Terrain rule from docs/ROADMAP_RULES.md exactly (on tiles). Nothing is blocked. The new penalty REPLACES the old mountain/desert terrain multipliers and the old mountaineer mountain bonus in combat.ts, so nothing counts twice. Write it as one pure function that takes a list of capabilities, so session 4D2 can add more. Capabilities now: specialized battalions, engineer company, air superiority (mountains). River crossings come from the tile data (session 3D2). Return the penalty and what would lower it, so the UI can show it in Arabic.
Baseline update: allowed. Log it.
Done when: tests — with no capability the attack is allowed at 30% (infantry) and 50% (heavy) penalty; each capability lowers it by its points down to the floor; a mixed division averages; nothing counts twice; batch shows AI armies still attacking across mountains and rivers.

PART 2 — P4.10 Box select, split stacks, railway redeploy
Files: src/map/TacticalMapOverlay.tsx, src/sim-core/divisions.ts
Do: box-select divisions, split stacked divisions, strategic railway redeployment: much faster than marching, but it costs fuel and organization and needs a connected railway. Show railways and supply hubs at near zoom. Register the B key through src/ui/keyboard.ts — no new listeners.
Done when: you can select 5 divisions with a box and redeploy them by rail.

PART 3 — P4.11 War summary and battle window
Files: src/ui/WarsDrawer.tsx, src/ui/BattleWindow.tsx (new)
Do: war summary (belligerents, divisions, capitulation %, real casualties) and a detailed battle window (generals, attack and defense, terrain, air). Respect fog: enemy numbers as ranges.
Done when: numbers match the manpower pools.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### CTRL التحكم بالجيش والاختصارات (بعد 4D)

```text
SESSION CTRL — Army control and shortcuts. Read docs/ROADMAP_RULES.md first and follow it. (Session 4D must have passed.) Also read docs/HOI4_UI.md as background.
This session has 3 parts. Do them in order.

PART 1 — Move orders
Files: src/map/TacticalMapOverlay.tsx, src/sim-core/theater.ts
Do: with divisions selected, right-click any reachable zone or tile to march there along a path, showing the arrival time. Land rings into enemy territory look different in shape and color from ordinary move rings. The hint text matches what a click really does.
Done when: one right-click sends a division to a distant zone; the arrival time shows.

PART 2 — Commander cards
Files: src/ui/ArmyBar.tsx
Do: each commander card shows division count, current front, order, readiness and supply. The field marshal gets a front button like the generals.
Done when: all five items show and the marshal can draw a front.

PART 3 — Shortcuts
Files: src/App.tsx, src/ui/store.ts, src/ui/keyboard.ts
Do: keys 2, 3 and 4 open the player's own country. Add keys for the influence, blocs and Security Council windows, F5 to quick save, and keys to select each commander. Register all through keyboardManager and list them in the settings window.
Done when: each key works and is listed; no second keydown listener.

AFTER EACH PART: run the GATE. If it passes, git commit with message "CTRL.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: push to main as rule 8 says. End with one REPORT per part.
```

### 4D2 قدرات التضاريس: التدريب والمعدات والبنية التحتية

```text
SESSION 4D2 — Terrain capabilities. Read docs/ROADMAP_RULES.md first and follow it. (Session 4D must have passed.)
This session has 2 parts. Do them in order.

PART 1 — Terrain training and equipment
Files: src/sim-core/divisions.ts, src/sim-core/combat.ts, src/sim-core/equipment.ts, src/ui/MilitaryTab.tsx (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: add to the capability list (points as in ROADMAP_RULES.md): (a) terrain training: a division trains ONE of desert, mountain or river, costing Army XP and time; (b) terrain equipment: desert kit, mountain kit and amphibious equipment, bought or produced like other equipment and assigned to a division. Show each division's capabilities and its penalty per terrain in the UI.
Done when: tests — training takes time; a trained division with amphibious equipment crosses a river with a smaller penalty.

PART 2 — Bridges and military roads
Files: src/sim-core/construction.ts, src/sim-core/combat.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: a bridge and a military road can be built in a zone; each removes 20 penalty points from attacks launched from that zone's tiles (bridge: rivers, military road: mountains). The AI builds them too.
Baseline update: allowed. Log it.
Done when: tests — a finished bridge lowers the river penalty by 20; an unfinished one does not.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP and report.
End with one REPORT per part.
```

### 4E المحافظات + فحص المرحلة (P4.13 + P4.14)

قبل هذا الأمر: ضع `provinces_core9.geojson` في مجلد `public/data/` (الخطوات في التبويب الأول).

```text
SESSION 4E — Provinces, Phase 4 check. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts plus a phase check. Do them in order.

PART 1 — P4.13 Province loader behind a feature flag
Files: src/data/regions.ts, src/map/WorldMap.tsx
Do: load public/data/provinces_core9.geojson (offline), map each province to its strategic zone, behind a feature flag (default off). Zones stay the simulation layer.
Done when: flag off — nothing changes (batch identical); flag on — Saudi provinces are clickable.

PART 2 — P4.14 Province ownership and recolor
Files: src/map/WorldMap.tsx, src/sim-core/occupation.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump for provinceId/ownerId/controllerId)
Do: province ownership and controller for the 9 core nations, live recoloring, major-city markers.
Done when: occupying a province recolors only that province; flag off still changes nothing.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.

PHASE 4 CHECK (only if all parts passed, no code changes): run the full GATE again and give me a manual checklist: pan the whole world across the date line; click Saudi provinces; advance and retreat a division and watch the province recolor both ways; confirm an unspotted foreign unit stays hidden; check desert, mountain and river effects in a test war; switch the province flag off and prove nothing else changed.
End with one REPORT per part.
```

## المرحلة 5: الواجهة والأنظمة الجديدة (12 أمرًا)

### 5A الخطوط والتلميحات والعدسات والحافة اليسرى (P5.0 + P5.1 + P5.2 + P5.3)

```text
SESSION 5A — Fonts, tooltip, lens bar, left edge. Skip any part already committed in session 1F (P5.0). Read docs/ROADMAP_RULES.md first and follow it.
This session has 4 parts. Do them in order.

PART 1 — P5.0 Bundle fonts locally
Files: src/assets/fonts/ (font files), the global font CSS file (create src/ui/fonts.css if none exists)
Do: bundle IBM Plex Sans Arabic, Amiri and IBM Plex Mono as local files with @font-face; remove any network font links; tabular numbers for the mono font.
Done when: fonts show with the network disabled; the build contains no remote font URL.

PART 2 — P5.1 Cursor-following tooltip
Files: src/ui/components/InstantTooltip.tsx
Do: replace the big fixed tooltip with a small one that follows the cursor and flips to stay on screen (RTL aware).
Done when: it never covers the button under the cursor.

PART 3 — P5.2 Smaller lens bar
Files: src/ui/LensBar.tsx, src/ui/ArmyBar.tsx
Do: smaller lens bar in the bottom-left (F1 army, F2 navy, F3 air, F4 supply, clouds toggle), away from the generals bar. Register F1–F4 through src/ui/keyboard.ts.
Done when: no overlap at 1280x720 and 1920x1080.

PART 4 — P5.3 Left-edge collisions
Files: src/ui/WorldTensionGlobe.tsx, src/ui/CausalityPanel.tsx, src/ui/WarsDrawer.tsx
Do: arrange the tension globe, quick guide, causality panel and wars drawer so they never overlap. The wars box is small and sits on the right, clear of the right drawer.
Done when: all four open together without overlap at 1280x720 and 1920x1080.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5B الشريط العلوي وقالب النافذة الواسعة (P5.4 + P5.5)

```text
SESSION 5B — Top HUD and wide modal shell. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P5.4 Top HUD
Files: src/ui/TopBar.tsx, src/ui/SettingsModal.tsx, src/ui/store.ts
Do: first fix the overlap on the left side at 1600x900 (save, paused, Security Council and play buttons sit on top of each other). The flag starts at the far right; clicking it opens a politics window for spending political power (parties come later). Then order the bar from the right: flag, political power, stability, war support, manpower, army size, factories, fuel, trade ships, world tension (its tooltip lists the causes). Keep money, date and speed. Also add alert icons (idle factories, missing equipment, empty research slot) and a main-menu / new-campaign button. Single line, height 56px. Icons with tooltips where Arabic labels do not fit.
Done when: height still 56px; labels visible at 1080p; nothing wraps or clips at 1280x720.

PART 2 — P5.5 Reusable wide modal
Files: src/ui/components/WideModal.tsx (new)
Do: a reusable wide modal shell (title in Amiri, RTL, close button, Escape through the keyboard manager, panel/border tokens).
Done when: a demo usage renders; Escape closes it through the manager.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5C النوافذ الواسعة: البناء والتجارة ومصمم الفرق (P5.6 + P5.7 + P5.8)

```text
SESSION 5C — Construction, trade and designer modals. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order. Keep the old tabs working in this session.

PART 1 — P5.6 Construction modal
Files: src/ui/ConstructionModal.tsx (new), src/ui/EconomyPolicyTab.tsx (extract only)
Do: move construction and companies into a WideModal.
Done when: every construction action available today works in the modal.

PART 2 — P5.7 Trade and resources modal
Files: src/ui/InfluenceMarketModal.tsx, src/sim-core/tradeInfluence.ts
Do: rebuild as a WideModal; quick import shows all offers with scrolling or paging, not cut at 8.
Done when: quick import is no longer cut at 8 offers.

PART 3 — P5.8 Division designer and recruitment modal
Files: src/ui/DivisionDesignerModal.tsx (new), src/ui/MilitaryTab.tsx (extract only)
Do: move the designer and recruitment into a WideModal, bigger, with the Army XP cost toggle (off by default).
Done when: same designer, bigger, with the toggle; the P1.9 rules are still enforced.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5D البناء السريع والدرج الأيمن (P5.9 + P5.10)

```text
SESSION 5D — Quick-build and slim right drawer. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order. (Session 5C must have passed.)

PART 1 — P5.9 Quick-build from the map
Files: src/map/WorldMap.tsx, src/sim-core/construction.ts
Do: click a region or city to open quick-build. Shift-click = build maximum; Ctrl-click = top of queue. Register modifiers through src/ui/keyboard.ts.
Done when: Shift-click and Ctrl-click behave as described; costs are charged correctly.

PART 2 — P5.10 Slim right drawer
Files: src/ui/InspectorDrawer.tsx
Do: keep only overview, diplomacy and quick actions. Remove the Economy and Forces tabs (their content now lives in the modals). Foreign nations show public information only.
Done when: the two tabs are gone and nothing they did is lost.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5E الإنتاج عبر المصانع (P5.11)

```text
SESSION 5E — Factory-based production. Read docs/ROADMAP_RULES.md first and follow it.
This session has 1 part.

PART 1 — P5.11 Factory-based production
Files: src/sim-core/equipment.ts, src/sim-core/systems/military.ts, src/ui/MilitaryTab.tsx (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: factory lines with upkeep (lower when idle, full when active) and efficiency 0–100% that grows while a line keeps producing the same item. Keep cash purchases as import contracts from major powers' stock: higher price, delivery time, subject to relations and sanctions. GCC states cannot produce tanks, aircraft, helicopters or ships locally at the start. Mercenaries stay a cash-upkeep contract. L3 tank exports sell from the factory stockpile.
Baseline update: allowed. Log it.
Done when: a GCC state can import but not produce heavy weapons; sanctioned buyers are refused; test — efficiency grows on a steady line and resets on a switch.

AFTER THE PART: run the GATE. If it passes, git commit with message "P5.11: factory-based production". If anything fails, STOP and report.
End with the REPORT.
```

### 5E2 أنواع السلاح والموارد والتأجير

```text
SESSION 5E2 — Weapon classes, resources, renting. Read docs/ROADMAP_RULES.md first and follow it. (Session 5E must have passed.)
This session has 4 parts. Do them in order. It may edit more than 3 files.

PART 1 — Weapon classes
Files: src/sim-core/types.ts, src/sim-core/equipment.ts, src/sim-core/air.ts, src/sim-core/combat.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: replace the single artillery type and the current aircraft types with the Weapon classes rule. Anti-tank guns beat armor, anti-air guns weaken aircraft, attack helicopters support battles, transport helicopters carry infantry over rivers and mountains. Multirole fighters can be upgraded with anti-ship missiles. Transport planes carry goods between countries.
Baseline update: allowed. Log it.
Done when: a test per class shows its effect; old saves load or show the legacy message.

PART 2 — Four resource sources and real needs
Files: src/sim-core/strategicResources.ts, src/sim-core/occupation.ts, src/ui/InfluenceMarketModal.tsx
Do: apply the Resources rule. Needs differ per country: industrial countries need more steel and oil, oil exporters need none. Buying and selling work both ways at fair market prices. A pledged company or factory works for the other country until the contract ends.
Baseline update: allowed. Log it.
Done when: tests — the same resource costs more when scarce; a pledge lowers own output and delivers the resource; an oil exporter has no oil deficit in peace.

PART 3 — Renting and licenses
Files: src/sim-core/companies.ts, src/sim-core/industry.ts, src/ui/InfluenceMarketModal.tsx (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: rent a foreign company or factory for a monthly fee; buy a production license or pay for technology transfer. All depend on relations and sanctions.
Done when: tests — a rented factory adds output and stops when the contract ends or a war starts; a license lets a GCC state build the licensed weapon.

PART 4 — Occupied resources need guards
Files: src/sim-core/occupation.ts, src/ui/OccupationPanel.tsx
Do: output from occupied land grows slowly with guards on site. Without enough guards there are strikes, sabotage or a revolt that stop production. The player cannot build freely there until resistance is low.
Baseline update: allowed. Log it.
Done when: tests — a guarded zone's output grows; an unguarded one loses output.

AFTER EACH PART: run the GATE. If it passes, git commit with message "5E2.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### 5F0 محرك الشجرة من ملفات قابلة للتعديل

```text
SESSION 5F0 — Decision trees from editable files. Read docs/ROADMAP_RULES.md and docs/TREES_GUIDE.md first and follow them. (Sessions ART and 5E2 must have passed.)
This session has 4 parts. Do them in order. It may edit more than 3 files.
Goal: the user edits src/data/trees/<NATION>.json by hand and the game follows it. Never copy tree content into code, and never rewrite the content of SAU.json, IRQ.json or IRN.json.

PART 1 — Loader and rules
Files: src/data/trees/index.ts (new), src/sim-core/systems/focus.ts, src/sim-core/actions.ts, related tests (+ serialize.ts, hash.ts, SAVE_VERSION bump if state is added)
Do: load every JSON file in src/data/trees. A nation with a file uses it instead of its old tree; the others keep the old tree. Support requires (all), requiresAny (one is enough), choiceGroup (picking one locks the rest), opens, closes, showIf and defaults (the default choice is taken when the group closes). Cost is time only. showIf conditions: iraq_crisis_active (true from the start until endCrisis runs or 2003-03-21 passes), regime:IRQ=old (the old regime stands and is not at war with the coalition), regime:IRQ=new (the old regime has fallen), decision:NAT.id and not_decision:NAT.id (that nation has or has not completed that decision), plus the relation, at_war and event_option forms used in SAU.json. An unknown condition is an error in npm run trees. A save that holds an unknown decision id still loads and ignores it.
Baseline update: allowed. Log it.
Done when: tests — SAU has 46 decisions, IRQ 15 and IRN 15; no inspectors choice by 2003-03-01 gives irq_coop_half; sau_contain locks irn_detente and sau_approach locks irn_compete; one choice locks its group; no Iraq choice by 2003-03-19 gives sau_iraq_mid; sau_sami can be completed before 2003.

PART 2 — Effects
Files: src/sim-core/systems/treeEffects.ts (new), related tests
Do: one handler per effect key used in any tree file, including timed (forDays, afterDays), sanctionsRelief (percent of the sanctions on that nation that is lifted) and endCrisis (ends the Iraq crisis, so the 2003 invasion does not happen). Connect each to the system that already exists (stability, growth, debt, relations, import price, factories, defense pact, war). If a system does not exist yet, register the key as pending, show "قريبًا" beside it in the UI and list it in the report. Never fail silently. No decision gives free weapons.
Baseline update: allowed. Log it.
Done when: npm run trees also fails on an effect key that has no handler and is not pending; tests cover stability, relations, importPrice, unlockLocalArms and timed.

PART 3 — Events
Files: src/sim-core/systems/treeEvents.ts (new), src/ui news components, related tests
Do: fire the events of the file on their date, once. changedBy changes the strength when that decision is completed. Events with options hold the pause lock until the player answers; the others go to the news icon. An AI nation takes the first option. Remove the old SAU, IRQ and IRN events that duplicate these. Iraq 2003: irq_ev_invasion starts a war of the USA and GBR against IRQ (startWar IRQ_coalition); multiply 0 cancels it and 1.25 makes the coalition attack 25% stronger. If the player plays the USA, ask first instead of starting the war. In this war only, the fall of Baghdad does not defeat the player or erase Iraq: the regime changes (regime:IRQ=new), the war ends, and play continues with the new-state branch. Every other war keeps the normal defeat rule. irq_ev_sanctions fires on its date or, if later, on the day the regime changes. Add this exception to docs/ROADMAP_RULES.md. This part may also edit src/sim-core/occupation.ts and src/sim-core/peaceConference.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump).
Baseline update: allowed. Log it.
Done when: tests — sau_debt halves the 2008 event; sau_approach cancels the 2016 event; the truce shows only while that war is on; irq_coop_full cancels the invasion; a player Iraq that loses Baghdad in the 2003 war keeps playing with regime:IRQ=new, and losing the capital in any other war is still a defeat.

PART 4 — Tree window
Files: src/ui/FocusTreeModal.tsx
Do: draw the tree from col and row, column 1 at the far right, with connecting lines and one tab per branch (economy and society share a tab). Each node shows icon, name and days. A click opens a centered confirm window with "gives" and "cost". Choice groups get a dashed frame. Every locked node says why: date, missing decision, or opposite choice. Add a small line at the bottom of Settings: "لتعديل الشجرة افتح src/data/trees، والشرح في docs/TREES_GUIDE.md".
Done when: all 46 nodes are readable without overlap at 1920x1080; changing "days" in SAU.json shows in the game after restart with no code change.

AFTER EACH PART: run the GATE and npm run trees. If both pass, git commit with message "5F0.<part>: <short title>" and continue. If anything fails, STOP and report.
FINAL STEP: git push origin main. End with one REPORT per part.
```

### 5F شجرة القرارات والفضل والدبلوماسية (P5.12 + P5.16 + P5.17)

```text
SESSION 5F — Decision tree, favors, diplomacy. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P5.12 Decision tree overhaul
Files: src/ui/FocusTreeModal.tsx, src/sim-core/systems/focus.ts, nation pack files (only the decision trees)
Do: centered in RTL, a branching tree of about 12-15 clear nodes per nation, and about 46 for Saudi Arabia (merge or remove the templated "قرار X N" entries), mutually exclusive paths, a centered confirm window on click. Cost: time only — no political power and no money. Every locked item says why it is locked. Around 2003 the player picks opposing paths with clear results: support the Iraq war, oppose it or stay neutral; and a position on Israel. SAU, IRQ and IRN already have their trees in src/data/trees (session 5F0): do not change them. Write the other 6 nations (USA, RUS, CHN, EGY, TUR, ARE) as JSON files in the same format.
Done when: a click shows the confirm window; picking one exclusive path locks the other; no PP or money is charged.

PART 2 — P5.16 Favor system
Files: src/sim-core/actions.ts, src/sim-core/ai/tier1.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: war aid to an ally earns favor with that ally; favor can be spent later (call to war, military access, a vote).
Done when: test — aid gives a favor that can be spent once.

PART 3 — P5.17 Diplomacy options
Files: src/ui/DiplomacyTab.tsx, src/sim-core/actions.ts, src/sim-core/blocs.ts
Do: proactive offers from friendly AI, call allies to war, military access, join regional wars. Remove options that do nothing useful. Each option explains itself.
Done when: each option is reachable and explained; removed options are listed in the report.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5G نظام البحث (P5.13 + P5.13b + P5.14)

```text
SESSION 5G — Research system. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P5.13 Research model
Files: src/sim-core/research.ts (new), src/sim-core/types.ts, src/sim-core/serialize.ts (+ hash.ts, SAVE_VERSION bump)
Do: research slots; research points from GDP (fixed share) plus universities, research centers and scholarships abroad (paid yearly, pay off after a few years), scaled by stability, with a cap or diminishing returns so the largest economies do not run away. Year-based timing: early penalty, on-time, late bonus; an item of 209 days takes about 800 days when started 2 years early, and the penalty shrinks as its year approaches. Wire the research-speed modifier left from P3.15.
Done when: test — early, on-time and late speeds differ; points scale with stability.

PART 2 — P5.13b AI uses research
Files: src/sim-core/ai/tier1.ts, src/sim-core/research.ts
Do: AI nations fill their research slots under the same rules as the player, with simple priorities by nation profile.
Baseline update: allowed. Log it.
Done when: batch shows every AI nation researching; no slot empty for more than 30 days.

PART 3 — P5.14 Research modal
Files: src/ui/ResearchModal.tsx (new)
Do: a WideModal with the categories: artillery (3 types), tanks, air, helicopters (transport and attack), navy (only useful items). Shows slots, timing (early/on-time/late) and cost.
Done when: all categories show; research can be started and cancelled through confirmed commands.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5H بيانات البحث (P5.15، 6 فئات)

```text
SESSION 5H — Research data. Read docs/ROADMAP_RULES.md first and follow it.
This session has 6 parts, one category per part. Do them in order.

For each part: create one data file in src/data/research/ with research items, their years and their effects on equipment stats. Add tests showing each item's effect.

PART 1 — Artillery: src/data/research/artillery.ts — 3 types: anti-tank, support, anti-air.
PART 2 — Tanks: src/data/research/tanks.ts — link to the national tank designer where relevant.
PART 3 — Air: src/data/research/air.ts — 4 roles: air-to-air, air-to-ground, multirole (with an anti-ship missile upgrade), transport.
PART 4 — Helicopters: src/data/research/helicopters.ts — 2 lines (transport and attack), available from the start of the tree.
PART 5 — Navy: src/data/research/navy.ts — only useful naval items, no filler.
PART 6 — Industry: src/data/research/industry.ts — industry, health and electricity items that raise factory efficiency and national output.

AFTER EACH PART: run the GATE. If it passes, git commit with message "P5.15-<category>: research data" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5I الجريدة والصوت ومستويات الرسوميات (P5.18a + P5.18b + P5.18c)

```text
SESSION 5I — Newspaper, sound, graphics tiers. Read docs/ROADMAP_RULES.md first and follow it.
This session has 3 parts. Do them in order.

PART 1 — P5.18a Newspaper redesign
Files: src/ui/NewspaperModal.tsx
Do: redesigned newspaper (Amiri titles), clearer texts for debt and stimulus news. Keep the news queue. News waits behind a small icon at the top with a counter and never interrupts; only news that needs a decision opens by itself and holds the pause lock.
Done when: queued newspapers show one after another with the new design when the icon is clicked; ordinary news never pauses the game.

PART 2 — P5.18b Sound effects
Files: src/ui/audio.ts
Do: short SFX for clicks, news, battle start and war declaration, from local files only, with a volume setting.
Done when: sounds play offline and respect the volume setting.

PART 3 — P5.18c 3 graphics tiers
Files: src/ui/SettingsModal.tsx, src/map/WorldMap.tsx
Do: Low, Medium, High tiers that change terrain resolution, glow and overlay FPS. Saved in settings.
Done when: a tier change is visible on the map.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5J الأرقام العربية ورسالة الحفظ (P5.19a + P5.19b)

```text
SESSION 5J — Bidi numbers and save message. Read docs/ROADMAP_RULES.md first and follow it.
This session has 2 parts. Do them in order.

PART 1 — P5.19a Bidi sign order
Files: src/i18n/ar.ts, one shared number-format helper file
Do: fix signed numbers in Arabic text (the "1.4+%" bug) with proper bidi isolation; use the helper wherever numbers with signs or % are shown.
Done when: +1.4% and -2.0% display correctly in Arabic RTL.

PART 2 — P5.19b Save compatibility message
Files: src/ui/saveLoad.ts, src/ui/store.ts
Do: when a save has an older SAVE_VERSION that cannot load, show a clear Arabic message explaining why; never crash.
Done when: old saves load or explain why not; test with a fake old save.

AFTER EACH PART: run the GATE. If it passes, git commit with message "<task id>: <short title>" and continue. If anything fails, STOP: do not start the next part, and report what failed.
End with one REPORT per part.
```

### 5K محرك الأزمات + الفحص النهائي (P5.20)

```text
SESSION 5K — Dynamic crisis engine, final check. Read docs/ROADMAP_RULES.md first and follow it.
This session has 1 part plus a final check.

PART 1 — P5.20 Dynamic regional crisis engine
Files: src/sim-core/crises.ts (new), src/sim-core/succession.ts, src/sim-core/diff.ts (+ serialize.ts, hash.ts, SAVE_VERSION bump)
Do: replace the 3 scripted crisis chapters. Crises start from world conditions (tension, stability, succession, debt) and follow the logic of the era (Iraq, Yemen), never random conflicts. Max 3 at once. Big crises require a player decision; small ones are news only. Each has consequences.
Baseline update: allowed. Log it.
Done when: a crisis starts from conditions, shows in the news queue and survives save and load; never more than 3 active.

AFTER THE PART: run the GATE. If it passes, git commit with message "P5.20: dynamic crisis engine". If anything fails, STOP and report.

PHASE 5 CHECK (only if the part passed, no code changes): run the full GATE again and give me a manual checklist: no overlaps at 1280x720, 1080p and 1440p in Arabic RTL; Shift-click and Ctrl-click quick-build; decision-tree confirm window; real casualties in the war summary; factory efficiency growing; spending an ally favor; a dynamic crisis triggering; queued newspapers; then a 10-year Saudi campaign without a single worker error.
End with the REPORT.
```
