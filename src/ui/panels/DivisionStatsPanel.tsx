import { Coins, Mountain, Swords } from 'lucide-react';
import { DESIGNER_U8_AR, DIVISION_DESIGNER_AR, daysAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import {
  ARMOR_BREAKTHROUGH,
  BATTALION_DEFS,
  computeDivisionStats,
  getArmorShare,
  MAX_BATTALIONS_PER_DIVISION,
  SUPPORT_COMPANY_DEFS,
  type BattalionType,
  type CountryDetailView,
  type DivisionStats,
  type SupportCompanyType,
} from '../../sim-core';
import { EQUIPMENT_DEFS } from '../../sim-core/equipment';
import { fmtNum } from '../designer/tooltips';
import { NEED_TYPES } from '../designer/trainingNeeds';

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

type BarStat = 'softAttack' | 'hardAttack' | 'defense' | 'organization' | 'speed';

/** The most any division of nine battalions of one kind reaches: the full length of the bars. */
const BEST = (() => {
  const best: Record<BarStat, number> = { softAttack: 1, hardAttack: 1, defense: 1, organization: 1, speed: 1 };
  for (const type of Object.keys(BATTALION_DEFS) as BattalionType[]) {
    const s = computeDivisionStats(
      {
        id: 'best',
        nameAr: '',
        battalions: Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, () => type),
        supportCompanies: Object.keys(SUPPORT_COMPANY_DEFS) as SupportCompanyType[],
      },
      null,
      0,
    );
    for (const k of Object.keys(best) as BarStat[]) best[k] = Math.max(best[k], s[k]);
  }
  return best;
})();

function Diff({ value, lowerIsBetter = false }: { value: number; lowerIsBetter?: boolean }) {
  if (value === 0) return null;
  const good = lowerIsBetter ? value < 0 : value > 0;
  return (
    <span className={`font-mono font-extrabold tabular-nums ${good ? 'text-emerald-400' : 'text-rose-400'}`}>
      <Bidi>{`${value > 0 ? '▲ +' : '▼ '}${Math.abs(value) >= 1000 ? fmtNum(value) : value}`}</Bidi>
    </span>
  );
}

/** A stat with its bar: gold for the draft, a white mark where the saved template stands. */
function StatBar({ label, stat, draft, base, diff }: { label: string; stat: BarStat; draft: number; base: number | null; diff: number }) {
  const width = (v: number) => Math.max(0, Math.min(100, (v / BEST[stat]) * 100));
  return (
    <div className="text-[11px]">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-slate-300">{label}</span>
        <Diff value={diff} />
        <span className="w-12 text-left font-mono text-xs font-bold tabular-nums text-slate-50"><Bidi>{draft}</Bidi></span>
      </div>
      <div className="relative mt-0.5 h-1.5 rounded-full bg-slate-800">
        <div className="h-full rounded-full bg-gold transition-all duration-150" style={{ width: `${width(draft)}%` }} />
        {base !== null && diff !== 0 && (
          <span className="absolute -top-0.5 h-2.5 w-0.5 bg-slate-100" style={{ right: `${width(base)}%` }} />
        )}
      </div>
    </div>
  );
}

function Plain({ label, value, diff, lowerIsBetter, title }: { label: string; value: string; diff?: number; lowerIsBetter?: boolean; title?: string }) {
  return (
    <div title={title} className="flex items-center gap-2 text-[11px]">
      <span className="flex-1 text-slate-300">{label}</span>
      {diff !== undefined && <Diff value={diff} lowerIsBetter={lowerIsBetter} />}
      <span className="font-mono text-xs font-bold tabular-nums text-slate-50"><Bidi>{value}</Bidi></span>
    </div>
  );
}

function Group({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-panel/80 p-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-100">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

/** What the draft is worth, what it costs against the stockpile, and how it fares on each terrain. */
export function DivisionStatsPanel({
  draftStats: s,
  baseStats,
  battalions,
  supportCompanies,
  detail,
}: {
  draftStats: DivisionStats;
  baseStats: DivisionStats | null;
  battalions: readonly BattalionType[];
  supportCompanies: readonly SupportCompanyType[];
  detail: CountryDetailView | null;
}) {
  const diff = computeTemplateDiff(baseStats, s);
  const bar = (label: string, stat: BarStat) => (
    <StatBar label={label} stat={stat} draft={s[stat]} base={baseStats?.[stat] ?? null} diff={diff[stat]} />
  );
  return (
    <div className="space-y-2">
      <Group icon={<Swords size={12} className="text-rose-300" />} title={DESIGNER_U8_AR.groupCombat}>
        {bar('هجوم على المشاة', 'softAttack')}
        {bar('هجوم على المدرعات', 'hardAttack')}
        {bar('الدفاع', 'defense')}
        <div className="border-t border-border pt-1 text-[11px] font-bold text-slate-400">{DESIGNER_U8_AR.groupBasic}</div>
        {bar('التنظيم', 'organization')}
        {bar('السرعة', 'speed')}
        <Plain
          label={DIVISION_DESIGNER_AR.breakthrough}
          title={DIVISION_DESIGNER_AR.breakthroughTitle}
          value={`${Math.round(ARMOR_BREAKTHROUGH * getArmorShare(s) * 100)}%`}
        />
      </Group>

      <Group icon={<Coins size={12} className="text-gold" />} title={DESIGNER_U8_AR.groupCost}>
        <Plain label="الجنود" value={fmtNum(s.manpowerCost)} diff={diff.manpowerCost} lowerIsBetter />
        <Plain label="مدة التدريب" value={daysAr(s.trainingDays)} diff={diff.trainingDays} lowerIsBetter />
        <Plain label="استهلاك الإمداد" value={`${s.supplyUse}`} diff={diff.supplyUse} lowerIsBetter />
        <table className="w-full text-[11px]">
          <thead className="text-slate-400">
            <tr>
              <th />
              <th className="font-normal">{PANELS_AR.designer.need}</th>
              <th className="font-normal">{PANELS_AR.designer.stock}</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {NEED_TYPES.filter((t) => s.equipmentCost[t] > 0).map((t) => {
              const have = Math.floor(detail?.equipmentStockpile[t] ?? 0);
              return (
                <tr key={t} className="border-t border-border/60">
                  <td className="py-0.5 font-sans text-slate-300">{EQUIPMENT_DEFS[t].nameAr}</td>
                  <td className="text-center font-bold text-slate-50"><Bidi>{fmtNum(s.equipmentCost[t])}</Bidi></td>
                  <td className={`text-center font-bold ${have >= s.equipmentCost[t] ? 'text-emerald-300' : 'text-rose-300'}`}>
                    <Bidi>{fmtNum(have)}</Bidi>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Group>

      <Group icon={<Mountain size={12} className="text-emerald-300" />} title={DESIGNER_U8_AR.terrainTitle}>
        <div className="grid grid-cols-2 gap-1">
          {computeTerrainModifiers(battalions, supportCompanies).map((t) => (
            <div key={t.id} className="flex justify-between rounded border border-border bg-surface/80 px-2 py-0.5 text-[11px]">
              <span className="text-slate-300">{t.labelAr}</span>
              <span className={`font-mono font-bold tabular-nums ${t.pct > 0 ? 'text-emerald-300' : t.pct < 0 ? 'text-rose-300' : 'text-slate-400'}`}>
                <Bidi>{`${t.pct > 0 ? '+' : ''}${t.pct}%`}</Bidi>
              </span>
            </div>
          ))}
        </div>
      </Group>
    </div>
  );
}
