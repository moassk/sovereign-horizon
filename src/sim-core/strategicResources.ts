/**
 * Pure Headless 5 Strategic Resources Engine & 2000 Historical Baseline (Phase 2-A).
 * Resources: oil, steel, aluminum, chromium, rareEarths.
 * Includes deficit tracking, stockpile caps, and monthly trade contracts
 * powered by Civilian Factories + Treasury (strictly blocked by sanctions/embargoes/war).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { plantFuelPerMonth } from './plants';
import { buildingPower } from './power';
import { ARMY_RESERVE, armyFuelPerMonth, collectAbroad, monthlyOilStockChange } from './fuel';
import { researchMul, researchValue } from './researchValues';
import { treeValue } from './systems/treeValues';
import { getCountryStrategicZones, getStrategicZoneById, getZoneOwner, capitalLatitude } from './theater';
import { getEquipmentCount } from './equipment';
import type { DefenseIndustryLevel } from '../data/profiles/extendedTypes';
import type { CountryMetadata } from '../data/types';
import { emitEvent, getCause, setCause } from './causality';
import { getCompanyBonuses } from './companies';
import { getAvailableCivilianFactories, getBuildingCount } from './construction';
import {
  CAUSE_SLOT,
  STRATEGIC_RESOURCES,
  STRATEGIC_RESOURCE_COUNT,
  STRATEGIC_RESOURCE_INDEX,
  type ResourceTradeContract,
  type StrategicResourceId,
  type StrategicResourceSummary,
  type WorldState,
} from './types';
import { hasActiveUnscMeasure } from './unsc';
import { clamp, findWar, hasSanctions, treasuryFloor } from './util';

export interface CoreResourceBaseline {
  oil: number;
  steel: number;
  aluminum: number;
  chromium: number;
  rareEarths: number;
  startTier: DefenseIndustryLevel;
  sanctionedOilCap?: number;
}

/** Exact Year-2000 historical baseline production & starting industrial tier (L0–L3) for the 9 core nations. */
export const CORE_RESOURCE_BASELINES_2000: Readonly<Record<string, CoreResourceBaseline>> = {
  SAU: { oil: 95, steel: 22, aluminum: 2, chromium: 3, rareEarths: 0, startTier: 0 },
  ARE: { oil: 55, steel: 8, aluminum: 48, chromium: 0, rareEarths: 0, startTier: 0 },
  BHR: { oil: 6, steel: 2, aluminum: 30, chromium: 0, rareEarths: 0, startTier: 0 },
  IRN: { oil: 72, steel: 30, aluminum: 10, chromium: 22, rareEarths: 2, startTier: 1 },
  IRQ: { oil: 45, steel: 3, aluminum: 0, chromium: 0, rareEarths: 0, startTier: 0, sanctionedOilCap: 45 },
  EGY: { oil: 20, steel: 24, aluminum: 18, chromium: 2, rareEarths: 0, startTier: 1 },
  TUR: { oil: 4, steel: 55, aluminum: 6, chromium: 68, rareEarths: 0, startTier: 1 },
  USA: { oil: 75, steel: 88, aluminum: 92, chromium: 12, rareEarths: 45, startTier: 3 },
  RUS: { oil: 85, steel: 82, aluminum: 78, chromium: 55, rareEarths: 20, startTier: 2 },
  CHN: { oil: 32, steel: 98, aluminum: 72, chromium: 10, rareEarths: 95, startTier: 2 },
};

export const STRATEGIC_RESOURCE_META: Readonly<
  Record<StrategicResourceId, { nameAr: string; unitPriceB: number }>
> = {
  oil: { nameAr: 'النفط والوقود', unitPriceB: 0.08 },
  steel: { nameAr: 'الفولاذ', unitPriceB: 0.06 },
  aluminum: { nameAr: 'الألمنيوم', unitPriceB: 0.07 },
  chromium: { nameAr: 'الكروم', unitPriceB: 0.09 },
  rareEarths: { nameAr: 'العناصر النادرة', unitPriceB: 0.14 },
};

const r2 = (v: number) => Math.round(v * 100) / 100;
export const OIL_EXPORTER_OUTPUT = 55;

/** Computes Year-2000 baseline strategic resource production for all nations. */
export function initializeStrategicResourceBaselines(defs: readonly CountryMetadata[]): Float64Array {
  const n = defs.length;
  const baseProd = new Float64Array(n * STRATEGIC_RESOURCE_COUNT);

  defs.forEach((d, c) => {
    const off = c * STRATEGIC_RESOURCE_COUNT;
    const core = CORE_RESOURCE_BASELINES_2000[d.countryId];
    if (core) {
      baseProd[off + 0] = core.oil;
      baseProd[off + 1] = core.steel;
      baseProd[off + 2] = core.aluminum;
      baseProd[off + 3] = core.chromium;
      baseProd[off + 4] = core.rareEarths;
      return;
    }

    // Scaled deterministic defaults for non-core nations
    const gdpScale = clamp(Math.log10(Math.max(2, d.gdpBillions)), 0.3, 4.0);
    const oil = d.energyBalance > 10 ? Math.round(clamp(d.energyBalance * 0.72, 2, 75)) : Math.round(clamp(gdpScale * 2.5, 0, 12));
    const steel = Math.round(clamp(gdpScale * (d.aiTier === 1 ? 16 : d.aiTier === 2 ? 8 : 2.5), 1, 68));
    const aluminum = Math.round(clamp(gdpScale * (d.aiTier === 1 ? 12 : d.aiTier === 2 ? 5 : 1.2), 0, 52));
    const chromium = d.countryId === 'ZAF' || d.countryId === 'KAZ' || d.countryId === 'IND' ? 42 : Math.round(clamp(gdpScale * (d.aiTier === 1 ? 3 : 1), 0, 14));
    const rareEarths = d.countryId === 'AUS' || d.countryId === 'IND' || d.countryId === 'BRA' ? 16 : d.aiTier === 1 ? 4 : 0;

    baseProd[off + 0] = oil;
    baseProd[off + 1] = steel;
    baseProd[off + 2] = aluminum;
    baseProd[off + 3] = chromium;
    baseProd[off + 4] = rareEarths;
  });

  return baseProd;
}

/** Returns true if a bilateral trade contract between importer and exporter is blocked by sanctions, UNSC embargo, or war. */
export function isResourceTradeBlocked(w: WorldState, importer: number, exporter: number): boolean {
  if (importer < 0 || exporter < 0 || importer >= w.n || exporter >= w.n || importer === exporter) return true;
  if (hasSanctions(w, importer, exporter) || hasSanctions(w, exporter, importer)) return true;
  if (findWar(w, importer, exporter)) return true;
  if (hasActiveUnscMeasure(w, importer, 'ARMS_EMBARGO_SANCTIONS')) return true;
  if (hasActiveUnscMeasure(w, exporter, 'ARMS_EMBARGO_SANCTIONS')) return true;
  return false;
}

export function getResourceStockpileCap(w: WorldState, c: number): number {
  const silos = getBuildingCount(w, c, 'fuelMunitionsSilo');
  return 100 + silos * 40;
}

/** Share of a contract that arrives: 1 unless its sea route was raided this week. */
export function raidedDeliveryShare(w: WorldState, importer: number, exporter: number): number {
  let share = 1;
  for (const r of w.convoyRoutes ?? []) {
    if (r.kind === 'trade' && r.status === 'raided' && r.ownerIndex === importer && r.partnerIndex === exporter) {
      share = Math.min(share, r.efficiency);
    }
  }
  // Transport planes fly part of what the raiders stopped at sea.
  if (share < 1) share += (1 - share) * 0.5 * Math.min(1, (getEquipmentCount(w, importer, 'transportPlanes') * researchMul(w, importer, 'airlift')) / 100);
  return share;
}

/** Fair market price of a unit a month: the base price, dearer when the world consumes more than it produces. */
export function getResourcePrice(w: WorldState, resource: StrategicResourceId): number {
  const ri = STRATEGIC_RESOURCE_INDEX[resource];
  let produced = 0;
  let consumed = 0;
  for (let c = 0; c < w.n; c++) {
    produced += w.resourceProd[c * STRATEGIC_RESOURCE_COUNT + ri];
    consumed += w.resourceCons[c * STRATEGIC_RESOURCE_COUNT + ri];
  }
  const base = STRATEGIC_RESOURCE_META[resource]?.unitPriceB ?? 0.08;
  return Math.round(base * clamp(consumed / Math.max(1, produced), 0.5, 2.5) * 1000) / 1000;
}

/** Recomputes effective production, consumption, net balance, and deficits across all nations. */
export function recomputeStrategicResources(w: WorldState): void {
  if (!w.resourceBaseProd || !w.resourceProd) return;
  const n = w.n;

  // Aggregate active trade imports/exports per nation & resource
  const imported = new Float64Array(n * STRATEGIC_RESOURCE_COUNT);
  const exported = new Float64Array(n * STRATEGIC_RESOURCE_COUNT);
  for (const tr of w.resourceTrades) {
    if (!tr.active) continue;
    const ri = STRATEGIC_RESOURCE_INDEX[tr.resource];
    // What a raided convoy route loses never reaches the importer.
    const delivered = raidedDeliveryShare(w, tr.importerIndex, tr.exporterIndex);
    imported[tr.importerIndex * STRATEGIC_RESOURCE_COUNT + ri] += r2(tr.amount * delivered);
    exported[tr.exporterIndex * STRATEGIC_RESOURCE_COUNT + ri] += tr.amount;
  }

  // What guarded occupied land yields to its occupier; the home nation loses the whole zone.
  for (const occ of Object.values(w.zoneOccupation ?? {})) {
    const home = occ.originalOwnerIndex;
    if (occ.occupierIndex === home || w.annexedZones[occ.zoneId]) continue;
    const share = 1 / Math.max(1, getCountryStrategicZones(home).length);
    for (let ri = 0; ri < STRATEGIC_RESOURCE_COUNT; ri++) {
      const whole = w.resourceBaseProd[home * STRATEGIC_RESOURCE_COUNT + ri] * share;
      imported[occ.occupierIndex * STRATEGIC_RESOURCE_COUNT + ri] += r2((whole * (occ.output ?? 0)) / 100);
      exported[home * STRATEGIC_RESOURCE_COUNT + ri] += whole;
    }
  }

  // Annexed land is the owner's own: its whole share, at once.
  for (const [zoneId, { owner }] of Object.entries(w.annexedZones)) {
    const home = getStrategicZoneById(zoneId)?.countryIndex;
    if (home === undefined || home === owner || w.zoneOccupation[zoneId]?.occupierIndex === home) continue;
    const share = 1 / Math.max(1, getCountryStrategicZones(home).length);
    for (let ri = 0; ri < STRATEGIC_RESOURCE_COUNT; ri++) {
      const whole = w.resourceBaseProd[home * STRATEGIC_RESOURCE_COUNT + ri] * share;
      exported[home * STRATEGIC_RESOURCE_COUNT + ri] += whole;
      if (getZoneOwner(w, zoneId) === owner) imported[owner * STRATEGIC_RESOURCE_COUNT + ri] += r2(whole);
    }
  }

  // Resources paid for with a pledged factory or company.
  for (const p of w.pledges) {
    const ri = STRATEGIC_RESOURCE_INDEX[p.resource];
    imported[p.owner * STRATEGIC_RESOURCE_COUNT + ri] += p.amount;
    exported[p.partner * STRATEGIC_RESOURCE_COUNT + ri] += p.amount;
  }

  const abroad = collectAbroad(w);
  for (let c = 0; c < n; c++) {
    const off = c * STRATEGIC_RESOURCE_COUNT;
    const compMul = getCompanyBonuses(w, c).resourceExtractionMul * researchMul(w, c, 'extraction');
    // Wells and mines of the country go on; what was built beside them needs electricity.
    const warMul = 1 - clamp(w.warDamage[c], 0, 0.45) * 0.55;
    const refineries = Math.max(0, getBuildingCount(w, c, 'refinery') - 1) * buildingPower(w, c, 'refinery');
    const extractors = Math.max(0, getBuildingCount(w, c, 'extractionSite') - 1) * buildingPower(w, c, 'extractionSite');
    const milFac = getBuildingCount(w, c, 'militaryFactory');
    const civFac = getBuildingCount(w, c, 'civilianFactory');
    const dock = getBuildingCount(w, c, 'navalDockyard');
    const ind = w.industryLevel[c];

    // Production: base + building additions, scaled by energyMining company, power & war damage
    let oilProd = (w.resourceBaseProd[off + 0] + refineries * 6) * compMul * warMul;
    // Historical Iraq sanctioned oil cap while UNSC embargo is active
    const core = CORE_RESOURCE_BASELINES_2000[w.ids[c]];
    if (core?.sanctionedOilCap !== undefined && hasActiveUnscMeasure(w, c, 'ARMS_EMBARGO_SANCTIONS')) {
      oilProd = Math.min(oilProd, core.sanctionedOilCap);
    }
    oilProd *= 1 + treeValue(w, c, 'oilProduction') / 100;
    const steelProd = (w.resourceBaseProd[off + 1] + extractors * 4) * compMul * warMul;
    const alumProd = (w.resourceBaseProd[off + 2] + extractors * 3) * compMul * warMul;
    const chromProd = (w.resourceBaseProd[off + 3] + extractors * 2.5) * compMul * warMul;
    const rareProd = (w.resourceBaseProd[off + 4] + extractors * 1.5) * compMul * warMul;

    w.resourceProd[off + 0] = r2(oilProd);
    w.resourceProd[off + 1] = r2(steelProd);
    w.resourceProd[off + 2] = r2(alumProd);
    w.resourceProd[off + 3] = r2(chromProd);
    w.resourceProd[off + 4] = r2(rareProd);

    // Consumption: driven by military/civilian factories, dockyards, industry tier & active war exposure
    const warBurn = 1 + w.warExposure[c] * 0.45;
    // Needs also follow the army, the population and the climate.
    const army = w.divisions?.[c]?.length ?? 0;
    // Burned from the stock: the armed forces and the gas plants.
    const fuelBurned = armyFuelPerMonth(w, c, abroad).total + plantFuelPerMonth(w, c);
    const people = Math.min(6, (w.populationM?.[c] ?? 0) / 100);
    const latitude = Math.abs(capitalLatitude(c));
    const climate = latitude > 50 || latitude < 25 ? 1 : 0;
    let oilCons = (civFac * 0.9 + milFac * 1.5 + dock * 1.2 + ind * 3 + people + climate) * warBurn * (1 - researchValue(w, c, 'oilUse') / 100) + fuelBurned;
    const steelCons = (civFac * 0.7 + milFac * 2.1 + dock * 1.8 + ind * 4 + army * 0.1) * warBurn;
    // An oil exporter is never short of its own oil in peacetime.
    if (w.resourceBaseProd[off] >= OIL_EXPORTER_OUTPUT && w.warExposure[c] === 0) {
      oilCons = Math.min(oilCons, Math.max(0, oilProd + imported[off] - exported[off]));
    }
    const alumCons = (milFac * 1.4 + dock * 0.9 + ind * 5) * warBurn;
    const chromCons = (milFac * 0.8 + dock * 0.7 + ind * 3.5) * warBurn;
    const rareCons = (milFac * 0.45 + ind * 4.5) * warBurn;

    w.resourceCons[off + 0] = r2(oilCons);
    w.resourceCons[off + 1] = r2(steelCons);
    w.resourceCons[off + 2] = r2(alumCons);
    w.resourceCons[off + 3] = r2(chromCons);
    w.resourceCons[off + 4] = r2(rareCons);

    for (let ri = 0; ri < STRATEGIC_RESOURCE_COUNT; ri++) {
      const idx = off + ri;
      const net = r2(w.resourceProd[idx] + imported[idx] - exported[idx] - w.resourceCons[idx]);
      w.resourceNet[idx] = net;
      w.resourceDeficit[idx] = net < 0 ? r2(-net) : 0;
    }
  }
}

export interface ResourceTradeQuote {
  canCreate: boolean;
  civFactoriesNeeded: number;
  monthlyCostBillions: number;
  exporterSurplus: number;
  reasonAr?: string;
}

/** Units sold at which a seller's next unit brings a quarter of the market price. */
const PRICE_DEPTH = 20;
/** Every nation may import this much of a resource for its reserves, whatever it needs. */
const RESERVE_IMPORTS = 10;

const soldBy = (w: WorldState, exporter: number, resource: StrategicResourceId): number =>
  w.resourceTrades.reduce((sum, t) => sum + (t.active && t.exporterIndex === exporter && t.resource === resource ? t.amount : 0), 0);

/**
 * The amount as the market values it: the more a nation already sells of a resource, the less each
 * new unit brings. Selling without end brings no more than PRICE_DEPTH units at full price.
 */
const saleVolume = (sold: number, amount: number): number =>
  PRICE_DEPTH * ((sold + amount) / (PRICE_DEPTH + sold + amount) - sold / (PRICE_DEPTH + sold));

/** What a nation would still import: its shortage and a quarter of its use, less what it already buys. */
export function importDemand(w: WorldState, c: number, ri: number): number {
  const i = c * STRATEGIC_RESOURCE_COUNT + ri;
  const resource = STRATEGIC_RESOURCES[ri];
  const bought = w.resourceTrades.reduce((sum, t) => sum + (t.active && t.importerIndex === c && t.resource === resource ? t.amount : 0), 0);
  const need = w.resourceCons[i] * 1.25 - (w.resourceNet[i] + w.resourceCons[i] - bought);
  return Math.max(0, Math.floor(Math.max(RESERVE_IMPORTS, need) - bought));
}

/** What resource contracts bring a nation each month, and what they cost it. */
export function contractFlows(w: WorldState, c: number): { salesB: number; purchasesB: number } {
  let salesB = 0;
  let purchasesB = 0;
  for (const t of w.resourceTrades ?? []) {
    if (!t.active) continue;
    if (t.exporterIndex === c) salesB += t.monthlyCostBillions;
    if (t.importerIndex === c) purchasesB += t.monthlyCostBillions;
  }
  return { salesB, purchasesB };
}

export function getResourceTradeQuote(
  w: WorldState,
  importer: number,
  exporter: number,
  resource: StrategicResourceId,
  amount: number,
  discountPct = 0,
): ResourceTradeQuote {
  const cleanAmount = Math.round(clamp(amount, 1, 80));
  const civFactoriesNeeded = Math.max(1, Math.ceil(cleanAmount / 8));
  const unitPrice = getResourcePrice(w, resource);
  const ri = STRATEGIC_RESOURCE_INDEX[resource];
  const marketCost = r2(unitPrice * saleVolume(soldBy(w, exporter, resource), cleanAmount));
  // A friend's discount is taken off the market price, to the million, so that small contracts feel it too.
  const monthlyCostBillions = discountPct > 0 ? Math.round(marketCost * (100 - discountPct) * 10) / 1000 : marketCost;

  if (importer < 0 || exporter < 0 || importer >= w.n || exporter >= w.n || importer === exporter) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus: 0,
      reasonAr: 'شريك تجاري غير صالح',
    };
  }

  const exporterSurplus = Math.max(0, w.resourceNet[exporter * STRATEGIC_RESOURCE_COUNT + ri]);

  if (isResourceTradeBlocked(w, importer, exporter)) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus,
      reasonAr: 'التبادل محظور بسبب العقوبات أو الحظر الأممي أو حالة الحرب',
    };
  }
  if (exporterSurplus < cleanAmount) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus,
      reasonAr: `فائض الدولة المصدّرة غير كافٍ (المتاح ${r2(exporterSurplus)})`,
    };
  }
  const demand = importDemand(w, importer, ri);
  if (cleanAmount > demand) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus,
      reasonAr:
        demand > 0
          ? `المشتري لا يحتاج أكثر من ${demand} من ${STRATEGIC_RESOURCE_META[resource].nameAr}`
          : `المشتري لا يحتاج ${STRATEGIC_RESOURCE_META[resource].nameAr} الآن`,
    };
  }
  const availCiv = getAvailableCivilianFactories(w, importer);
  if (availCiv < civFactoriesNeeded) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus,
      reasonAr: `المصانع المدنية المتاحة غير كافية (المطلوب ${civFactoriesNeeded})`,
    };
  }
  if (w.treasury[importer] < monthlyCostBillions) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus,
      reasonAr: `الرصيد النقدي لا يغطي كلفة العقد الشهري (${monthlyCostBillions} مليار $)`,
    };
  }
  const activeCount = w.resourceTrades.filter((t) => t.active && t.importerIndex === importer).length;
  if (activeCount >= 10) {
    return {
      canCreate: false,
      civFactoriesNeeded,
      monthlyCostBillions,
      exporterSurplus,
      reasonAr: 'الحد الأقصى لعقود الاستيراد النشطة (10 عقود)',
    };
  }

  return {
    canCreate: true,
    civFactoriesNeeded,
    monthlyCostBillions,
    exporterSurplus,
  };
}

export function createResourceTrade(
  w: WorldState,
  importer: number,
  exporter: number,
  resource: StrategicResourceId,
  amount: number,
  discountPct = 0,
): ResourceTradeContract | null {
  const cleanAmount = Math.round(clamp(amount, 1, 80));
  const quote = getResourceTradeQuote(w, importer, exporter, resource, cleanAmount, discountPct);
  if (!quote.canCreate) return null;

  const contract: ResourceTradeContract = {
    id: w.nextTradeContractId++,
    importerIndex: importer,
    exporterIndex: exporter,
    resource,
    amount: cleanAmount,
    civFactoriesAllocated: quote.civFactoriesNeeded,
    monthlyCostBillions: quote.monthlyCostBillions,
    startedDay: w.day,
    active: true,
  };
  w.resourceTrades.push(contract);
  w.stats.resourceTradesCreated++;
  recomputeStrategicResources(w);

  const id = emitEvent(
    w,
    'resource_trade_created',
    importer,
    exporter,
    [getCause(w, importer, CAUSE_SLOT.gdp)],
    cleanAmount,
    `${STRATEGIC_RESOURCE_META[resource].nameAr} (${cleanAmount})`,
  );
  setCause(w, importer, CAUSE_SLOT.gdp, id);
  return contract;
}

export function cancelResourceTrade(w: WorldState, country: number, contractId: number): boolean {
  const tr = w.resourceTrades.find(
    (t) => t.id === contractId && t.active && (t.importerIndex === country || t.exporterIndex === country),
  );
  if (!tr) return false;
  tr.active = false;
  recomputeStrategicResources(w);
  emitEvent(
    w,
    'resource_trade_cancelled',
    country,
    tr.importerIndex === country ? tr.exporterIndex : tr.importerIndex,
    [],
    tr.amount,
    STRATEGIC_RESOURCE_META[tr.resource].nameAr,
  );
  return true;
}

/** Aggregate military production penalty (0..0.38) caused by unmet strategic resource deficits. */
export function getResourceDeficitPenalty(w: WorldState, c: number): number {
  if (!w.resourceDeficit || c < 0 || c >= w.n) return 0;
  const off = c * STRATEGIC_RESOURCE_COUNT;
  let totalDeficit = 0;
  let totalCons = 0;
  for (let ri = 0; ri < STRATEGIC_RESOURCE_COUNT; ri++) {
    const deficit = w.resourceDeficit[off + ri];
    // Stockpiles buffer against immediate deficits
    const stock = Math.max(0, w.resourceStockpile[off + ri] - (ri === STRATEGIC_RESOURCE_INDEX.oil ? ARMY_RESERVE : 0));
    const bufferedDeficit = Math.max(0, deficit - stock * 0.25);
    totalDeficit += bufferedDeficit;
    totalCons += w.resourceCons[off + ri];
  }
  if (totalCons <= 0.1) return 0;
  return clamp((totalDeficit / totalCons) * 0.45, 0, 0.38);
}

/** Monthly settlement of strategic resource trade contracts, stockpiles & sanction/embargo enforcement. */
export function monthlyStrategicResourcesTick(w: WorldState): void {
  if (!w.resourceTrades) return;

  // Validate active contracts and settle monthly treasury transfers
  for (const tr of w.resourceTrades) {
    if (!tr.active) continue;
    if (isResourceTradeBlocked(w, tr.importerIndex, tr.exporterIndex)) {
      tr.active = false;
      emitEvent(
        w,
        'resource_trade_cancelled',
        tr.importerIndex,
        tr.exporterIndex,
        [],
        tr.amount,
        `إلغاء عقد ${STRATEGIC_RESOURCE_META[tr.resource].nameAr} بسبب العقوبات أو الحرب`,
      );
      continue;
    }
    if (w.treasury[tr.importerIndex] < tr.monthlyCostBillions) {
      tr.active = false;
      emitEvent(
        w,
        'resource_trade_cancelled',
        tr.importerIndex,
        tr.exporterIndex,
        [],
        tr.amount,
        `إلغاء عقد ${STRATEGIC_RESOURCE_META[tr.resource].nameAr} لعدم كفاية السيولة`,
      );
      continue;
    }
    w.treasury[tr.importerIndex] = r2(w.treasury[tr.importerIndex] - tr.monthlyCostBillions);
    w.treasury[tr.exporterIndex] = r2(clamp(w.treasury[tr.exporterIndex] + tr.monthlyCostBillions, treasuryFloor(w, tr.exporterIndex), 100_000));
  }

  // Prune old inactive contracts to keep state compact
  if (w.resourceTrades.length > 120) {
    w.resourceTrades = w.resourceTrades.filter((t) => t.active);
  }

  recomputeStrategicResources(w);

  // Update strategic resource stockpiles bounded by Fuel & Munitions Silo cap
  for (let c = 0; c < w.n; c++) {
    const cap = getResourceStockpileCap(w, c);
    const off = c * STRATEGIC_RESOURCE_COUNT;
    for (let ri = 0; ri < STRATEGIC_RESOURCE_COUNT; ri++) {
      const idx = off + ri;
      const delta = ri === STRATEGIC_RESOURCE_INDEX.oil ? monthlyOilStockChange(w, c) : w.resourceNet[idx] * 0.25;
      w.resourceStockpile[idx] = r2(clamp(w.resourceStockpile[idx] + delta, 0, cap));
    }
  }
}

export function getCountryStrategicResourceSummary(w: WorldState, c: number): StrategicResourceSummary[] {
  const cap = getResourceStockpileCap(w, c);
  const off = c * STRATEGIC_RESOURCE_COUNT;
  const imported = new Float64Array(STRATEGIC_RESOURCE_COUNT);
  const exported = new Float64Array(STRATEGIC_RESOURCE_COUNT);
  if (w.resourceTrades) {
    for (const tr of w.resourceTrades) {
      if (!tr.active) continue;
      const ri = STRATEGIC_RESOURCE_INDEX[tr.resource];
      if (tr.importerIndex === c) imported[ri] += tr.amount;
      if (tr.exporterIndex === c) exported[ri] += tr.amount;
    }
  }
  return STRATEGIC_RESOURCES.map((resource, ri) => ({
    resource,
    baseProd: w.resourceBaseProd ? w.resourceBaseProd[off + ri] : 0,
    prod: w.resourceProd ? w.resourceProd[off + ri] : 0,
    cons: w.resourceCons ? w.resourceCons[off + ri] : 0,
    imported: imported[ri],
    exported: exported[ri],
    net: w.resourceNet ? w.resourceNet[off + ri] : 0,
    deficit: w.resourceDeficit ? w.resourceDeficit[off + ri] : 0,
    stockpile: w.resourceStockpile ? w.resourceStockpile[off + ri] : 0,
    stockpileCap: cap,
  }));
}
