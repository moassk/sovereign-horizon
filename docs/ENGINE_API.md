# ENGINE_API — what the engine gives the UI

The contract between `src/sim-core` + `src/worker` (engine) and `src/ui` + `src/map` (UI). Fields and commands are only ever added. The types are exported from `src/sim-core`.

**Status:** ✅ works · 🟡 shown, but some numbers are still 0 · ⏳ the shape is fixed and the command answers `قريبًا`.

## How a refusal arrives

Every command answers `COMMAND_RESULT` with `{ id, ok: true }` or `{ id, ok: false, reason: 'cmd.error.commandRejected' }`. The Arabic reason is in `lastCommandError.messageAr`, in the DELTA sent just before the answer. A command that is not built yet:

```json
{ "code": "COMING_SOON", "messageAr": "قريبًا", "day": 12, "countryIndex": 137 }
```

## News keys worth knowing ✅ (E1)

News that asks nothing has one plain button (`choices.length === 1`, id `ack_neutral`). New kinds, all plain: `war_end_*` (a war of the player is over, whatever ended it), `decision_done_*` (a tree decision of the player is finished), `stability_warning`. The oil shock (`oil_*`) comes only for a new shock and names the price before, the price now and the cause.

## Fields in SNAPSHOT and DELTA

### `activeNewspaper.needsDecision` ✅ (E0)
`boolean`, optional. True only when the news concerns the player's nation and its choices differ in effect. Only this news holds the pause lock. Everything else belongs to the small icon.

```json
{ "id": 9, "key": "war_40_77_12", "category": "war", "needsDecision": false }
```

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

### `subjectStates` 🟡 (E0, full in E2B)
`SubjectStateView[]`, every subject state of the world. Until E2B `autonomy` stays 20, the terms are empty and the three ways to freedom are closed with `قريبًا`. `factors[].perMonth` is in autonomy points: positive raises it.

```json
[{ "subjectIndex": 71, "overlordIndex": 157, "startedDay": 1195, "autonomy": 34, "terms": { "incomeSharePct": 10, "maxMilSpendPct": 2, "textAr": ["10% من الدخل الشهري لأمريكا"] }, "factors": [{ "labelAr": "الاستقرار", "perMonth": 0.6 }], "freedomPaths": [{ "id": "peaceful", "available": false, "reasonAr": "الاستقلالية 34 من 100" }, { "id": "war", "available": false, "reasonAr": "تحتاج استقلالية 50" }, { "id": "overlordFall", "available": false, "reasonAr": "الدولة المهيمنة ما زالت قائمة" }] }]
```

## Fields in `playerDetail`

### `dealings.relationsWaitAr` and `dealings.peaceWaitAr` ✅ (E1)
`string | null`: why the player may not improve relations with this country, or offer it peace, yet. Each waits 30 days per country. Disable the button and show the text. The commands refuse with the same text.

```json
{ "relationsWaitAr": "حسّنت علاقتك مع مصر قبل أقل من 30 يومًا. انتظر 12 يومًا.", "peaceWaitAr": null }
```

### `divisionStatus` ✅ (E0)
`{ divisionId, status, daysToFull }[]`. `status`: `ready`, `moving`, `fighting`, `retreating`, `recovering`. `daysToFull` counts organization and strength at today's pace; 0 is whole, `null` means the nation lacks the men or equipment (or the division is a mercenary one).

```json
[{ "divisionId": 412, "status": "recovering", "daysToFull": 14 }]
```

### `warReports[].sides[].losses` 🟡 (E0, full in E4)
`{ killed, recovered, equipmentLost, equipmentCaptured, divisionsDestroyed }`, each `[low, guess, high]` (exact for the player and allies). `killed` and `equipmentLost` are real. The other three stay `[0, 0, 0]` until E4: hide them while they are 0.

```json
{ "killed": [1840, 1840, 1840], "recovered": [0, 0, 0], "equipmentLost": [312, 312, 312], "equipmentCaptured": [0, 0, 0], "divisionsDestroyed": [0, 0, 0] }
```

### `frontPlans` ⏳ (E3)
`FrontPlan[]`, empty until E3. `commanderId` is the only general, or the field marshal when `generalIds` has several. `state`: `preparing`, `attacking`, `paused`.

```json
[{ "id": 1, "countryIndex": 137, "generalIds": [55], "commanderId": 55, "targetIndex": 71, "frontTiles": ["SAU_hafar", "SAU_arar"], "goalTiles": ["IRQ_basra"], "arrowStart": "SAU_hafar", "arrowEnd": "IRQ_basra", "state": "preparing", "bonusPct": 8 }]
```

### `govDecisions` ⏳ (E7)
`GovDecisionView[]`, empty until E7. `category`: `internal`, `economy`, `army`, `diplomacy`, `gcc`. `cost` is political power.

```json
[{ "id": "anti_corruption", "nameAr": "حملة مكافحة الفساد", "category": "internal", "cost": 40, "days": 60, "cooldownDays": 365, "effectsAr": "-5 فساد إداري", "available": false, "reasonAr": "القوة السياسية غير كافية (المطلوب 40، المتوفر 12)." }]
```

### `loanQuotes` and `loanDebtB` ⏳ (E7)
Three sizes, in USD billions. `available` is false with `قريبًا` until E7. `loanDebtB` is what is still owed.

```json
{ "loanQuotes": [{ "amountB": 3.8, "interestPct": 6.4, "newDebtPct": 89.2, "available": false, "reasonAr": "قريبًا" }], "loanDebtB": 0 }
```

### `stabilityWarning` ✅ (E0)
`{ active, daysUnder10, daysLeft }`. `active` at stability 20 or less. `daysLeft` counts down to the internal collapse and is `null` while stability is 10 or more. The warning news (`key: "stability_warning"`, plain) comes once at 20 and can come again only after stability passed 25.

```json
{ "active": true, "daysUnder10": 30, "daysLeft": 150 }
```

### `treeOpensOn` ✅ (E0)
`Record<decisionId, 'yyyy-mm-dd'>`, only for the tree decisions with an opening date. While it is early, `treeBlocks[id]` is `{ "kind": "early", "date": "2016-04-25" }`.

```json
{ "sau_vision": "2016-04-25" }
```

### `victoryProgress` 🟡 (E0, hold and all 2000 values in E10)
Three paths: `economic`, `bloc`, `military`. Each has its `conditions`: `value2000` (or `null`), `now`, `target`, `met`. `unit`: `pct`, `count`, `rank` (lower is better), `score` (1 = yes, 0 = no). `daysRequired` is 0 until E10; then draw the hold bar from `daysHeld` and `daysRequired`.

```json
[{ "path": "economic", "labelAr": "القطب الاقتصادي", "met": false, "conditions": [{ "labelAr": "الحصة من الناتج العالمي", "value2000": 0.6, "now": 0.7, "target": 0.9, "unit": "pct", "met": false }], "daysHeld": 120, "daysRequired": 365 }]
```

### `research` ⏳ (E9)
`{ slots, slotsUsed, pointsPerMonth, sources, items }`, empty until E9. `category`: `artillery`, `tanks`, `air`, `helicopters`, `navy`, `industry`. `timing`: `early`, `onTime`, `late`. `state`: `done`, `active`, `open`, `locked`.

```json
{ "slots": 2, "slotsUsed": 1, "pointsPerMonth": 14, "sources": [{ "labelAr": "الناتج المحلي", "points": 9 }], "items": [{ "id": "at_fire_forget", "nameAr": "صواريخ أطلق وانسَ", "category": "artillery", "lineAr": "مضاد دروع", "year": 2005, "daysNow": 780, "timing": "early", "effectAr": "ضد الدبابات +15%", "state": "locked", "reasonAr": "يحتاج: صواريخ موجهة بالسلك" }] }
```

## Commands (`PlayerCommand`)

| Command | Status | Example |
| --- | --- | --- |
| `setFrontPlan` | ⏳ E3 | `{ "type": "setFrontPlan", "country": 137, "targetCountry": 71, "generalIds": [55], "frontTiles": ["SAU_hafar"], "goalTiles": ["IRQ_basra"] }` |
| `startFrontPlan` | ⏳ E3 | `{ "type": "startFrontPlan", "country": 137, "planId": 1 }` |
| `pauseFrontPlan` | ⏳ E3 | `{ "type": "pauseFrontPlan", "country": 137, "planId": 1 }` |
| `deleteFrontPlan` | ⏳ E3 | `{ "type": "deleteFrontPlan", "country": 137, "planId": 1 }` |
| `occupyZone` | ⏳ E2 | `{ "type": "occupyZone", "country": 137, "divisionIds": [412, 413], "zoneId": "IRQ_basra" }` |
| `transportDivisions` | ⏳ E5 | `{ "type": "transportDivisions", "country": 157, "divisionIds": [9], "portZoneId": "KWT_capital" }` |
| `enactGovDecision` | ⏳ E7 | `{ "type": "enactGovDecision", "country": 137, "decisionId": "anti_corruption" }` |
| `takeLoan` | ⏳ E7 | `{ "type": "takeLoan", "country": 137, "amountB": 3.8 }` |
| `repayLoan` | ⏳ E7 | `{ "type": "repayLoan", "country": 137, "amountB": 1 }` |
| `requestAutonomy` | ⏳ E2B | `{ "type": "requestAutonomy", "country": 71 }` |
| `declareIndependence` | ⏳ E2B | `{ "type": "declareIndependence", "country": 71 }` |
| `releaseSubject` | ⏳ E2B | `{ "type": "releaseSubject", "country": 157, "subject": 71 }` |
| `supportIndependence` | ⏳ E2B | `{ "type": "supportIndependence", "country": 72, "subject": 71 }` |
| `startResearch` | ⏳ E9 | `{ "type": "startResearch", "country": 137, "itemId": "at_fire_forget" }` |
| `cancelResearch` | ⏳ E9 | `{ "type": "cancelResearch", "country": 137, "itemId": "at_fire_forget" }` |

`setFrontPlan`: `frontTiles` and `goalTiles` may be left out (every own tile touching the target, and the enemy zones behind them). `planId` changes an existing plan.

## Files

### `public/data/urban_areas.geojson` ✅ (E0)
City shapes (Polygon and MultiPolygon, WGS84), under 1.5 MB, made by `scripts/build-urban.mjs` from Natural Earth (public domain). The Middle East has every shape; elsewhere only large cities. `properties.km2` is the area.

```json
{ "type": "Feature", "properties": { "km2": 1412 }, "geometry": { "type": "Polygon", "coordinates": [[[46.61, 24.58], [46.63, 24.57], [46.64, 24.6], [46.61, 24.58]]] } }
```
