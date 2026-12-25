import { Mountain, Shield, Swords, Coins } from 'lucide-react';
import { TankSvg } from '../../assets/units/TankSvg';
import type { TankDesignConfig } from '../../data';
import { DESIGNER_U8_AR, DIVISION_DESIGNER_AR, daysAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { getGroundUnitSpriteSrc, DivisionIconSvg, UnitSprite } from '../../map/unitSprites';
import {
  ARMOR_BREAKTHROUGH,
  BATTALION_DEFS,
  SUPPORT_COMPANY_DEFS,
  getArmorShare,
  type BattalionType,
  type DivisionStats,
  type SupportCompanyType,
} from '../../sim-core';

export interface DivisionStatsDiff {
  hasChanges: boolean;
  manpowerCost: number;
  equipmentTotal: number;
  trainingDays: number;
  softAttack: number;
  hardAttack: number;
  defense: number;
  organization: number;
  speed: number;
  supplyUse: number;
}

export interface TerrainChipMod {
  id: 'mountain' | 'urban' | 'amphibious' | 'airdrop';
  labelAr: string;
  pct: number;
}

function sumEquipment(stats: DivisionStats): number {
  const e = stats.equipmentCost;
  return e.infantryGear + e.armor + e.artillery + e.supportGear;
}

/** Exact numeric difference between the saved template stats and the current unsaved draft. */
export function computeTemplateDiff(
  baseStats: DivisionStats | null,
  draftStats: DivisionStats,
): DivisionStatsDiff {
  if (!baseStats) {
    return {
      hasChanges: false,
      manpowerCost: 0,
      equipmentTotal: 0,
      trainingDays: 0,
      softAttack: 0,
      hardAttack: 0,
      defense: 0,
      organization: 0,
      speed: 0,
      supplyUse: 0,
    };
  }
  const round1 = (v: number) => Math.round(v * 10) / 10;
  const diff: DivisionStatsDiff = {
    hasChanges: false,
    manpowerCost: Math.round(draftStats.manpowerCost - baseStats.manpowerCost),
    equipmentTotal: Math.round(sumEquipment(draftStats) - sumEquipment(baseStats)),
    trainingDays: Math.round(draftStats.trainingDays - baseStats.trainingDays),
    softAttack: round1(draftStats.softAttack - baseStats.softAttack),
    hardAttack: round1(draftStats.hardAttack - baseStats.hardAttack),
    defense: round1(draftStats.defense - baseStats.defense),
    organization: round1(draftStats.organization - baseStats.organization),
    speed: round1(draftStats.speed - baseStats.speed),
    supplyUse: round1(draftStats.supplyUse - baseStats.supplyUse),
  };
  diff.hasChanges = Object.entries(diff).some(([k, v]) => k !== 'hasChanges' && v !== 0);
  return diff;
}

/** Computes real terrain modifiers from the existing battalion and support definitions (no invented stats). */
export function computeTerrainModifiers(
  battalions: readonly BattalionType[],
  supportCompanies: readonly SupportCompanyType[],
): TerrainChipMod[] {
  const count = Math.max(1, battalions.length);
  let mountain = 0;
  let urban = 0;
  let amphibious = 0;
  let airdrop = 0;
  for (const b of battalions) {
    const tb = BATTALION_DEFS[b].terrainBonus;
    mountain += tb.mountain;
    urban += tb.urban;
    amphibious += tb.amphibious;
    airdrop += tb.airdrop;
  }
  mountain /= count;
  urban /= count;
  amphibious /= count;
  airdrop /= count;

  for (const s of supportCompanies) {
    const sd = SUPPORT_COMPANY_DEFS[s];
    urban += sd.urbanBonus;
    amphibious += sd.amphibiousBonus;
  }

  return [
    { id: 'mountain', labelAr: DESIGNER_U8_AR.terrainLabels.mountain, pct: Math.round(mountain * 100) },
    { id: 'urban', labelAr: DESIGNER_U8_AR.terrainLabels.urban, pct: Math.round(urban * 100) },
    { id: 'amphibious', labelAr: DESIGNER_U8_AR.terrainLabels.amphibious, pct: Math.round(amphibious * 100) },
    { id: 'airdrop', labelAr: DESIGNER_U8_AR.terrainLabels.airdrop, pct: Math.round(airdrop * 100) },
  ];
}

function fmtNum(v: number): string {
  return Math.round(v).toLocaleString('en-US');
}

function DiffBadge({ value, invertGood = false, suffix = '' }: { value: number; invertGood?: boolean; suffix?: string }) {
  if (value === 0) return null;
  const good = invertGood ? value < 0 : value > 0;
  const sign = value > 0 ? '+' : '';
  return (
    <span
      className={`mr-1 font-mono text-[11px] font-extrabold tabular-nums ${
        good ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      <Bidi>
        ({sign}
        {Math.abs(value) >= 1000 ? fmtNum(value) : value}
        {suffix})
      </Bidi>
    </span>
  );
}

function StatRow({
  label,
  value,
  diff = 0,
  invertGood = false,
  diffSuffix = '',
  title,
}: {
  label: string;
  value: string | number;
  diff?: number;
  invertGood?: boolean;
  diffSuffix?: string;
  title?: string;
}) {
  return (
    <div
      title={title}
      className="flex items-center justify-between gap-2 rounded bg-surface/80 px-2 py-1 text-[11px]"
    >
      <span className="text-slate-400">{label}</span>
      <span className="font-mono font-bold tabular-nums text-slate-100">
        <Bidi>{value}</Bidi>
        <DiffBadge value={diff} invertGood={invertGood} suffix={diffSuffix} />
      </span>
    </div>
  );
}

interface DivisionStatsPanelProps {
  draftStats: DivisionStats;
  baseStats: DivisionStats | null;
  battalions: readonly BattalionType[];
  supportCompanies: readonly SupportCompanyType[];
  activeTank: TankDesignConfig;
  countryId: string;
}

/**
 * Right-hand stats summary for the HOI4-style Division Designer:
 * - Soldier or Tank showcase image
 * - Three grouped stat cards: Basic, Combat, Cost (with live green/red diff before saving)
 * - Terrain chips with +/- modifiers
 */
export function DivisionStatsPanel({
  draftStats,
  baseStats,
  battalions,
  supportCompanies,
  activeTank,
  countryId,
}: DivisionStatsPanelProps) {
  const diff = computeTemplateDiff(baseStats, draftStats);
  const terrains = computeTerrainModifiers(battalions, supportCompanies);
  const hasArmor = battalions.includes('armor');
  const eqTotal = sumEquipment(draftStats);
  const primaryKind = hasArmor ? 'armor' : battalions[0] ?? 'infantry';
  const soldierSprite = getGroundUnitSpriteSrc(primaryKind, countryId);

  return (
    <div className="space-y-2.5">
      {/* Soldier or Tank Visual Showcase */}
      <div className="rounded-lg border border-gold/40 bg-surface/90 p-2 text-center">
        <div className="mb-1 text-[11px] font-bold text-gold">
          {hasArmor ? DESIGNER_U8_AR.tankShowcase : DESIGNER_U8_AR.soldierShowcase}
        </div>
        {hasArmor ? (
          <>
            <TankSvg config={activeTank} className="mx-auto h-16 w-full max-w-[210px]" />
            <div className="text-[11px] font-bold text-slate-200">{activeTank.nameAr}</div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center">
            <UnitSprite
              src={soldierSprite}
              alt={DESIGNER_U8_AR.soldierShowcase}
              className="h-16 w-16 object-contain"
              fallback={<DivisionIconSvg kind={primaryKind} className="h-10 w-14 text-sky-300" />}
            />
          </div>
        )}
      </div>

      {diff.hasChanges && (
        <div className="rounded-md border border-sky-500/40 bg-sky-500/12 px-2 py-1 text-center text-[11px] font-bold text-sky-200">
          {DESIGNER_U8_AR.unsavedChanges}
        </div>
      )}

      {/* Three Stat Groups: Basic, Combat, Cost */}
      <div className="grid grid-cols-1 gap-2">
        {/* 1. Basic */}
        <div className="space-y-1 rounded-lg border border-border bg-panel/80 p-2">
          <div className="flex items-center gap-1 text-[11px] font-extrabold text-sky-300">
            <Shield size={12} />
            <span>{DESIGNER_U8_AR.groupBasic}</span>
          </div>
          <StatRow label="التنظيم" value={draftStats.organization} diff={diff.organization} />
          <StatRow label="السرعة" value={draftStats.speed} diff={diff.speed} />
          <StatRow label="استهلاك الإمداد" value={draftStats.supplyUse} diff={diff.supplyUse} invertGood />
        </div>

        {/* 2. Combat */}
        <div className="space-y-1 rounded-lg border border-border bg-panel/80 p-2">
          <div className="flex items-center gap-1 text-[11px] font-extrabold text-rose-300">
            <Swords size={12} />
            <span>{DESIGNER_U8_AR.groupCombat}</span>
          </div>
          <StatRow label="هجوم على المشاة" value={draftStats.softAttack} diff={diff.softAttack} />
          <StatRow label="هجوم على المدرعات" value={draftStats.hardAttack} diff={diff.hardAttack} />
          <StatRow label="الدفاع" value={draftStats.defense} diff={diff.defense} />
          <StatRow
            label={DIVISION_DESIGNER_AR.breakthrough}
            value={`${Math.round(ARMOR_BREAKTHROUGH * getArmorShare(draftStats) * 100)}%`}
            title={DIVISION_DESIGNER_AR.breakthroughTitle}
          />
        </div>

        {/* 3. Cost */}
        <div className="space-y-1 rounded-lg border border-border bg-panel/80 p-2">
          <div className="flex items-center gap-1 text-[11px] font-extrabold text-amber-300">
            <Coins size={12} />
            <span>{DESIGNER_U8_AR.groupCost}</span>
          </div>
          <StatRow
            label="الجنود"
            value={fmtNum(draftStats.manpowerCost)}
            diff={diff.manpowerCost}
            invertGood
          />
          <StatRow
            label={DESIGNER_U8_AR.totalEquipment}
            value={fmtNum(eqTotal)}
            diff={diff.equipmentTotal}
            invertGood
          />
          <StatRow
            label="مدة التدريب"
            value={daysAr(draftStats.trainingDays)}
            diff={diff.trainingDays}
            invertGood
            diffSuffix=" ي"
          />
          <div className="pt-0.5 text-[11px] text-slate-400">
            <Bidi>
              مشاة {draftStats.equipmentCost.infantryGear} · مدرعات {draftStats.equipmentCost.armor} · مدفعية{' '}
              {draftStats.equipmentCost.artillery} · دعم {draftStats.equipmentCost.supportGear}
            </Bidi>
          </div>
        </div>
      </div>

      {/* Terrain Chips */}
      <div className="rounded-lg border border-border bg-panel/80 p-2">
        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-extrabold text-emerald-300">
          <Mountain size={12} />
          <span>{DESIGNER_U8_AR.terrainTitle}</span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {terrains.map((t) => {
            const tone =
              t.pct > 0
                ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                : t.pct < 0
                  ? 'border-rose-500/45 bg-rose-500/12 text-rose-300'
                  : 'border-border bg-surface/70 text-slate-400';
            return (
              <div
                key={t.id}
                className={`flex items-center justify-between rounded border px-2 py-1 text-[11px] font-bold ${tone}`}
              >
                <span>{t.labelAr}</span>
                <span className="font-mono tabular-nums">
                  <Bidi>
                    {t.pct > 0 ? `+${t.pct}%` : `${t.pct}%`}
                  </Bidi>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
