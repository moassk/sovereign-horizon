/**
 * Factories of occupied land (N3.3). When a zone falls, its share of the factories of the nation is in
 * ruins: nobody works in them. The occupier can repair them, and once the land has been held for a year
 * and is calm they and the companies there work for it. Land that returns home, or is annexed, gets
 * them back one by one.
 */
import { getStrategicZoneById, getCountryStrategicZones, getZoneOwner, getZoneSovereign } from './theater';
import { buildingPriceB } from './construction';
import { emitEvent, getCause } from './causality';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, CAUSE_SLOT, type OccupiedIndustryView, type WarRuin, type WorldState } from './types';

export const RUINS = {
  /** Days a repair takes, and its price against new factories. */
  repairDays: 180,
  repairPriceShare: 0.4,
  /** The land yields and works for its occupier only after this long, and below this resistance. */
  heldDays: 365,
  calmResistance: 30,
  /** Weeks between two factories that come back to land that is home again. */
  homeWeeksPerFactory: 6,
  /** What the companies of occupied land bring in a year, in percent of the GDP of the nation they are from, for all its land. */
  companyIncomePct: 1.5,
} as const;

const at = (c: number, type: 'civilianFactory' | 'militaryFactory') => c * BUILDING_TYPE_COUNT + BUILDING_INDEX[type];
const r2 = (v: number) => Math.round(v * 100) / 100;

function ruinZone(w: WorldState, zoneId: string, home: number, occupier: number): void {
  // Zones already lost took their share with them.
  const left = getCountryStrategicZones(home).filter((z) => !w.warRuins[z.id]).length;
  const share = (type: 'civilianFactory' | 'militaryFactory') => {
    const lost = Math.floor(w.buildings[at(home, type)] / Math.max(1, left));
    w.buildings[at(home, type)] -= lost;
    return lost;
  };
  w.warRuins[zoneId] = { home, occupier, civilian: share('civilianFactory'), military: share('militaryFactory'), repairDaysLeft: null, repaired: false, sinceDay: w.day };
}

export const daysHeld = (w: WorldState, zoneId: string): number => w.day - (w.zoneOccupation[zoneId]?.heldSinceDay ?? w.day);

/** Why repaired factories of a zone do not work for the occupier yet, or null when they do. */
function idleReasonAr(w: WorldState, zoneId: string, ruin: WarRuin): string | null {
  if (!ruin.repaired) return ruin.repairDaysLeft === null ? 'مدمرة وتحتاج إصلاحًا' : `قيد الإصلاح، باقٍ ${ruin.repairDaysLeft} يومًا`;
  const wait = RUINS.heldDays - daysHeld(w, zoneId);
  if (wait > 0) return `تعمل لك بعد ${wait} يومًا من السيطرة`;
  const resistance = w.zoneOccupation[zoneId]?.resistance ?? 0;
  return resistance >= RUINS.calmResistance ? `الثورات (${Math.round(resistance)}%) تمنع العمل، والمطلوب أقل من ${RUINS.calmResistance}%` : null;
}

/** Factories on occupied land that work for `c` today. */
export function occupiedFactories(w: WorldState, c: number, type: 'civilianFactory' | 'militaryFactory'): number {
  let sum = 0;
  for (const zoneId in w.warRuins) {
    const ruin = w.warRuins[zoneId];
    if (ruin.occupier !== c || !ruin.repaired || getZoneOwner(w, zoneId) !== c) continue;
    if (idleReasonAr(w, zoneId, ruin) === null) sum += type === 'civilianFactory' ? ruin.civilian : ruin.military;
  }
  return sum;
}

export const repairCostB = (w: WorldState, c: number, ruin: WarRuin): number =>
  r2((ruin.civilian * buildingPriceB(w, c, 'civilianFactory') + ruin.military * buildingPriceB(w, c, 'militaryFactory')) * RUINS.repairPriceShare);

export function repairOccupied(w: WorldState, c: number, zoneId: string): { ok: true } | { ok: false; reasonAr: string } {
  const no = (reasonAr: string) => ({ ok: false as const, reasonAr });
  const ruin = w.warRuins[zoneId];
  if (!ruin || ruin.occupier !== c || getZoneOwner(w, zoneId) !== c) return no('لا توجد مصانع مدمرة تحت سيطرتك في هذه المنطقة.');
  if (ruin.repaired) return no('المصانع مُصلحة بالفعل.');
  if (ruin.repairDaysLeft !== null) return no(`الإصلاح جارٍ، باقٍ ${ruin.repairDaysLeft} يومًا.`);
  const cost = repairCostB(w, c, ruin);
  if (w.treasury[c] < cost) return no(`الخزينة لا تكفي (المطلوب ${cost} مليار $).`);
  w.treasury[c] = r2(w.treasury[c] - cost);
  ruin.repairDaysLeft = RUINS.repairDays;
  return { ok: true };
}

/** Income of the companies on occupied land that works for `c`, for a week, in USD billions. */
function weeklyCompanyIncomeB(w: WorldState, ruin: WarRuin): number {
  return (w.gdpBillions[ruin.home] * RUINS.companyIncomePct) / 100 / 52 / Math.max(1, getCountryStrategicZones(ruin.home).length);
}

export function weeklyRuinsTick(w: WorldState): void {
  for (const zoneId of Object.keys(w.zoneControl).sort()) {
    const owner = getZoneOwner(w, zoneId);
    const home = getZoneSovereign(w, zoneId);
    if (owner === home || w.warRuins[zoneId] || !getStrategicZoneById(zoneId)) continue;
    ruinZone(w, zoneId, home, owner);
  }
  for (const zoneId of Object.keys(w.warRuins)) {
    const ruin = w.warRuins[zoneId];
    const owner = getZoneOwner(w, zoneId);
    if (owner === getZoneSovereign(w, zoneId)) {
      // Home again, or the winner's own land by treaty: repaired ones work at once, the others one by one.
      ruin.occupier = owner;
      const ready = ruin.repaired || (w.weeklyTicks + ruin.sinceDay) % RUINS.homeWeeksPerFactory === 0;
      const back = ruin.repaired ? Infinity : 1;
      if (ready) {
        const civilian = Math.min(back, ruin.civilian);
        const military = civilian > 0 && back === 1 ? 0 : Math.min(back, ruin.military);
        ruin.civilian -= civilian;
        ruin.military -= military;
        w.buildings[at(owner, 'civilianFactory')] += civilian;
        w.buildings[at(owner, 'militaryFactory')] += military;
      }
      if (ruin.civilian + ruin.military === 0) delete w.warRuins[zoneId];
      continue;
    }
    if (owner !== ruin.occupier) Object.assign(ruin, { occupier: owner, repaired: false, repairDaysLeft: null });
    if (ruin.repairDaysLeft !== null) {
      // Uprisings stop the work.
      if ((w.zoneOccupation[zoneId]?.resistance ?? 0) < 50) ruin.repairDaysLeft -= 7;
      if (ruin.repairDaysLeft <= 0) {
        ruin.repairDaysLeft = null;
        ruin.repaired = true;
        emitEvent(w, 'building_completed', owner, ruin.home, [getCause(w, owner, CAUSE_SLOT.war)], ruin.civilian + ruin.military, `إصلاح مصانع ${getStrategicZoneById(zoneId)?.nameAr ?? ''}`);
      }
    }
    if (idleReasonAr(w, zoneId, ruin) === null) w.treasury[owner] = Math.round((w.treasury[owner] + weeklyCompanyIncomeB(w, ruin)) * 1000) / 1000;
  }
}

/** Once a month the AI repairs what it can pay for easily. */
export function aiRepairOccupied(w: WorldState, c: number): void {
  for (const zoneId of Object.keys(w.warRuins).sort()) {
    const ruin = w.warRuins[zoneId];
    if (ruin.occupier !== c || ruin.repaired || ruin.repairDaysLeft !== null || getZoneOwner(w, zoneId) !== c || getZoneSovereign(w, zoneId) === c) continue;
    if (w.treasury[c] > repairCostB(w, c, ruin) * 4) repairOccupied(w, c, zoneId);
  }
}

export function buildOccupiedIndustry(w: WorldState, c: number): OccupiedIndustryView[] {
  return Object.keys(w.warRuins)
    .sort()
    .filter((id) => w.warRuins[id].occupier === c && getZoneOwner(w, id) === c && getZoneSovereign(w, id) !== c)
    .map((zoneId) => {
      const ruin = w.warRuins[zoneId];
      const reasonAr = idleReasonAr(w, zoneId, ruin);
      const resourceWait = Math.max(0, RUINS.heldDays - daysHeld(w, zoneId));
      return {
        zoneId,
        civilianFactories: ruin.civilian,
        militaryFactories: ruin.military,
        repairCostB: repairCostB(w, c, ruin),
        repairDaysLeft: ruin.repairDaysLeft,
        repaired: ruin.repaired,
        working: reasonAr === null,
        ...(reasonAr ? { reasonAr } : {}),
        companyIncomePerYearB: r2(weeklyCompanyIncomeB(w, ruin) * 52),
        resourcesInDays: resourceWait,
      };
    });
}
