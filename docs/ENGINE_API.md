# ENGINE_API — what the engine gives the UI

The contract between `src/sim-core` + `src/worker` (engine) and `src/ui` + `src/map` (UI). Fields and commands are only ever added. The types are exported from `src/sim-core`.

**Status:** ✅ works · 🟡 shown, but some numbers are still 0 · ⏳ the shape is fixed and the command answers `قريبًا`.

## How a refusal arrives

Every command answers `COMMAND_RESULT` with `{ id, ok: true }` or `{ id, ok: false, reason: 'cmd.error.commandRejected' }`. The Arabic reason is in `lastCommandError.messageAr`, in the DELTA sent just before the answer. A command that is not built yet:

```json
{ "code": "COMING_SOON", "messageAr": "قريبًا", "day": 12, "countryIndex": 137 }
```

## Fields in SNAPSHOT and DELTA

### `activeNewspaper.needsDecision` ✅ (E0)
`boolean`, optional. True only when the news concerns the player's nation and its choices differ in effect. Only this news holds the pause lock. Everything else belongs to the small icon.

```json
{ "id": 9, "key": "war_40_77_12", "category": "war", "needsDecision": false }
```

### `tensionCauses` ✅ (F7)
`{ day, amount, reason, textAr, actor, target }[]`: why world tension moved, newest first, at most 12. `amount` is the real change in points. `textAr` is ready to show: the name of the historical event or decision when there is one. `actor` and `target` are country indexes, -1 for nobody. The monthly calm has the reason `peace_cooling`.

```json
[{ "day": 1110, "amount": -2, "reason": "peace_cooling", "textAr": "شهر من الهدوء بلا حروب", "actor": -1, "target": -1 },
 { "day": 1105, "amount": 1.5, "reason": "border_incident", "textAr": "حادث حدودي بين خصمين قديمين", "actor": 26, "target": 27 }]
```

### News of the trees and peace offers ✅ (F7)
`bodyAr` tells what happened and never holds effects. The effects of each answer are in its own `choices[].effectsSummaryAr`, parts separated by ` · `. An AI enemy that wants peace sends news with the key `peaceoffer:<warId>:<day>` and the choices `peaceoffer:accept:<warId>` and `peaceoffer:refuse:<warId>`, answered like any news (`resolveNewspaperChoice`). The war goes on until a yes.

### Who may join a bloc ✅ (F7)
`proposeBlocMotion` with `INVITE_MEMBER` now also works for `opec_plus`. NATO takes European nations (not RUS, BLR), USA, CAN and TUR; the GCC takes Gulf states; OPEC+ takes oil exporters. `blocRuleProblem(world, blocId, country)` gives the Arabic reason or null, and `canProposeBlocMotion` includes it.

### An alliance the player asks for ✅ (N1)
It needs a common danger now, or relations of 60 and more (35 stays the lowest in any case). `selectedDetail.dealings.allianceProblem` is the Arabic reason of the refusal, or null when the country would sign; political power is not part of it. The same text comes back in `lastCommandError.messageAr`.

```json
{ "allianceProblem": "ترفض التحالف: لا يوجد خطر مشترك يهددكما اليوم، وعلاقتكما 50. تقبل إذا ظهر خطر مشترك أو وصلت العلاقة إلى 60." }
```

### Research generations ✅ (N1)
`research.items[].branch` groups the table finely, and `generation` is 0 (1985) to 4 (2025) on the seven lines that go by generations. `playerDetail.notResearched` lists the buildings and support companies that cannot be ordered yet, each with its Arabic reason; what stood in 2000 stays. `getQueueBuildingQuote` answers `needsResearch: true` for them.

```json
{ "notResearched": { "radar": "يحتاج بحث: محطات الرادار", "medical": "يحتاج بحث: منظار ليلي ومستشفى ميداني" } }
```

### `playerDetail.fuel` ✅ (N1)
Oil the armed forces burn in a month at the pace of today, taken from the oil stock every day. `monthsLeft` is null while the oil that arrives covers it. `outOfFuel` slows armored divisions and weakens their attack.

```json
{ "stock": 57.2, "capacity": 220, "armyPerMonth": 1.7, "divisions": 1, "aircraft": 0.2, "ships": 0.5, "monthsLeft": null, "outOfFuel": false, "textAr": "النفط الواصل يغطي وقود الجيش." }
```

### `playerDetail.construction` ✅ (N2)
Prices, crews and days, worked out by the rules of the engine. Each factory after the first adds `extraFactoryPct` percent of speed. `daysLeft` is null for a project that waits. Command: `setProjectFactories` (1 to 10, or null for an even share); `queueBuilding` takes `factories` too.

```json
{ "projectLimit": 2, "factories": 12, "factoriesFree": 0, "maxFactoriesPerProject": 10, "extraFactoryPct": 15, "pointsPerFactory": 10, "pricesB": { "civilianFactory": 1.16 }, "projects": [{ "itemId": 4, "factories": 7, "auto": false, "daysLeft": 192 }] }
```

### `playerDetail.power` ✅ (N2)
Electricity made and used. `level`: `enough`, `mild` (80% efficiency), `heavy` (50%), `deep` (only the first of `priority` work, at 80%). Nothing slows down while `graceDaysLeft` is above 0. `users[].workingPct` is what holds today. Command: `setPowerPriority` with the buildings that come first. `powerEfficiency` is now the average of the users, 0 to 1.

```json
{ "production": 36, "consumption": 33.1, "surplus": 2.9, "level": "enough", "shortDays": 0, "graceDaysLeft": null, "textAr": "الكهرباء كافية.", "users": [{ "type": "civilianFactory", "count": 12, "each": 1, "total": 12, "workingPct": 100 }], "priority": ["civilianFactory", "militaryFactory", "navalDockyard"] }
```

### `playerDetail.power.plants` ✅ (N2)
The four kinds (`regular`, `gas`, `solar`, `wind`) with what they make in this country. `buildings.powerPlant` counts all of them. Order one with `queueBuilding` and `plant`; `setGasStop` moves the level of the oil stock at which gas plants stop (`power.gasStopPct`, 30 at first).

```json
{ "kind": "gas", "nameAr": "محطة بنزين", "descAr": "الأسرع والأقوى، وتحرق من مخزون الوقود", "count": 2, "output": 11, "made": 22, "days": 150, "priceB": 0.58, "upkeepPerYearB": 0.069, "fuelPerMonth": 1.6, "costOfTenYearsB": 0.145, "running": true }
```

### After a war ✅ (N3)
`playerDetail.warSummaries`: the finished wars of the player, the latest first. `playerDetail.occupiedIndustry`: the ruined factories of each zone the player occupies; `repairOccupied` repairs them.

```json
{ "warSummaries": [{ "warId": 4, "startDay": 1190, "endDay": 1262, "sides": [{ "country": 137, "killed": 600, "recovered": 300, "tanks": 12, "artillery": 3, "aircraft": 2, "ships": 0, "divisions": 0, "captured": 40 }], "surrendered": 164, "resultAr": "استسلمت اليمن", "spoils": [{ "kind": "subject", "country": 137, "value": 1, "textAr": "اليمن تصير دولة تابعة للسعودية" }] }],
  "occupiedIndustry": [{ "zoneId": "IRQ_basra", "civilianFactories": 1, "militaryFactories": 0, "repairCostB": 0.46, "repairDaysLeft": null, "repaired": false, "working": false, "reasonAr": "مدمرة وتحتاج إصلاحًا", "companyIncomePerYearB": 0.08, "resourcesInDays": 310 }] }
```

### `playerDetail.zoneCrowding` ✅ (N3.5)
`Record<zoneId, { divisions, capacity }>`: المناطق التي فيها فرق اللاعب، كم فرقة فيها، وكم تتحمل. السكك ومراكز الإمداد ترفع السعة. إذا زاد `divisions` عن `capacity` ينقص إمداد الفرق هناك (إلى النصف كحد أدنى). مثال: `{ "SAU_jazan": { "divisions": 9, "capacity": 8 } }`.

### `annexedZones` ✅ (E0)
`Record<zoneId, { owner, from, day }>`: land signed over in a treaty and still held by its new owner. No stripes, no old border. A zone that someone occupies later leaves the list.

```json
{ "YEM_capital": { "owner": 137, "from": 164, "day": 1290 } }
```

### `zoneProgress` ✅ (E0)
`{ zoneId, countryIndex, heldTiles, totalTiles, cityHeld }[]`: one row for each nation that holds tiles in a zone belonging to someone else. `cityHeld` is about the zone's main-city tile. A zone flips when its city and more than half of its tiles are held; it then leaves the list.

```json
[{ "zoneId": "IRQ_basra", "countryIndex": 137, "heldTiles": 3, "totalTiles": 6, "cityHeld": false }]
```

### `subjectStates` ✅ (E2B)
`SubjectStateView[]`, every subject state of the world. `autonomy` starts at 20. An independence war is a normal `War` with `isIndependenceWar: true`. A military defeat makes the player a subject and ends nothing: `playerMilitaryDefeat` and the defeat reason `military_collapse` are **deprecated** and never set in a new game. A capital can never be annexed (`canSubmit: false` with a reason). `factors[].perMonth` is in autonomy points: positive raises it.

```json
[{ "subjectIndex": 71, "overlordIndex": 157, "startedDay": 1195, "autonomy": 34, "terms": { "incomeSharePct": 10, "maxMilSpendPct": 2, "textAr": ["10% من الدخل الشهري لأمريكا"] }, "factors": [{ "labelAr": "الاستقرار", "perMonth": 0.6 }], "freedomPaths": [{ "id": "peaceful", "available": false, "reasonAr": "الاستقلالية 34 من 100" }, { "id": "war", "available": false, "reasonAr": "تحتاج استقلالية 50" }, { "id": "overlordFall", "available": false, "reasonAr": "الدولة المهيمنة ما زالت قائمة" }] }]
```

## Fields in `playerDetail`

### `divisionStatus` ✅ (E0)
`{ divisionId, status, daysToFull }[]`. `status`: `ready`, `moving`, `fighting`, `retreating`, `recovering`. `daysToFull` counts organization and strength at today's pace; 0 is whole, `null` means the nation lacks the men or equipment (or the division is a mercenary one).

```json
[{ "divisionId": 412, "status": "recovering", "daysToFull": 14 }]
```

### `warReports[].sides[].losses` ✅ (E4)
`{ killed, recovered, equipmentLost, equipmentCaptured, divisionsDestroyed }`, each `[low, guess, high]` (exact for the player and allies). `killed` does not count the wounded who came back (`recovered`, 30% of the casualties). `equipmentCaptured` is what this side took from divisions that surrendered to it (40% of their equipment). `divisionsDestroyed` counts this side's divisions lost in pockets: outside a pocket a beaten division never dies, it falls back at 5% strength.

```json
{ "killed": [1288, 1288, 1288], "recovered": [552, 552, 552], "equipmentLost": [312, 312, 312], "equipmentCaptured": [120, 120, 120], "divisionsDestroyed": [1, 1, 1] }
```

### `frontPlans` ✅ (E3)
`FrontPlan[]`, the player's own plans. A plan may be drawn in peace; `startFrontPlan` needs a war. When every goal tile is taken the plan goes back to `preparing` with the zones behind it as new goals. A division moved by hand leaves its plan (`releasedDivisionIds`) until the next `startFrontPlan`. `wholeBorder: true` when no `frontTiles` were given. A general follows one plan at a time; the field marshal's id in `generalIds` means all generals. `commanderId` is the only general, or the field marshal when `generalIds` has several. `state`: `preparing`, `attacking`, `paused`.

```json
[{ "id": 1, "countryIndex": 137, "generalIds": [55], "commanderId": 55, "targetIndex": 71, "frontTiles": ["SAU_hafar", "SAU_arar"], "goalTiles": ["IRQ_basra"], "arrowStart": "SAU_hafar", "arrowEnd": "IRQ_basra", "state": "preparing", "bonusPct": 8 }]
```

### `govDecisions` ✅ (E7)
`GovDecisionView[]`: 20 for every nation, 28 for Saudi Arabia. `category`: `internal`, `economy`, `army`, `diplomacy`, `gcc`. `cost` is political power; money is inside `effectsAr`. At most 2 run at once. `daysLeft` while under way, `cooldownLeft` until it opens again (counted from the day it was taken). Order: `enactGovDecision`.

```json
[{ "id": "anti_corruption", "nameAr": "حملة مكافحة الفساد", "category": "internal", "cost": 50, "days": 60, "cooldownDays": 365, "effectsAr": "-5 فساد إداري · -1 استقرار", "available": false, "reasonAr": "القوة السياسية غير كافية (المطلوب 50، المتوفر 12)." }]
```

### `loanQuotes` and `loanDebtB` ✅ (E7)
Three sizes (2, 5 and 10% of yearly GDP), in USD billions. `interestPct` is what the whole debt will pay after the loan. `takeLoan` accepts any amount up to the largest; `repayLoan` pays at most what is owed. Refused at the credit limit of the nation (160% of GDP, up to 267% for a rich one; the reason names it) or when 30% of GDP is owed on loans. `loanDebtB` is what is still owed.

```json
{ "loanQuotes": [{ "amountB": 3.8, "interestPct": 3.4, "newDebtPct": 89.2, "available": true }], "loanDebtB": 0 }
```

### Debt and building (G1) ✅
- The monthly balance goes to the treasury only. When the treasury is empty the month's shortfall becomes debt by itself (bonds), and `moneyTrouble.level` is 1 at exactly 0. `monthlyNet` therefore says how the cash moves, and debt moves by shortfalls, `debtRepayment`, growth and inflation.
- One project is worked on by at most 5 civilian factories; the next project takes the factories left. Days left of a project = `(cost - progress) / (min(5, factories left for it) × 10 × power × build speed)`. `FACTORIES_PER_PROJECT` is exported from `src/sim-core`.
- A finished civilian factory adds 0.5 billion USD to yearly GDP (`CIVILIAN_FACTORY_GDP_B`).

### `moneyTrouble` ✅ (E8)
The step of a bankruptcy: `level` 0 none, 1 warning, 2 dearer credit (overdraft over 3% of GDP), 3 lower readiness and stability (over 8%). The Arabic texts come only above 0. Each new step also arrives as news.

```json
{ "level": 2, "overdraftB": 7.1, "titleAr": "الأسواق ترفع الفائدة عليك", "effectAr": "الفائدة على الدين كله زادت 1.5 نقطة.", "helpAr": "ارفع الضرائب أو خفض الإنفاق، أو سرّح جزءًا من الجيش، أو خذ قرضًا." }
```

### `forceUpkeep` ✅ (E8)
Monthly cost of the forces in USD billions. The military budget (`budgetB`) pays first; `extraB` is taken from the treasury on top and is already inside `cashflowBreakdown.military`.

```json
{ "divisionsB": 0.42, "shipsB": 0.05, "aircraftB": 0.11, "totalB": 0.58, "budgetB": 1.36, "extraB": 0 }
```

### `cashflowBreakdown` (new fields, E8)
`contractsNet`: what resource contracts bring or cost, now inside `income`, `domestic`, `net` and `monthlyNet`. `upkeepExtra`: the same number as `extraB`. A resource quote may now refuse with «المشتري لا يحتاج…», and its price falls with what the seller already sells.

### `stabilityWarning` ✅ (E0)
`{ active, daysUnder10, daysLeft }`. `active` at stability 20 or less. `daysLeft` counts down to the internal collapse and is `null` while stability is 10 or more. The warning news itself arrives in E1.

```json
{ "active": true, "daysUnder10": 30, "daysLeft": 150 }
```

### `seaTransport` ✅ (E5)
Transport ships (each division takes `perDivision`), voyages under way, and where a division standing in one of the player's ports may sail. `kind` is `port` (own, allied or a host's port) or `landing` (enemy coast). `days` counts from the nearest port `fromZoneId`; `ok: false` comes with `reasonAr`. Order: `transportDivisions`.

```json
{ "ships": { "total": 160, "busy": 16, "free": 144, "perDivision": 4 },
  "voyages": [{ "divisionId": 9, "fromZoneId": "USA_east_coast", "toZoneId": "KWT_capital", "daysLeft": 12 }],
  "destinations": [{ "zoneId": "KWT_capital", "fromZoneId": "USA_east_coast", "kind": "port", "days": 17, "ok": true }] }
```

### `selectedDetail.surpriseWarTension` ✅ (E5)
What a surprise war of the player against the selected country adds to world tension, exactly (18 before the leaders' calming effect). Use it instead of a fixed `+18`.

### `warJoiners` ✅ (E2)
Who would fight the player after a surprise attack, by target country. A target that would stand alone is absent. `certain: false` means an ally that may be called later. Show it in the confirmation of a surprise war.

```json
{ "102": [{ "country": 157, "reason": "guarantee", "reasonAr": "أعطتها ضمانًا دفاعيًا", "certain": true }] }
```

### Occupying a whole zone ✅ (E2)
`occupyZone` spreads the divisions over the zone's tiles and they go on until all of it is taken. `moveDivision` to an enemy zone **without** `targetTileId` now does the same. A division on such an order has `occupyZoneId`. `war.front` of a war the player fights is now the balance of land (−100 to 100), not a hidden value.

### `ceasefireOffers` ✅ (E11)
Ceasefires waiting for the player's answer, after 5 years of war (`max_duration`) or when a side is exhausted (`negotiated`). The war **goes on** until the answer. The same offer comes as a news question that needs a decision; the two commands below also settle that question. A refusal costs stability and tension and is final for this war.

```json
[{ "warId": 12, "playerIndex": 137, "opponentIndex": 71, "offeredDay": 1830, "refusalStabilityCost": 15, "refusalTensionCost": 12, "reason": "max_duration" }]
```

A conference with `ceasefire: true` has no loser: hide the word «خسر», and `puppetNation` is refused in it.

### `cooldowns` ✅ (E1)
Diplomatic steps the player must wait for. `kind`: `peace` or `relations`. A command given too early is refused with the days left.

```json
[{ "kind": "relations", "target": 48, "daysLeft": 17 }]
```

### `treeOpensOn` ✅ (E0, real dates of three Saudi decisions in E1)
`Record<decisionId, 'yyyy-mm-dd'>`, only for the tree decisions with an opening date. While it is early, `treeBlocks[id]` is `{ "kind": "early", "date": "2016-04-25" }`.

```json
{ "sau_vision": "2016-04-25" }
```

### `victoryProgress` ✅ (E0, E10)
Three paths: `economic`, `bloc`, `military`. Each has its `conditions`: `value2000` (or `null`), `now`, `target`, `met`. `unit`: `pct`, `count`, `rank` (lower is better), `score` (1 = yes, 0 = no). `daysRequired` is 365 or 730: draw the hold bar from `daysHeld` and `daysRequired`.

```json
[{ "path": "economic", "labelAr": "القطب الاقتصادي", "met": false, "conditions": [{ "labelAr": "الحصة من الناتج العالمي", "value2000": 0.6, "now": 0.7, "target": 0.9, "unit": "pct", "met": false }], "daysHeld": 120, "daysRequired": 365 }]
```

### Free play: `victoryEnabled` ✅ (F1)
On `snapshot` and on every `delta`, next to `campaignMode`: `true` in a new campaign. The command `setVictoryConditions` changes it at any time, in historical and sandbox. It is saved.
- `false` is free play: no victory ever ends the campaign, `victoryProgress` and its days go on, and a campaign that was already won goes on (`victory.outcome` is `ongoing` again).
- `true` again: a hold that was already complete starts over, so the switch itself never ends the campaign.
- Defeat by internal collapse stays in both.

### `worldWar` ✅ (F4)
On `snapshot` and on every `delta`: `{ active, startedDay, blocs, playerBloc }`. `blocs` has two or three entries while it is on and is empty otherwise; `leader` and `members` are country indexes. `playerBloc` is the index in `blocs`, -1 when the player stands aside. `startedDay` is -1 before the first one.

The start, the warning before it and the end come as news. The player is asked in a news item with `needsDecision: true`: the ids of its choices are `worldwar:join:<bloc>` and `worldwar:neutral`, answered like any other news.

```json
{ "active": true, "startedDay": 1420, "blocs": [{ "nameAr": "تكتل الولايات المتحدة", "leader": 159, "members": [159, 55] }, { "nameAr": "تكتل روسيا", "leader": 134, "members": [134, 31] }], "playerBloc": -1 }
```

### `research` ✅ (E9)
`{ slots, slotsUsed, pointsPerMonth, sources, items, nextSlotAr?, scholarships }`. 49 items. `category`: `artillery`, `tanks`, `air`, `helicopters`, `navy`, `industry`. `timing`: `early`, `onTime`, `late`. `state`: `done`, `active`, `open`, `locked`. `daysNow` and `daysLeft` are real days at the current speed. `noteAr` says what the effect changes when the game has no such system. A `sources` entry can be negative («ضعف الاستقرار»).

```json
{ "slots": 2, "slotsUsed": 1, "pointsPerMonth": 7.2, "sources": [{ "labelAr": "حصة ثابتة من الناتج", "points": 5.2 }, { "labelAr": "الجامعات (ميزانية التعليم)", "points": 2 }], "nextSlotAr": "الخانة التالية: أكمل 4 أبحاث (أكملت 0) وارفع النقاط إلى 10", "scholarships": { "level": 0, "maxLevel": 2, "yearlyCostB": 0.09, "abroad": 0, "textAr": "لكل مستوى تدفع 0.05% من الناتج كل أول يناير…" }, "items": [{ "id": "at_fire_forget", "nameAr": "صواريخ أطلق وانسَ", "category": "artillery", "lineAr": "مضاد دروع", "year": 2005, "daysNow": 2500, "timing": "early", "effectAr": "ضد الدبابات +15%", "state": "locked", "reasonAr": "يحتاج: صواريخ موجهة بالسلك" }] }
```

### `palestine` ✅ (E14) — Palestine (E14)
`playerDetail.palestine`: `PalestineView`, or `null` when the player does not lead Palestine. Types in `src/sim-core/palestineView.ts`. There is no new command: the player acts through the tree (`startFocus`), research, forces and diplomacy.

| Field | Meaning |
| --- | --- |
| `status`, `statusAr`, `freedDate` | `occupied` or `free` |
| `gauges[]` | `unity`, `recognition`, `institutions`, `resilience`, `pressure`, `force`: `value`, `trend` (against last month), `target` (where it is heading), `factors` (what holds it up or down). For `pressure` lower is better |
| `controlPct`, `closurePct`, `clearanceHeldDays`, `divided` | area A, closed crossings, days left of the tax money held back, the split between Gaza and the West Bank |
| `divisions` | `have` and `limit` (`null` after liberation), `allies`: country ids |
| `ways[]` | `political`, `steadfast`, `military`: `pct` of the conditions, `ready`, `conditions[]` (`labelAr`, `have`, `need`, `met`), `stage` (talks or land handed over, with its own `pct`) |
| `bestWay`, `blockersAr`, `steps[]` | the closest way, the three biggest obstacles, the three most useful open decisions (`decisionId`, `gainAr`, `lossAr`) |
| `whatIf[decisionId]` | `{ gauge, delta, after, lasting }[]`, already with the smaller gain near the top |
| `conditionsAr[decisionId]` | why a decision is closed today, ready to print |
| `comparison[]` | `realDate` against `yourDate`; `status`: `same`, `earlier`, `later`, `changed` (did not happen here), `pending` |
| `background[]` | 1964–1999 for the opening screen |

New land: the zones `PSE_capital`, `PSE_nablus`, `PSE_hebron`, `PSE_gaza` (174 tiles in all). Gaza has no road to the West Bank. News keys: `palestine_free_*`, `palestine_ready_*`, `palestine_war_*`, `palestine_war_lost_*`. The research list has eight more items for Palestine only. `treeBlocks` may carry the new conditions `gauge:unity>=55`, `palestine:free` and several joined with ` & `: print `conditionsAr` instead.

## Commands (`PlayerCommand`)

| Command | Status | Example |
| --- | --- | --- |
| `setFrontPlan` | ✅ E3 | `{ "type": "setFrontPlan", "country": 137, "targetCountry": 71, "generalIds": [55], "frontTiles": ["SAU_hafar"], "goalTiles": ["IRQ_basra"] }` |
| `startFrontPlan` | ✅ E3 | `{ "type": "startFrontPlan", "country": 137, "planId": 1 }` |
| `pauseFrontPlan` | ✅ E3 | `{ "type": "pauseFrontPlan", "country": 137, "planId": 1 }` |
| `deleteFrontPlan` | ✅ E3 | `{ "type": "deleteFrontPlan", "country": 137, "planId": 1 }` |
| `occupyZone` | ✅ E2 | `{ "type": "occupyZone", "country": 137, "divisionIds": [412, 413], "zoneId": "IRQ_basra" }` |
| `acceptCeasefire` | ✅ E11 | `{ "type": "acceptCeasefire", "country": 137, "warId": 12 }` |
| `refuseCeasefire` | ✅ E11 | `{ "type": "refuseCeasefire", "country": 137, "warId": 12 }` |
| `transportDivisions` | ✅ E5 | `{ "type": "transportDivisions", "country": 157, "divisionIds": [9], "portZoneId": "KWT_capital" }`. All of the divisions sail or none; a refusal comes in `lastCommandError` in Arabic. On an enemy coast it is a landing. |
| `enactGovDecision` | ✅ E7 | `{ "type": "enactGovDecision", "country": 137, "decisionId": "anti_corruption" }` |
| `takeLoan` | ✅ E7 | `{ "type": "takeLoan", "country": 137, "amountB": 3.8 }` |
| `repayLoan` | ✅ E7 | `{ "type": "repayLoan", "country": 137, "amountB": 1 }` |
| `requestAutonomy` | ✅ E2B | `{ "type": "requestAutonomy", "country": 71 }` |
| `declareIndependence` | ✅ E2B | `{ "type": "declareIndependence", "country": 71 }` |
| `releaseSubject` | ✅ E2B | `{ "type": "releaseSubject", "country": 157, "subject": 71 }` |
| `supportIndependence` | ✅ E2B | `{ "type": "supportIndependence", "country": 72, "subject": 71 }` |
| `setVictoryConditions` | ✅ F1 | `{ "type": "setVictoryConditions", "country": 137, "enabled": false }` |
| `startResearch` | ✅ E9 | `{ "type": "startResearch", "country": 137, "itemId": "at_fire_forget" }` |
| `cancelResearch` | ✅ E9 | `{ "type": "cancelResearch", "country": 137, "itemId": "at_fire_forget" }` |
| `setScholarships` | ✅ E9 | `{ "type": "setScholarships", "country": 137, "level": 1 }` (0 to 2; paid each 1 January) |

`setFrontPlan`: `frontTiles` and `goalTiles` may be left out (every own tile touching the target, and the enemy zones behind them). `planId` changes an existing plan.

## Files

### `public/data/urban_areas.geojson` ✅ (E0)
City shapes (Polygon and MultiPolygon, WGS84), under 1.5 MB, made by `scripts/build-urban.mjs` from Natural Earth (public domain). The Middle East has every shape; elsewhere only large cities. `properties.km2` is the area.

```json
{ "type": "Feature", "properties": { "km2": 1412 }, "geometry": { "type": "Polygon", "coordinates": [[[46.61, 24.58], [46.63, 24.57], [46.64, 24.6], [46.61, 24.58]]] } }
```

## Developer mode ✅ (E13)

Off in every new campaign. `country` is always the player who gives the order. All go through the normal `COMMAND` path: `COMMAND_RESULT` says ok or not, and the Arabic reason is in `lastCommandError`. A bad value changes nothing. The first order that works sets `used` for good, and such a campaign never records a victory; the progress bars go on.

| Command | Example | Notes |
|---|---|---|
| `setDevMode` | `{ "type": "setDevMode", "country": 5, "on": true }` | The only one accepted while the mode is off. Off also cancels a jump and brings the fog back. |
| `devAdvance` | `{ "type": "devAdvance", "country": 5, "days": 90 }` | Runs real days; see `dev.job`. |
| `devAdvanceTo` | `{ "type": "devAdvanceTo", "country": 5, "date": "2003-03-20" }` | YYYY-MM-DD, after today, up to the end of 2040. |
| `devCancel` | `{ "type": "devCancel", "country": 5 }` | Stops the jump, or the scenario being built, where it is. |
| `devSetNation` | `{ "type": "devSetNation", "country": 5, "nation": 9, "values": { "treasury": 50, "stability": 20, "relations": { "with": 5, "value": -80 } } }` | Any of: treasury (-500..100000, USD billions), debt (0..300, % of GDP), stability (0..100), politicalPower (0..2000), manpower, inflation (-2..120), warWeariness (0..100), relations (-100..100), worldTension (0..100). `DEV_NATION_RANGES` exports the ranges. |
| `devSwitchPlayer` | `{ "type": "devSwitchPlayer", "country": 5, "nation": 9 }` | Answered with a full SNAPSHOT. Later commands carry the new `country`. |
| `devAddDivision` | `{ "type": "devAddDivision", "country": 5, "nation": 9, "templateId": "infantry_div", "zoneId": "IRQ_baghdad", "count": 3 }` | `tileId` in place of `zoneId` for one tile; neither: the capital. 1 to 50. On own or allied ground. |
| `devSetDivision` | `{ "type": "devSetDivision", "country": 5, "divisionId": 412, "organization": 10, "strength": 40 }` | Any division of any nation. |
| `devRemoveDivision` | `{ "type": "devRemoveDivision", "country": 5, "divisionId": 412 }` | Disbands it. |
| `devAddEquipment` | `{ "type": "devAddEquipment", "country": 5, "nation": 5, "equipmentType": "armor", "amount": 200 }` |  |
| `devAddShips` | `{ "type": "devAddShips", "country": 5, "nation": 5, "seaZoneId": "red_sea", "count": 12 }` | A new fleet of warships. |
| `devStartWar` | `{ "type": "devStartWar", "country": 5, "a": 9, "b": 5 }` | `a` attacks `b`. `"allies": true` calls the alliances in. |
| `devEndWar` | `{ "type": "devEndWar", "country": 5, "a": 9, "b": 5 }` | A ceasefire on the lines as they are. |
| `devSetZoneOwner` | `{ "type": "devSetZoneOwner", "country": 5, "zoneId": "IRQ_basra", "nation": 5, "mode": "occupied" }` | `occupied` needs a war with the holder; giving a zone back to its own nation does not. `annexed` never works on a capital. |
| `devOpenPeace` | `{ "type": "devOpenPeace", "country": 5, "loser": 9 }` | The loser must be at war. |
| `devFinish` | `{ "type": "devFinish", "country": 5, "kind": "construction" }` | `decision`, `construction`, `training`, `research`. Optional `nation`. |
| `devFireEvent` | `{ "type": "devFireEvent", "country": 5, "eventId": "sau_ev_riyadh" }` | An event of the decision trees, or `crisis:` with insurgency, unrest, debt, succession, border, terror or refugees. |
| `devReveal` | `{ "type": "devReveal", "country": 5, "on": true }` | Lifts the fog of the player's view only. |
| `devIgnoreTreeDates` | `{ "type": "devIgnoreTreeDates", "country": 5, "on": true }` | The player's tree decisions open whatever their dates. Other conditions still hold. State in `playerDetail.dev.ignoreTreeDates`. |
| `devLoadScenario` | `{ "type": "devLoadScenario", "country": 5, "scenarioId": "big_battle" }` | Replaces the campaign; answered with a full SNAPSHOT. A long one goes on as a time jump. |

Scenario ids (`DEV_SCENARIO_IDS`): `iraq_2003`, `player_loses_war`, `player_is_subject`, `stability_20`, `near_collapse`, `near_victory`, `big_battle`, `encirclement`, `peace_as_winner`, `landing`, `bankrupt`, `news_with_decision`.

### `playerDetail.dev`
Absent in a campaign that never used the mode. `scenario` is set while a scenario is still being built. The jump runs in slices of 30 ms, also while the game is paused, and the game is paused when it ends. Progress is `(day - fromDay) / (untilDay - fromDay)`. `choices` lists what was answered for the player (always the first option), and stays after the jump.

```json
{ "mode": true, "used": true, "reveal": false, "scenario": null,
  "job": { "running": false, "fromDay": 0, "untilDay": 213, "choices": [{ "day": 95, "headlineAr": "ضغوط أوبك", "choiceAr": "قيادة استقرار السوق وتهدئة الأسعار" }] } }
```

### `selectedDetail.aiInsight`
Only while the mode is on, for a foreign country. `plan` says what the nation works on (التعافي، النمو، اللحاق بالمنافسين، التسلح), since when, why, and whom it compares itself with; `available` is false before its first review. `decisions` are its last 12 events with what caused each. `wars` weighs a war against its three worst rivals today; `gains` and `costs` are percent of its yearly GDP.

```json
{ "plan": { "available": true, "textAr": "النمو (منذ 180 يومًا) — الوضع مستقر ولا خطر قريب. تقارن نفسها مع: سوريا، المغرب." },
  "decisions": [{ "day": 120, "kind": "sanctions_imposed", "target": 9, "becauseOf": [{ "day": 90, "kind": "relations_change" }] }],
  "wars": [{ "target": 9, "go": false, "winChance": 0.41, "net": -6.2, "reasonAr": "فرصة النصر ضعيفة أمام جيشها", "gains": [], "costs": [] }] }
```

For tests and agents: `npx tsx scripts/dev-scenario.ts big_battle --days=30` prints the key numbers as JSON (`--list`, `--save=<file>`, `--out=<file>`).
