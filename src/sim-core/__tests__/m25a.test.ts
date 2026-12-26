import { finalizePeaceConference, openPeaceConference } from '../peaceConference';
import { overlordOf } from '../subjects';
import { deployFleet } from '../naval';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT } from '../types';
import { evaluateCountryVictory, holdDaysRequired, VICTORY_MIN_DAY } from '../victory';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID, getCountryProfile } from '../../data';
import {
  computeBudget,
  computeVictoryStatus,
  createDiffTracker,
  createWorld,
  endWar,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getIndustryUpgradeQuote,
  hashWorld,
  importWorldState,
  INTERNAL_COLLAPSE_DAYS,
  resolveNewspaperChoice,
  runDays,
  setPolicies,
  shiftEconomicCycle,
  startFocus,
  startWar,
  validateWorld,
} from '../index';

const STANDARD_HEAD_PORTRAITS: Record<string, string> = {
  SAU: 'sau_fahd',
  IRQ: 'irq_saddam',
  EGY: 'egy_mubarak',
  TUR: 'tur_ecevit',
  IRN: 'irn_khamenei',
  ARE: 'are_zayed',
  USA: 'usa_clinton',
  RUS: 'rus_putin',
  CHN: 'chn_jiang',
};

describe('M2.5-A — Campaign Loop, Victory/Loss + AI Race, World Pulse, Merged Finance & Portraits', () => {
  it('verifies DECISIONS.md exists and all 9 head-of-state portraitIds match exact standardized filenames', () => {
    expect(existsSync(resolve(process.cwd(), 'DECISIONS.md'))).toBe(true);

    for (const [cid, expectedPortrait] of Object.entries(STANDARD_HEAD_PORTRAITS)) {
      const profile = getCountryProfile(cid);
      const hos = profile.politicalLeaders.find((l) => l.isHeadOfState);
      expect(hos, `${cid} head of state`).toBeDefined();
      expect(hos?.portraitId, `${cid} portraitId`).toBe(expectedPortrait);
    }
  });

  it('tracks all 3 Victory Paths without Day-0 instant wins, plus Tier-1 AI Victory Race defeat', () => {
    // Nobody wins on Day 0 (even USA!)
    const w0 = createWorld(20000101);
    w0.player = COUNTRY_INDEX_BY_ID['USA'];
    const v0 = computeVictoryStatus(w0);
    expect(v0.outcome).toBe('ongoing');
    expect(v0.achieved).toBe(false);

    // Path 1: economic — 1.5x the 2000 share of world GDP, debt under 60%, stability 70
    const w1 = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w1.player = sau;
    w1.day = VICTORY_MIN_DAY;
    w1.gdpBillions[sau] = 4500;
    w1.debtToGdp[sau] = 48;
    w1.stability[sau] = 82;
    // Met today is not enough: the conditions have to hold for a year (E10).
    expect(computeVictoryStatus(w1).outcome).toBe('ongoing');
    w1.victoryHold.days.economic = holdDaysRequired(w1, sau);
    const v1 = computeVictoryStatus(w1);
    expect(v1.outcome).toBe('victory');
    expect(v1.achieved).toBe(true);
    expect(v1.path).toBe('economic');
    expect(v1.economicPct).toBe(100);
    // The campaign continues after victory
    w1.victory = v1;
    const day = w1.day;
    runDays(w1, 30);
    expect(w1.day).toBe(day + 30);
    expect(w1.victory.outcome).toBe('victory');

    // Path 2: regional leadership — lead the strongest defensive alliance of the region, 5+ members
    // (three more than in 2000, when the four other Gulf states already stood with the Saudis)
    const w2 = createWorld(20000101);
    w2.player = sau;
    w2.day = VICTORY_MIN_DAY;
    for (const id of ['ARE', 'KWT', 'QAT', 'OMN', 'BHR', 'JOR', 'LBN', 'EGY']) {
      const ally = COUNTRY_INDEX_BY_ID[id];
      if (ally === undefined) continue;
      w2.alliances[sau * w2.n + ally] = 1;
      w2.alliances[ally * w2.n + sau] = 1;
    }
    w2.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.fighters] = 100_000;
    w2.victoryHold.days.bloc = holdDaysRequired(w2, sau);
    const v2 = computeVictoryStatus(w2);
    expect(evaluateCountryVictory(w2, sau).achievedPath).toBe('bloc');
    expect(v2.allianceMembers).toBeGreaterThanOrEqual(5);
    expect(v2.outcome).toBe('victory');
    expect(v2.path).toBe('bloc');
    expect(v2.blocPct).toBe(100);

    // Path 3: security — chokepoints held, a top-3 army, the capital never lost
    const w3 = createWorld(20000101);
    w3.player = sau;
    w3.day = VICTORY_MIN_DAY;
    w3.fleets = [];
    w3.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.fighters] = 100_000;
    w3.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.warships] = 60;
    expect(computeVictoryStatus(w3).outcome).toBe('ongoing');
    deployFleet(w3, sau, 'strait_of_hormuz', 30, 0, 'supremacy');
    deployFleet(w3, sau, 'bab_el_mandeb', 30, 0, 'supremacy');
    expect(evaluateCountryVictory(w3, sau).achievedPath).toBe('military');
    w3.victoryHold.days.military = holdDaysRequired(w3, sau);
    const v3 = computeVictoryStatus(w3);
    expect(v3.chokepointsHeld).toBe(2);
    expect(v3.outcome).toBe('victory');
    expect(v3.path).toBe('military');
    w3.capitalLost[sau] = 1;
    w3.victoryHold.days.military = 0;
    expect(computeVictoryStatus(w3).militaryPct).toBeLessThan(100);

    // P1.3: Tier-1 AI reaching 100% Economic Hegemon must NEVER end the player's campaign
    const wAi = createWorld(20000101);
    wAi.player = sau;
    wAi.day = VICTORY_MIN_DAY;
    const chn = COUNTRY_INDEX_BY_ID['CHN'];
    wAi.gdpBillions[chn] = 9000;
    wAi.debtToGdp[chn] = 35;
    wAi.stability[chn] = 82;
    const vAi = computeVictoryStatus(wAi);
    expect(vAi.outcome).toBe('ongoing');
    expect(vAi.defeatReason).toBe('none');
    expect(vAi.winnerCountryIndex).toBe(-1);
    expect(evaluateCountryVictory(wAi, chn).economicPct).toBe(100);
    expect(vAi.topAiRival?.pct).toBe(100);
  });

  it('loses the campaign to Internal Collapse (180 days <10 stability), and a surrender makes the player a subject', () => {
    // Loss 1: Internal Collapse after 180 consecutive days of stability < 10
    const w1 = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w1.player = sau;
    w1.stability[sau] = 5;
    w1.inflation[sau] = 95;
    w1.debtToGdp[sau] = 260;
    w1.warWeariness[sau] = 90;
    for (let d = 0; d < INTERNAL_COLLAPSE_DAYS; d++) {
      w1.stability[sau] = 5;
      runDays(w1, 1);
    }
    expect(w1.victory.outcome).toBe('defeat');
    expect(w1.victory.defeatReason).toBe('internal_collapse');
    expect(w1.events.some((e) => e.kind === 'campaign_defeat')).toBe(true);

    // Loss 2 (P1.4): Military Collapse when player's capital falls in a lost war
    const w2 = createWorld(20000101);
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w2.player = sau;
    const war = startWar(w2, sau, irq);
    expect(war).not.toBeNull();
    // Minor war lost without losing capital/75% zones => no defeat
    endWar(w2, war!, 'defender');
    expect(computeVictoryStatus(w2).outcome).toBe('ongoing');
    // A surrender with the capital lost makes the player a subject: the campaign goes on (E2B).
    const war2 = startWar(w2, sau, irq);
    expect(war2).not.toBeNull();
    w2.zoneControl['SAU_riyadh'] = irq;
    const conf = openPeaceConference(w2, sau, war2!, irq);
    expect(conf).not.toBeNull();
    finalizePeaceConference(w2, conf!.id);
    const v2 = computeVictoryStatus(w2);
    expect(v2.outcome).toBe('ongoing');
    expect(v2.defeatReason).toBe('none');
    expect(overlordOf(w2, sau)).toBe(irq);
  });

  it('simulates Economic Cycles (BOOM/STABLE/SLOWDOWN/RECESSION) affecting budget, growth, causality, and newspaper', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    shiftEconomicCycle(w, 'BOOM', 'اختبار ازدهار');
    const budgetBoom = computeBudget(w, sau);
    expect(w.economicCycle).toBe('BOOM');
    expect(w.events.some((e) => e.kind === 'economic_cycle_shift')).toBe(true);

    shiftEconomicCycle(w, 'RECESSION', 'صدمة مالية اختبارية');
    const budgetRecession = computeBudget(w, sau);
    expect(w.economicCycle).toBe('RECESSION');
    expect(budgetRecession).toBeLessThan(budgetBoom);
    // Recession triggers a Major Newspaper event
    expect(w.activeNewspaper).not.toBeNull();
    expect(w.activeNewspaper?.category).toBe('economy');

    // Growth over 8 weeks is significantly weaker in RECESSION than in BOOM
    const wBoom = createWorld(20000777);
    wBoom.player = -1;
    wBoom.economicCycle = 'BOOM';
    wBoom.economicCycleNextShiftDay = 5000;
    runDays(wBoom, 56);

    const wRec = createWorld(20000777);
    wRec.player = -1;
    wRec.economicCycle = 'RECESSION';
    wRec.economicCycleNextShiftDay = 5000;
    runDays(wRec, 56);

    expect(wBoom.gdpTrendPct[sau]).toBeGreaterThan(wRec.gdpTrendPct[sau]);
  });

  it('verifies Merged Domestic Finance: Corruption revenue/cost penalties and 3-Pillar Budget mechanics', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    // 1. Corruption skims tax revenue and raises defense industry upgrade cost
    w.corruption[sau] = 20;
    const budgetClean = computeBudget(w, sau);
    const quoteClean = getIndustryUpgradeQuote(w, sau);

    w.corruption[sau] = 80;
    const budgetCorrupt = computeBudget(w, sau);
    const quoteCorrupt = getIndustryUpgradeQuote(w, sau);

    expect(budgetCorrupt).toBeLessThan(budgetClean);
    expect(quoteCorrupt.debtCostPct).toBeGreaterThan(quoteClean.debtCostPct);

    // 2. Security & Anti-Corruption high causes short-term elite friction when corruption >= 45 and lowers corruption monthly
    const stabBefore = w.stability[sau];
    const corrBefore = w.corruption[sau];
    setPolicies(w, sau, { secBudget: 2 });
    expect(w.stability[sau]).toBeLessThan(stabBefore);
    expect(w.events.some((e) => e.kind === 'budget_pillar_shift' && e.countryIndex === sau)).toBe(true);
    runDays(w, 65);
    expect(w.corruption[sau]).toBeLessThan(corrBefore);

    // 3. Education & R&D pillar accelerates Focus completion vs Low
    const wEduHigh = createWorld(20000333);
    const wEduLow = createWorld(20000333);
    wEduHigh.player = sau;
    wEduLow.player = sau;
    setPolicies(wEduHigh, sau, { eduBudget: 2 }, false);
    setPolicies(wEduLow, sau, { eduBudget: 0 }, false);
    startFocus(wEduHigh, sau, 'sau_dialogue');
    startFocus(wEduLow, sau, 'sau_dialogue');
    runDays(wEduHigh, 60);
    runDays(wEduLow, 60);
    expect(wEduHigh.completedFocuses[sau]).toContain('sau_dialogue');
    expect(wEduLow.completedFocuses[sau]).not.toContain('sau_dialogue');

    // 4. Social Welfare pillar increases fiscal cost but cushions stability under high inflation
    const wWelHigh = createWorld(20000444);
    const wWelLow = createWorld(20000444);
    wWelHigh.player = -1;
    wWelLow.player = -1;
    wWelHigh.inflation[sau] = 20;
    wWelLow.inflation[sau] = 20;
    setPolicies(wWelHigh, sau, { welfareBudget: 2 }, false);
    setPolicies(wWelLow, sau, { welfareBudget: 0 }, false);
    expect(computeBudget(wWelHigh, sau)).toBeLessThan(computeBudget(wWelLow, sau));
    runDays(wWelHigh, 125);
    runDays(wWelLow, 125);
    expect(wWelHigh.stability[sau]).toBeGreaterThan(wWelLow.stability[sau]);
  });

  it('triggers First-5-Minutes tailored Newspaper dilemma within months 3–6 and applies real choice tradeoffs', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    expect(w.earlyDilemmaDay).toBeGreaterThanOrEqual(90);
    expect(w.earlyDilemmaDay).toBeLessThanOrEqual(180);

    for (let d = 0; d < 180; d++) {
      runDays(w, 1);
      if (w.activeNewspaper) {
        if (w.activeNewspaper.category === 'dilemma') break;
        resolveNewspaperChoice(w, sau, w.activeNewspaper.id, w.activeNewspaper.choices[0].id);
      }
    }
    expect(w.activeNewspaper).not.toBeNull();
    expect(w.activeNewspaper?.category).toBe('dilemma');
    expect(w.activeNewspaper?.choices.length).toBeGreaterThanOrEqual(2);

    const ev = w.activeNewspaper!;
    const histBefore = w.newspaperHistory.length;
    const corrBefore = w.corruption[sau];
    const growthBefore = w.baseGrowthPct[sau];
    const choiceId = ev.choices[2]?.id ?? ev.choices[0].id;
    expect(resolveNewspaperChoice(w, sau, ev.id, choiceId)).toBe(true);
    expect(w.activeNewspaper).toBeNull();
    expect(w.newspaperHistory.length).toBe(histBefore + 1);
    expect(w.events.some((e) => e.kind === 'newspaper_decision')).toBe(true);
    if (choiceId === 'dilemma_opec_diversify') {
      expect(w.corruption[sau]).toBeLessThan(corrBefore);
      expect(w.baseGrowthPct[sau]).toBeGreaterThan(growthBefore);
    }
  });

  it('round-trips all M2.5-A fields through Save/Load and DiffTracker with byte-identical determinism', () => {
    const live = createWorld(20000888);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    live.player = sau;
    enqueueCommand(live, {
      type: 'setPolicy',
      country: sau,
      eduBudget: 2,
      secBudget: 2,
      welfareBudget: 0,
    });
    flushCommands(live);
    shiftEconomicCycle(live, 'SLOWDOWN', 'اختبار حفظ');
    runDays(live, 150);

    const tracker = createDiffTracker();
    const snap = tracker.snapshot(live, sau);
    expect(snap.economicCycle).toBe(live.economicCycle);
    expect(snap.fields.eduBudget[sau]).toBe(2);
    expect(snap.fields.secBudget[sau]).toBe(2);
    expect(snap.fields.welfareBudget[sau]).toBe(0);
    expect(snap.ledgerMilPower.length).toBe(live.n);
    expect(snap.ledgerPrevGdpRank.length).toBe(live.n);

    const serialized = JSON.parse(JSON.stringify(exportWorldState(live)));
    const restored = importWorldState(serialized);
    expect(restored.economicCycle).toBe(live.economicCycle);
    expect(restored.activeNewspaper?.id ?? null).toBe(live.activeNewspaper?.id ?? null);
    expect(restored.corruption[sau]).toBeCloseTo(live.corruption[sau], 6);
    expect(restored.eduBudget[sau]).toBe(2);

    runDays(live, 120);
    runDays(restored, 120);
    expect(hashWorld(restored)).toBe(hashWorld(live));
    expect(validateWorld(restored)).toEqual([]);
  });
});
