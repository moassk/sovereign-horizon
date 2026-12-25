import { COUNTRIES } from '../data/countries';
/**
 * Pure Headless Defense Industry (L0–L3) & National Tank Customizer Engine.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { researchMul } from './researchValues';
import { getCountryProfile } from '../data/profiles';
import type {
  DefenseIndustryLevel,
  TankArmor,
  TankCannon,
  TankCalculatedStats,
  TankDesignConfig,
  TankHull,
  TankTurret,
} from '../data/profiles/extendedTypes';
import { emitEvent, getCause, setCause } from './causality';
import { corruptionIndustryCostMul } from './economy';
import { triggerIndustryL3Newspaper } from './pulse';
import { CAUSE_SLOT, SAT_BIT, type IndustryUpgradeQuote, type SatelliteId, type WorldState } from './types';
import { isUnderAnySanctions } from './unsc';
import { clamp, commanderBonuses, leaderBonuses } from './util';

export const INDUSTRY_LEVEL_LABELS_AR: Record<DefenseIndustryLevel, string> = {
  0: 'استيراد كامل',
  1: 'تجميع مرخّص',
  2: 'شركة أبحاث وتطوير وطنية',
  3: 'تصميم سيادي وتصدير',
};

export const SATELLITE_LABELS_AR: Record<SatelliteId, string> = {
  sigint: 'قمر الاستطلاع والاتصالات',
  comms: 'قمر القيادة والربط',
  early_warning: 'قمر الإنذار المبكر',
};

export const ALL_SATELLITE_IDS: readonly SatelliteId[] = ['sigint', 'comms', 'early_warning'];

export function hasSatellite(w: WorldState, c: number, sat: SatelliteId): boolean {
  if (c < 0 || c >= w.n) return false;
  return (w.satellites[c] & SAT_BIT[sat]) !== 0;
}

export function getUnlockedSatellites(w: WorldState, c: number): SatelliteId[] {
  if (c < 0 || c >= w.n) return [];
  const mask = w.satellites[c];
  const out: SatelliteId[] = [];
  if (mask & SAT_BIT.sigint) out.push('sigint');
  if (mask & SAT_BIT.comms) out.push('comms');
  if (mask & SAT_BIT.early_warning) out.push('early_warning');
  return out;
}

export function unlockSatellite(
  w: WorldState,
  c: number,
  sat: SatelliteId,
  causeIds: Array<number | null> = [],
): boolean {
  if (c < 0 || c >= w.n) return false;
  const bit = SAT_BIT[sat];
  if ((w.satellites[c] & bit) !== 0) return false;
  w.satellites[c] |= bit;
  w.stats.satellitesUnlocked++;
  const id = emitEvent(
    w,
    'satellite_unlocked',
    c,
    -1,
    causeIds,
    getUnlockedSatellites(w, c).length,
    SATELLITE_LABELS_AR[sat],
  );
  setCause(w, c, CAUSE_SLOT.focus, id);
  return true;
}

export interface SatelliteBonuses {
  hasSigint: boolean;
  hasComms: boolean;
  hasEarlyWarning: boolean;
  reconAttackBonus: number;
  commsTempoBonus: number;
  blocResponsivenessBonus: number;
  earlyWarningInterceptMul: number;
  earlyWarningSurpriseReduction: number;
}

/** Computes active orbital satellite bonuses for combat, air defense, intel, and bloc coordination. */
export function getSatelliteBonuses(w: WorldState, c: number): SatelliteBonuses {
  const sigint = hasSatellite(w, c, 'sigint');
  const comms = hasSatellite(w, c, 'comms');
  const ew = hasSatellite(w, c, 'early_warning');
  return {
    hasSigint: sigint,
    hasComms: comms,
    hasEarlyWarning: ew,
    reconAttackBonus: sigint ? 0.08 : 0,
    commsTempoBonus: comms ? 0.07 : 0,
    blocResponsivenessBonus: comms ? 0.12 : 0,
    earlyWarningInterceptMul: ew ? 1.22 : 1.0,
    earlyWarningSurpriseReduction: ew ? 0.35 : 0,
  };
}

export const HIGH_TECH_PARTS = {
  turret: new Set<TankTurret>(['stealth']),
  cannon: new Set<TankCannon>(['130mm_rail']),
  armor: new Set<TankArmor>(['aps_radar']),
} as const;

const HULL_STATS: Record<TankHull, { fp: number; prot: number; cost: number; rel: number }> = {
  light: { fp: 0, prot: 22, cost: 2.1, rel: 94 },
  standard: { fp: 0, prot: 35, cost: 3.3, rel: 90 },
  heavy: { fp: 0, prot: 48, cost: 4.9, rel: 84 },
};

const TURRET_STATS: Record<TankTurret, { fp: number; prot: number; cost: number; rel: number }> = {
  eastern: { fp: 14, prot: 16, cost: 1.4, rel: -2 },
  western: { fp: 18, prot: 24, cost: 2.3, rel: 2 },
  stealth: { fp: 24, prot: 28, cost: 3.9, rel: -4 },
};

const CANNON_STATS: Record<TankCannon, { fp: number; prot: number; cost: number; rel: number }> = {
  '105mm': { fp: 32, prot: 0, cost: 0.9, rel: 4 },
  '120mm': { fp: 45, prot: 0, cost: 1.6, rel: 2 },
  '125mm_auto': { fp: 49, prot: 0, cost: 1.7, rel: -2 },
  '130mm_rail': { fp: 66, prot: 0, cost: 3.7, rel: -7 },
};

const ARMOR_STATS: Record<TankArmor, { fp: number; prot: number; cost: number; rel: number }> = {
  none: { fp: 0, prot: 0, cost: 0, rel: 2 },
  era_bricks: { fp: 0, prot: 15, cost: 0.65, rel: -1 },
  slat_cage: { fp: 0, prot: 10, cost: 0.35, rel: 0 },
  aps_radar: { fp: 5, prot: 26, cost: 2.2, rel: -4 },
};

export function listRestrictedHighTechParts(design: TankDesignConfig): string[] {
  const restricted: string[] = [];
  if (HIGH_TECH_PARTS.turret.has(design.turret)) restricted.push('stealth');
  if (HIGH_TECH_PARTS.cannon.has(design.cannon)) restricted.push('130mm_rail');
  if (HIGH_TECH_PARTS.armor.has(design.armor)) restricted.push('aps_radar');
  return restricted;
}

/** Cost of the reference design (standard hull, western turret, 120mm gun): one production line's worth. */
const REFERENCE_TANK_COST = 7.2;

/** A cheaper design comes off the lines faster, a dearer one slower. */
export function tankProductionMul(stats: TankCalculatedStats | null | undefined): number {
  return stats ? clamp(REFERENCE_TANK_COST / stats.cost, 0.6, 1.4) : 1;
}

/**
 * Pure deterministic stat calculation for the National Tank Customizer.
 * If the nation is under UN/major-power sanctions and uses high-tech imported subsystems,
 * applies a realistic Gen-1 domestic reliability penalty (-15%) and +25% R&D/unit cost surcharge.
 */
export function calculateTankStats(
  design: TankDesignConfig,
  underSanctions: boolean,
): TankCalculatedStats {
  const h = HULL_STATS[design.hull];
  const t = TURRET_STATS[design.turret];
  const c = CANNON_STATS[design.cannon];
  const a = ARMOR_STATS[design.armor];

  const restrictedParts = underSanctions ? listRestrictedHighTechParts(design) : [];
  const sanctionPenaltyApplied = underSanctions && restrictedParts.length > 0;

  const firepower = Math.round(clamp(h.fp + t.fp + c.fp + a.fp, 15, 100));
  const protection = Math.round(clamp(h.prot + t.prot + c.prot + a.prot, 15, 100));
  const rawCost = h.cost + t.cost + c.cost + a.cost;
  const cost = Math.round(rawCost * (sanctionPenaltyApplied ? 1.25 : 1.0) * 10) / 10;
  const rawRel = h.rel + t.rel + c.rel + a.rel - (sanctionPenaltyApplied ? 15 : 0);
  const reliability = Math.round(clamp(rawRel, 35, 99));

  return {
    firepower,
    protection,
    cost,
    reliability,
    sanctionPenaltyApplied,
    restrictedParts,
  };
}

/** Computes realistic GDP-scaled and sanction-adjusted cost & duration for upgrading Defense Industry. */
export function getIndustryUpgradeQuote(w: WorldState, c: number): IndustryUpgradeQuote {
  const currentLevel = clamp(w.industryLevel[c], 0, 3) as DefenseIndustryLevel;
  const daysLeft = w.industryUpgradeDaysLeft[c];
  if (currentLevel >= 3) {
    return {
      currentLevel,
      nextLevel: null,
      canUpgrade: false,
      inProgress: false,
      daysLeft: 0,
      debtCostPct: 0,
      durationDays: 0,
      reasonAr: 'بلغت الصناعة الدفاعية أعلى مستوى سيادي (المستوى 3)',
    };
  }

  const nextLevel = (currentLevel + 1) as DefenseIndustryLevel;
  const baseCost = nextLevel === 1 ? 3.5 : nextLevel === 2 ? 5.5 : 7.5;
  const baseDays = nextLevel === 1 ? 120 : nextLevel === 2 ? 180 : 240;

  const gdpFactor = clamp(Math.pow(160 / Math.max(20, w.gdpBillions[c]), 0.24), 0.5, 1.7);
  const underSanctions = isUnderAnySanctions(w, c);
  const sanctionCostMul = underSanctions ? 1.25 : 1.0;
  const sanctionTimeMul = underSanctions ? 1.35 : 1.0;

  const leader = leaderBonuses(w, c);
  const cmd = commanderBonuses(w, c);
  const discount = clamp(
    leader.domesticIndustryBonus + leader.researchBonus * 0.6 + cmd.techTransfer * 0.8,
    0,
    0.35,
  );

  const corruptionMul = corruptionIndustryCostMul(w.corruption[c]);
  const debtCostPct =
    Math.round(baseCost * gdpFactor * sanctionCostMul * corruptionMul * (1 - discount) * 10) / 10;
  const durationDays = Math.round(baseDays * sanctionTimeMul * (1 - discount * 0.7));

  if (daysLeft > 0) {
    return {
      currentLevel,
      nextLevel,
      canUpgrade: false,
      inProgress: true,
      daysLeft,
      debtCostPct,
      durationDays,
      reasonAr: `جاري تطوير البنية الصناعية (${daysLeft} يوماً متبقياً)`,
    };
  }

  if (w.debtToGdp[c] + debtCostPct > 295) {
    return {
      currentLevel,
      nextLevel,
      canUpgrade: false,
      inProgress: false,
      daysLeft: 0,
      debtCostPct,
      durationDays,
      reasonAr: 'سقف الدين السيادي يمنع تمويل الترقية حالياً',
    };
  }

  return {
    currentLevel,
    nextLevel,
    canUpgrade: true,
    inProgress: false,
    daysLeft: 0,
    debtCostPct,
    durationDays,
  };
}

export function startIndustryUpgrade(w: WorldState, c: number): boolean {
  const quote = getIndustryUpgradeQuote(w, c);
  if (!quote.canUpgrade || quote.nextLevel === null) return false;

  w.debtToGdp[c] = clamp(w.debtToGdp[c] + quote.debtCostPct, 0, 300);
  w.industryUpgradeDaysLeft[c] = quote.durationDays;

  const leader = leaderBonuses(w, c);
  const cmd = commanderBonuses(w, c);
  const id = emitEvent(
    w,
    'policy_change',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.debt)],
    quote.nextLevel,
    `بدء ترقية الصناعة الدفاعية إلى L${quote.nextLevel}`,
  );
  setCause(w, c, CAUSE_SLOT.debt, id);

  if (leader.domesticIndustryBonus > 0 || cmd.techTransfer > 0) {
    emitEvent(
      w,
      'leader_trait_impact',
      c,
      -1,
      [id],
      Math.round((leader.domesticIndustryBonus + cmd.techTransfer) * 100),
      'خفض كلفة ومدة التوطين الصناعي بفضل سمات القيادة ونقل التقنية',
    );
  }
  return true;
}

export function promoteIndustryLevel(
  w: WorldState,
  c: number,
  targetLevel: DefenseIndustryLevel,
  causeIds: Array<number | null> = [],
): boolean {
  const clamped = clamp(targetLevel, 0, 3) as DefenseIndustryLevel;
  if (w.industryLevel[c] >= clamped) return false;
  w.industryLevel[c] = clamped;
  w.industryUpgradeDaysLeft[c] = 0;
  w.stats.industryUpgrades++;

  // Upgrading defense industry increases domestic equipment share and weakens foreign arms leverage
  const targetDomestic = clamped === 3 ? 0.85 : clamped === 2 ? 0.55 : clamped === 1 ? 0.25 : 0.05;
  w.domesticEquipmentShare[c] = Math.max(w.domesticEquipmentShare[c], targetDomestic);

  const id = emitEvent(
    w,
    'industry_upgraded',
    c,
    -1,
    causeIds,
    clamped,
    INDUSTRY_LEVEL_LABELS_AR[clamped],
  );
  setCause(w, c, CAUSE_SLOT.focus, id);
  if (clamped === 3) {
    triggerIndustryL3Newspaper(w, c, id);
  }
  return true;
}

export function dailyIndustryTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const left = w.industryUpgradeDaysLeft[c];
    if (left <= 0) continue;
    const edu = Math.round(clamp(w.eduBudget[c], 0, 2));
    let step = 1;
    if (edu === 2 && (w.day + c) % 5 === 0) step = 2;
    else if (edu === 0 && (w.day + c) % 6 === 0) step = 0;
    const nextLeft = Math.max(0, left - step);
    w.industryUpgradeDaysLeft[c] = nextLeft;
    if (nextLeft === 0) {
      const next = Math.min(3, w.industryLevel[c] + 1) as DefenseIndustryLevel;
      promoteIndustryLevel(w, c, next, [getCause(w, c, CAUSE_SLOT.debt)]);
    }
  }
}

export function saveCustomTankDesign(w: WorldState, c: number, design: TankDesignConfig): boolean {
  const level = w.industryLevel[c];
  const second = researchMul(w, c, 'secondTank');
  if (level < 2 && second === 1) return false;

  const underSanctions = isUnderAnySanctions(w, c);
  const restricted = listRestrictedHighTechParts(design);
  // At L2 under active UNSC/major-power sanctions, imported high-tech parts are strictly locked.
  // At L3, domestic R&D can improvise Gen-1 versions with a -15% reliability penalty.
  if (underSanctions && level < 3 && restricted.length > 0) {
    return false;
  }

  const cleanName = design.nameAr.trim() || `دبابة وطنية — ${COUNTRIES[c]!.nameAr}`;
  const sanitized: TankDesignConfig = { ...design, nameAr: cleanName };
  const base = calculateTankStats(sanitized, underSanctions);
  const stats = { ...base, firepower: Math.round(base.firepower * second), protection: Math.round(base.protection * second) };

  w.customTank[c] = sanitized;
  w.customTankStats[c] = stats;
  w.customTankDesigned[c] = 1;
  // Deploying a national tank design increases domestic equipment share (+20%, up to 95%)
  w.domesticEquipmentShare[c] = clamp(w.domesticEquipmentShare[c] + 0.2, 0, 0.95);

  const id = emitEvent(
    w,
    'tank_designed',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.focus)],
    Math.round((stats.firepower + stats.protection) / 2),
    sanitized.nameAr,
  );
  setCause(w, c, CAUSE_SLOT.war, id);
  return true;
}

/** Multiplier applied to the Armor Force Package based on the nation's active Tank design (custom or baseline). */
export function tankArmorCombatMultiplier(w: WorldState, c: number): number {
  const stats = w.customTankStats[c];
  if (!stats) {
    const profile = getCountryProfile(w.ids[c]);
    const base = calculateTankStats(profile.defaultTankVisual, false);
    const score = (base.firepower * 0.55 + base.protection * 0.45) * (base.reliability / 100);
    return clamp(0.85 + score / 240, 0.85, 1.32);
  }
  const score = (stats.firepower * 0.55 + stats.protection * 0.45) * (stats.reliability / 100);
  return clamp(0.85 + score / 220, 0.85, 1.42);
}
