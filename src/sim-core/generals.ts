/**
 * Pure Headless Command Hierarchy Engine — Field Marshal & Generals (Phase 3-A).
 * - 1 Supreme Commander / Field Marshal per nation passing 50% of stat & trait bonuses to all subordinate generals.
 * - Generals list per nation, each able to command up to 4 divisions (freely reassignable by player).
 * - Stats (attack, defense, planning, logistics), combat XP, deterministic level-ups,
 *   and selectable traits (desertFox, armorExpert, logisticsWizard, fortressBuster).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { getCountryProfile } from '../data/profiles';
import type { CountryMetadata } from '../data/types';
import { emitEvent, getCause, setCause } from './causality';
import {
  CAUSE_SLOT,
  GENERAL_TRAITS,
  type DivisionUnit,
  type GeneralTraitId,
  type MilitaryOfficer,
  type WorldState,
} from './types';
import { clamp } from './util';

export const MAX_DIVISIONS_PER_GENERAL = 4;
export const MAX_GENERALS_PER_NATION = 8;
export const RECRUIT_GENERAL_PP_COST = 30;
export const FIELD_MARSHAL_PASS_THROUGH = 0.5;

export interface GeneralTraitDef {
  id: GeneralTraitId;
  nameAr: string;
  descAr: string;
  attackBonus: number;
  hardAttackBonus: number;
  defenseBonus: number;
  supplyReduction: number;
  fortAttackBonus: number;
  speedBonus: number;
}

export const GENERAL_TRAIT_DEFS: Readonly<Record<GeneralTraitId, GeneralTraitDef>> = {
  desertFox: {
    id: 'desertFox',
    nameAr: 'ثعلب الصحراء',
    descAr: '+12% هجوم و+8% سرعة حركة في العمليات المفتوحة والصحراوية',
    attackBonus: 0.12,
    hardAttackBonus: 0.04,
    defenseBonus: 0.04,
    supplyReduction: 0.04,
    fortAttackBonus: 0,
    speedBonus: 0.08,
  },
  armorExpert: {
    id: 'armorExpert',
    nameAr: 'خبير المدرعات',
    descAr: '+15% اختراق مدرع و+10% دفاع للوحدات المدرعة',
    attackBonus: 0.05,
    hardAttackBonus: 0.15,
    defenseBonus: 0.1,
    supplyReduction: 0,
    fortAttackBonus: 0.05,
    speedBonus: 0.04,
  },
  logisticsWizard: {
    id: 'logisticsWizard',
    nameAr: 'عبقري اللوجستيات',
    descAr: '-15% استهلاك الإمدادات و+8% تماسك ودفاع ميداني',
    attackBonus: 0,
    hardAttackBonus: 0,
    defenseBonus: 0.08,
    supplyReduction: 0.15,
    fortAttackBonus: 0,
    speedBonus: 0.04,
  },
  fortressBuster: {
    id: 'fortressBuster',
    nameAr: 'محطم الحصون',
    descAr: '+18% هجوم ضد التحصينات والمدن و+6% هجوم عام',
    attackBonus: 0.06,
    hardAttackBonus: 0.06,
    defenseBonus: 0,
    supplyReduction: 0,
    fortAttackBonus: 0.18,
    speedBonus: 0,
  },
};

export interface EffectiveOfficerBonuses {
  attack: number;
  defense: number;
  planning: number;
  logistics: number;
  attackBonusPct: number;
  hardAttackBonusPct: number;
  defenseBonusPct: number;
  supplyReductionPct: number;
  fortAttackBonusPct: number;
  speedBonusPct: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function sumTraitBonuses(traits: GeneralTraitId[], weight: number): {
  attackBonus: number;
  hardAttackBonus: number;
  defenseBonus: number;
  supplyReduction: number;
  fortAttackBonus: number;
  speedBonus: number;
} {
  let attackBonus = 0;
  let hardAttackBonus = 0;
  let defenseBonus = 0;
  let supplyReduction = 0;
  let fortAttackBonus = 0;
  let speedBonus = 0;
  for (const tid of traits) {
    const def = GENERAL_TRAIT_DEFS[tid];
    if (!def) continue;
    attackBonus += def.attackBonus * weight;
    hardAttackBonus += def.hardAttackBonus * weight;
    defenseBonus += def.defenseBonus * weight;
    supplyReduction += def.supplyReduction * weight;
    fortAttackBonus += def.fortAttackBonus * weight;
    speedBonus += def.speedBonus * weight;
  }
  return { attackBonus, hardAttackBonus, defenseBonus, supplyReduction, fortAttackBonus, speedBonus };
}

/**
 * Computes effective combat/logistics bonuses for a subordinate general,
 * combining 100% of their own stats & traits + 50% of their nation's Field Marshal's stats & traits.
 */
export function getEffectiveGeneralBonuses(
  w: WorldState,
  c: number,
  generalId: number,
): EffectiveOfficerBonuses | null {
  if (c < 0 || c >= w.n || !w.generals?.[c] || !w.fieldMarshals?.[c]) return null;
  const gen = w.generals[c].find((g) => g.id === generalId);
  if (!gen) return null;
  const fm = w.fieldMarshals[c];

  const effAttack = r2(gen.attack + fm.attack * FIELD_MARSHAL_PASS_THROUGH);
  const effDefense = r2(gen.defense + fm.defense * FIELD_MARSHAL_PASS_THROUGH);
  const effPlanning = r2(gen.planning + fm.planning * FIELD_MARSHAL_PASS_THROUGH);
  const effLogistics = r2(gen.logistics + fm.logistics * FIELD_MARSHAL_PASS_THROUGH);

  const gTr = sumTraitBonuses(gen.traits, 1.0);
  const fmTr = sumTraitBonuses(fm.traits, FIELD_MARSHAL_PASS_THROUGH);

  return {
    attack: effAttack,
    defense: effDefense,
    planning: effPlanning,
    logistics: effLogistics,
    attackBonusPct: r2(effAttack * 0.025 + effPlanning * 0.01 + gTr.attackBonus + fmTr.attackBonus),
    hardAttackBonusPct: r2(effAttack * 0.015 + gTr.hardAttackBonus + fmTr.hardAttackBonus),
    defenseBonusPct: r2(effDefense * 0.025 + gTr.defenseBonus + fmTr.defenseBonus),
    supplyReductionPct: r2(clamp(effLogistics * 0.02 + gTr.supplyReduction + fmTr.supplyReduction, 0, 0.45)),
    fortAttackBonusPct: r2(effPlanning * 0.015 + gTr.fortAttackBonus + fmTr.fortAttackBonus),
    speedBonusPct: r2(gTr.speedBonus + fmTr.speedBonus),
  };
}

/** Initializes 1 Field Marshal + 2 Generals per nation and assigns initial divisions cleanly. */
export function initializeCommandHierarchyForWorld(
  defs: readonly CountryMetadata[],
  divisions: DivisionUnit[][],
): {
  fieldMarshals: MilitaryOfficer[];
  generals: MilitaryOfficer[][];
  nextOfficerId: number;
} {
  const fieldMarshals: MilitaryOfficer[] = [];
  const generals: MilitaryOfficer[][] = [];
  let nextOfficerId = 1;

  defs.forEach((d, c) => {
    const profile = getCountryProfile(d.countryId);
    const cmds = profile.militaryCommanders;
    const baseStat = d.aiTier === 1 ? 4 : d.aiTier === 2 ? 3 : 2;
    const fmTrait: GeneralTraitId =
      d.doctrine === 'b'
        ? 'armorExpert'
        : d.doctrine === 'a'
          ? 'fortressBuster'
          : d.bloc === 'arab' || d.bloc === 'gcc' || d.regionId.startsWith('mena')
            ? 'desertFox'
            : 'logisticsWizard';

    const fm: MilitaryOfficer = {
      id: nextOfficerId++,
      countryIndex: c,
      nameAr: cmds[0]?.nameAr ? `المشير ${cmds[0].nameAr}` : `المشير الأعلى (${d.nameAr})`,
      role: 'fieldMarshal',
      level: d.aiTier === 1 ? 3 : 2,
      xp: 0,
      xpToNext: (d.aiTier === 1 ? 3 : 2) * 100,
      attack: baseStat,
      defense: baseStat,
      planning: baseStat,
      logistics: baseStat,
      traits: [fmTrait],
      availableTraitPoints: 0,
      assignedDivisionIds: [],
    };
    fieldMarshals.push(fm);

    const g1: MilitaryOfficer = {
      id: nextOfficerId++,
      countryIndex: c,
      nameAr: cmds[1]?.nameAr ? `اللواء ${cmds[1].nameAr}` : 'اللواء قائد الفيلق الأول',
      role: 'general',
      level: d.aiTier === 1 ? 2 : 1,
      xp: 0,
      xpToNext: (d.aiTier === 1 ? 2 : 1) * 100,
      attack: baseStat,
      defense: Math.max(1, baseStat - 1),
      planning: Math.max(1, baseStat - 1),
      logistics: Math.max(1, baseStat - 1),
      traits: [],
      availableTraitPoints: 0,
      assignedDivisionIds: [],
    };

    const g2: MilitaryOfficer = {
      id: nextOfficerId++,
      countryIndex: c,
      nameAr: cmds[2]?.nameAr ? `اللواء ${cmds[2].nameAr}` : 'اللواء قائد الفيلق الثاني',
      role: 'general',
      level: 1,
      xp: 0,
      xpToNext: 100,
      attack: Math.max(1, baseStat - 1),
      defense: baseStat,
      planning: Math.max(1, baseStat - 1),
      logistics: baseStat,
      traits: [],
      availableTraitPoints: 0,
      assignedDivisionIds: [],
    };

    const countryDivs = divisions[c] ?? [];
    for (const div of countryDivs) {
      if (g1.assignedDivisionIds.length < MAX_DIVISIONS_PER_GENERAL) {
        g1.assignedDivisionIds.push(div.id);
        div.generalId = g1.id;
      } else if (g2.assignedDivisionIds.length < MAX_DIVISIONS_PER_GENERAL) {
        g2.assignedDivisionIds.push(div.id);
        div.generalId = g2.id;
      }
    }

    generals.push([g1, g2]);
  });

  return { fieldMarshals, generals, nextOfficerId };
}

/** Assigns or unassigns a division to a subordinate general (max 4 divisions per general, freely reassignable). */
export function assignDivisionToGeneral(
  w: WorldState,
  c: number,
  divisionId: number,
  generalId: number | null,
): boolean {
  if (c < 0 || c >= w.n || !w.divisions?.[c] || !w.generals?.[c]) return false;
  const div = w.divisions[c].find((d) => d.id === divisionId);
  if (!div) return false;

  if (generalId !== null) {
    const targetGen = w.generals[c].find((g) => g.id === generalId);
    if (!targetGen) return false;
    if (div.generalId === generalId) return true;
    if (targetGen.assignedDivisionIds.length >= MAX_DIVISIONS_PER_GENERAL) return false;
  }

  // Remove from previous general if assigned
  if (div.generalId !== null) {
    const prevGen = w.generals[c].find((g) => g.id === div.generalId);
    if (prevGen) {
      prevGen.assignedDivisionIds = prevGen.assignedDivisionIds.filter((id) => id !== divisionId);
    }
    div.generalId = null;
  }

  // Assign to new general
  if (generalId !== null) {
    const targetGen = w.generals[c].find((g) => g.id === generalId)!;
    targetGen.assignedDivisionIds.push(divisionId);
    div.generalId = generalId;
  }
  return true;
}

/** Selects a trait for an officer (Field Marshal or General) when they have available trait points. */
export function selectOfficerTrait(
  w: WorldState,
  c: number,
  officerId: number,
  trait: GeneralTraitId,
): boolean {
  if (c < 0 || c >= w.n || !GENERAL_TRAITS.includes(trait)) return false;
  const fm = w.fieldMarshals?.[c];
  const officer =
    fm && fm.id === officerId ? fm : w.generals?.[c]?.find((g) => g.id === officerId);
  if (!officer) return false;
  if (officer.availableTraitPoints <= 0) return false;
  if (officer.traits.includes(trait)) return false;

  officer.traits.push(trait);
  officer.availableTraitPoints--;
  return true;
}

/** Recruits a new subordinate general for Political Power (up to 8 generals per nation). */
export function recruitGeneral(w: WorldState, c: number, customNameAr?: string): MilitaryOfficer | null {
  if (c < 0 || c >= w.n || !w.generals?.[c]) return null;
  if (w.generals[c].length >= MAX_GENERALS_PER_NATION) return null;
  if (w.politicalPower[c] < RECRUIT_GENERAL_PP_COST) return null;

  w.politicalPower[c] = Math.round((w.politicalPower[c] - RECRUIT_GENERAL_PP_COST) * 100) / 100;
  const idx = w.generals[c].length + 1;
  const gen: MilitaryOfficer = {
    id: w.nextOfficerId++,
    countryIndex: c,
    nameAr: (customNameAr || `اللواء قائد الفيلق ${idx}`).trim().slice(0, 64),
    role: 'general',
    level: 1,
    xp: 0,
    xpToNext: 100,
    attack: 2,
    defense: 2,
    planning: 2,
    logistics: 2,
    traits: [],
    availableTraitPoints: 0,
    assignedDivisionIds: [],
  };
  w.generals[c].push(gen);
  return gen;
}

function applyOfficerXp(w: WorldState, officer: MilitaryOfficer, xpGain: number): boolean {
  if (xpGain <= 0 || officer.level >= 10) return false;
  officer.xp = Math.round((officer.xp + xpGain) * 10) / 10;
  let leveled = false;
  while (officer.xp >= officer.xpToNext && officer.level < 10) {
    officer.xp = Math.round((officer.xp - officer.xpToNext) * 10) / 10;
    officer.level++;
    officer.xpToNext = officer.level * 100;
    leveled = true;

    // Deterministic stat progression cycling attack -> defense -> planning -> logistics
    const slot = (officer.id + officer.level) % 4;
    if (slot === 0) officer.attack = Math.min(10, officer.attack + 1);
    else if (slot === 1) officer.defense = Math.min(10, officer.defense + 1);
    else if (slot === 2) officer.planning = Math.min(10, officer.planning + 1);
    else officer.logistics = Math.min(10, officer.logistics + 1);

    // Unlock a selectable trait point at every even level (2, 4, 6, 8, 10)
    if (officer.level % 2 === 0 && officer.traits.length + officer.availableTraitPoints < GENERAL_TRAITS.length) {
      officer.availableTraitPoints++;
    }

    w.stats.officerLevelUps++;
    const id = emitEvent(
      w,
      'general_level_up',
      officer.countryIndex,
      -1,
      [getCause(w, officer.countryIndex, CAUSE_SLOT.war)],
      officer.level,
      `${officer.nameAr} (المستوى ${officer.level})`,
    );
    setCause(w, officer.countryIndex, CAUSE_SLOT.war, id);
  }
  return leveled;
}

/**
 * Awards combat XP during active wars to generals commanding divisions
 * and 50% of that XP to the nation's Field Marshal.
 */
export function awardCombatXp(w: WorldState, c: number, xpAmount: number): void {
  if (c < 0 || c >= w.n || xpAmount <= 0) return;
  const gens = w.generals?.[c];
  if (gens) {
    for (const g of gens) {
      if (g.assignedDivisionIds.length > 0) {
        applyOfficerXp(w, g, xpAmount);
      }
    }
  }
  const fm = w.fieldMarshals?.[c];
  if (fm) {
    applyOfficerXp(w, fm, xpAmount * FIELD_MARSHAL_PASS_THROUGH);
  }
}
