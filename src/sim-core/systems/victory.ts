/**
 * Victory Condition Tracker:
 * 1) Economic Hegemony (الهيمنة الاقتصادية):
 *    Top-5 Global GDP OR >= 3.0x starting GDP, with Stability >= 75 and Debt <= 65%.
 * 2) Regional Superpower (القوة الإقليمية العظمى):
 *    #1 Military Power in own geoRegion + >= 2 Military Alliances + Stability >= 70 + >= 6 Completed Focuses.
 */
import { COUNTRIES } from '../../data/countries';
import { emitEvent } from '../causality';
import type { VictoryStatus, WorldState } from '../types';
import { clamp, countAlliances, militaryPower } from '../util';

export function computeVictoryStatus(w: WorldState): VictoryStatus {
  const p = w.player;
  if (p < 0 || p >= w.n) {
    return {
      achieved: false,
      path: 'none',
      economicPct: 0,
      regionalPct: 0,
      gdpRank: 0,
      gdpMultiple: 1,
      regionalMilRank: 0,
      allianceCount: 0,
      completedFocusCount: 0,
    };
  }

  const pGdp = w.gdpBillions[p];
  let gdpRank = 1;
  for (let i = 0; i < w.n; i++) {
    if (i !== p && w.gdpBillions[i] > pGdp) gdpRank++;
  }
  const gdpMultiple = pGdp / Math.max(0.1, w.initialGdp[p]);

  const region = COUNTRIES[p].geoRegion;
  const pMil = militaryPower(w, p);
  let regionalMilRank = 1;
  for (let i = 0; i < w.n; i++) {
    if (i !== p && COUNTRIES[i].geoRegion === region && militaryPower(w, i) > pMil) {
      regionalMilRank++;
    }
  }

  const allianceCount = countAlliances(w, p);
  const completedFocusCount = w.completedFocuses[p].length;

  // Economic path sub-scores (0..1 each)
  const econScaleScore = gdpRank <= 5 ? 1 : clamp((gdpMultiple - 1) / 2.0, 0, 1);
  const econStabScore = clamp(w.stability[p] / 75, 0, 1);
  const econDebtScore = w.debtToGdp[p] <= 65 ? 1 : clamp(1 - (w.debtToGdp[p] - 65) / 60, 0, 1);
  const economicPct = Math.round(((econScaleScore * 0.5 + econStabScore * 0.25 + econDebtScore * 0.25) * 100));
  const econDone = (gdpRank <= 5 || gdpMultiple >= 3.0) && w.stability[p] >= 75 && w.debtToGdp[p] <= 65;

  // Regional Superpower path sub-scores
  const milRankScore = regionalMilRank === 1 ? 1 : clamp(1 - (regionalMilRank - 1) / 6, 0.1, 0.85);
  const allyScore = clamp(allianceCount / 2, 0, 1);
  const regStabScore = clamp(w.stability[p] / 70, 0, 1);
  const focusScore = clamp(completedFocusCount / 6, 0, 1);
  const regionalPct = Math.round((milRankScore * 0.35 + allyScore * 0.2 + regStabScore * 0.2 + focusScore * 0.25) * 100);
  const regDone = regionalMilRank === 1 && allianceCount >= 2 && w.stability[p] >= 70 && completedFocusCount >= 6;

  let path: VictoryStatus['path'] = w.victory.path;
  let achieved = w.victory.achieved;
  if (!achieved) {
    if (econDone) {
      achieved = true;
      path = 'economic';
      emitEvent(w, 'victory_achieved', p, -1, [], 1, 'الهيمنة الاقتصادية');
    } else if (regDone) {
      achieved = true;
      path = 'regional';
      emitEvent(w, 'victory_achieved', p, -1, [], 2, 'القوة الإقليمية العظمى');
    }
  }

  return {
    achieved,
    path,
    economicPct: econDone ? 100 : economicPct,
    regionalPct: regDone ? 100 : regionalPct,
    gdpRank,
    gdpMultiple: Math.round(gdpMultiple * 100) / 100,
    regionalMilRank,
    allianceCount,
    completedFocusCount,
  };
}
