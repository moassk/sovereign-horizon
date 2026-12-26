/** What a finished war cost and brought, for the screen (N3.3): losses first, then the spoils, the most important first. */
import { COUNTRIES } from '../data/countries';
import { getStrategicZoneById } from './theater';
import type { PeaceConference, War, WarSpoil, WarSummary, WarSummarySide, WorldState } from './types';

/** Finished wars kept. */
const KEPT = 12;
const nameAr = (c: number) => COUNTRIES[c]?.nameAr ?? '';
/** «for» a country: the article joins it. */
const forAr = (c: number) => (nameAr(c).startsWith('ال') ? `لل${nameAr(c).slice(2)}` : `ل${nameAr(c)}`);

function side(war: War, c: number): WarSummarySide {
  const l = war.casualties?.[c];
  return {
    country: c,
    killed: Math.max(0, Math.round((l?.men ?? 0) - (l?.recovered ?? 0))),
    recovered: Math.round(l?.recovered ?? 0),
    tanks: Math.round(l?.armor ?? 0),
    artillery: Math.round(l?.artillery ?? 0),
    aircraft: Math.round(l?.aircraft ?? 0),
    ships: Math.round(l?.ships ?? 0),
    divisions: l?.divisions ?? 0,
    captured: Math.round(l?.captured ?? 0),
  };
}

/** Called when a war ends, before its record is gone. `winner` is -1 for a peace. */
export function recordWarEnd(w: WorldState, war: War, winner: number): void {
  const sides: [WarSummarySide, WarSummarySide] = [side(war, war.attacker), side(war, war.defender)];
  const spoils: WarSpoil[] = sides
    .filter((s) => s.captured > 0)
    .map((s) => ({ kind: 'equipment' as const, country: s.country, value: s.captured, textAr: `${nameAr(s.country)} تغنم ${s.captured} قطعة سلاح` }));
  w.warSummaries.push({ warId: war.id, startDay: war.startDay, endDay: w.day, sides, surrendered: winner < 0 ? null : winner === war.attacker ? war.defender : war.attacker, resultAr: winner < 0 ? 'توقف القتال بالاتفاق' : `استسلمت ${nameAr(winner === war.attacker ? war.defender : war.attacker)}`, spoils });
  if (w.warSummaries.length > KEPT) w.warSummaries.splice(0, w.warSummaries.length - KEPT);
}

const ORDER: readonly WarSpoil['kind'][] = ['subject', 'land', 'reparations', 'demilitarized', 'equipment'];

/** The treaty is signed: what each winner got joins the summary of the war. */
export function recordSpoils(w: WorldState, conf: PeaceConference, overlord: number): void {
  // Several wars can end in one conference: the spoils stand in the summary of each.
  const enemies = new Set(conf.victors.map((v) => v.countryIndex));
  const found = w.warSummaries.filter((s) => s.warId === conf.warId || (s.endDay >= conf.openedDay - 1 && s.sides.some((x) => x.country === conf.loserIndex) && s.sides.some((x) => enemies.has(x.country))));
  const loserAr = nameAr(conf.loserIndex);
  const spoils: WarSpoil[] = [];
  if (overlord >= 0) spoils.push({ kind: 'subject', country: overlord, value: 1, textAr: `${loserAr} تصير دولة تابعة ${forAr(overlord)}` });
  for (const d of conf.demands) {
    if (d.type === 'annexZone' && d.zoneId) spoils.push({ kind: 'land', country: d.claimantIndex, value: d.effectiveCost, zoneId: d.zoneId, textAr: `${nameAr(d.claimantIndex)} تضم ${getStrategicZoneById(d.zoneId)?.nameAr ?? ''}` });
    else if (d.type === 'warReparations') spoils.push({ kind: 'reparations', country: d.claimantIndex, value: 1, textAr: `${loserAr} تدفع تعويضات ${forAr(d.claimantIndex)} ثلاث سنوات` });
    else if (d.type === 'demilitarize') spoils.push({ kind: 'demilitarized', country: d.claimantIndex, value: 1, textAr: `جيش ${loserAr} محدود ثلاث سنوات` });
  }
  for (const s of found) {
    s.spoils = [...s.spoils.filter((x) => x.kind === 'equipment'), ...spoils].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.value - a.value);
  }
}

/** Finished wars the player fought, the latest first. */
export const playerWarSummaries = (w: WorldState): WarSummary[] =>
  w.warSummaries.filter((s) => s.sides.some((x) => x.country === w.player)).slice().reverse();
