import { AlertTriangle, HeartPulse, Minus, Package, PackagePlus, Plus, Radio, Save, Wrench } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { COUNTRIES, getCountryProfile } from '../../data';
import { DESIGNER_U8_AR, DIVISION_DESIGNER_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { DIVISION_ICON_TONE, DivisionIconSvg, getDivisionIconKind } from '../../map/unitSprites';
import {
  computeDivisionStats,
  MAX_BATTALIONS_PER_DIVISION,
  MAX_SUPPORT_COMPANIES,
  SPECIAL_FORCES_BATTALIONS,
  type BattalionType,
  type CountryDetailView,
  type DivisionTemplate,
  type SupportCompanyType,
} from '../../sim-core';
import { DivisionStatsPanel } from '../panels/DivisionStatsPanel';
import { useSimStore } from '../store';
import { buildBattalionTooltip, buildSupportTooltip, type HoverTooltipInfo } from './tooltips';
import { missingForTraining } from './trainingNeeds';

const T = PANELS_AR.designer;
const MAX_TEMPLATES = 12;

const BATTALIONS: [BattalionType, string][] = [
  ['infantry', 'مشاة'],
  ['armor', 'مدرعات'],
  ['artillery', 'مدفعية'],
  ['mountaineer', 'جبلية'],
  ['marine', 'بحرية'],
  ['paratrooper', 'مظليين'],
];
const SUPPORT: [SupportCompanyType, string, typeof Radio][] = [
  ['radio', 'اتصالات', Radio],
  ['engineer', 'هندسة', Wrench],
  ['logistics', 'إمداد', Package],
  ['medical', 'إسعاف', HeartPulse],
];
const nameOf = (type: BattalionType) => BATTALIONS.find(([t]) => t === type)![1];
const tipText = (t: HoverTooltipInfo) => [t.title, ...(t.costLabel ? [t.costLabel] : []), ...t.pros, ...t.cons].join('\n');

/**
 * The designer: ready templates on the right, the division in the middle with plus and minus for each
 * kind of battalion, and on the left what every change does to its strength and cost, at once.
 */
export function DivisionDesigner({
  countryIndex,
  isPlayer,
  detail,
  startTemplateId,
}: {
  countryIndex: number;
  isPlayer: boolean;
  detail: CountryDetailView | null;
  startTemplateId?: string;
}) {
  const sendCommand = useSimStore((s) => s.sendCommand);
  const templates = detail?.divisionTemplates ?? [];
  const first = templates.find((t) => t.id === startTemplateId) ?? templates[0];
  const [draft, setDraft] = useState<DivisionTemplate>(
    () => first ?? { id: 'custom_tpl_1', nameAr: DIVISION_DESIGNER_AR.defaultNewTemplateName(1), battalions: [], supportCompanies: [] },
  );

  // A different nation (or its first data) starts from its own first template.
  useEffect(() => {
    if (first) setDraft(first);
  }, [countryIndex, templates.length === 0]);

  const saved = templates.find((t) => t.id === draft.id) ?? null;
  const profile = getCountryProfile(COUNTRIES[countryIndex].countryId);
  const level = detail?.industryLevel ?? profile.initialIndustryLevel;
  const tank = detail?.customTankStats ?? null;
  const stats = useMemo(() => computeDivisionStats(draft, tank, level), [draft, tank, level]);
  const savedStats = useMemo(() => (saved ? computeDivisionStats(saved, tank, level) : null), [saved, tank, level]);

  const special = stats.specialForcesBattalions;
  const specialUsed = detail?.specialForcesUsed ?? 0;
  const specialCap = Math.max(1, detail?.specialForcesCap ?? 2);
  const missing = missingForTraining(stats, detail);
  const problem =
    draft.battalions.length === 0
      ? DIVISION_DESIGNER_AR.needOneBattalion
      : special > 0 && specialUsed + special > specialCap
        ? DIVISION_DESIGNER_AR.sfCapExceeded(specialUsed + special, specialCap)
        : missing
          ? T.missing(missing)
          : null;

  const full = draft.battalions.length >= MAX_BATTALIONS_PER_DIVISION;
  const addBattalion = (type: BattalionType) => {
    if (!full) setDraft({ ...draft, battalions: [...draft.battalions, type] });
  };
  const removeAt = (index: number) => {
    if (index >= 0) setDraft({ ...draft, battalions: draft.battalions.filter((_, i) => i !== index) });
  };
  const toggleSupport = (type: SupportCompanyType) =>
    setDraft({
      ...draft,
      supportCompanies: draft.supportCompanies.includes(type)
        ? draft.supportCompanies.filter((s) => s !== type)
        : [...draft.supportCompanies, type].slice(0, MAX_SUPPORT_COMPANIES),
    });
  const newTemplate = () => {
    let k = templates.length + 1;
    while (templates.some((t) => t.id === `custom_tpl_${k}`)) k++;
    setDraft({ id: `custom_tpl_${k}`, nameAr: DIVISION_DESIGNER_AR.defaultNewTemplateName(k), battalions: [], supportCompanies: [] });
  };
  const template: DivisionTemplate = { ...draft, nameAr: draft.nameAr.trim() || DIVISION_DESIGNER_AR.defaultNewTemplateName(1) };
  const save = (toast?: string) =>
    sendCommand({ type: 'saveDivisionTemplate', country: countryIndex, template }, toast);

  return (
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[180px_minmax(0,1fr)_300px]">
      {/* Templates */}
      <section className="space-y-1.5">
        <h3 className="text-xs font-bold text-amber-100">{T.templates}</h3>
        {[...templates, ...(saved ? [] : [template])].map((t) => {
          const kind = getDivisionIconKind(t);
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === draft.id}
              onClick={() => t.id !== draft.id && setDraft(t)}
              className={`flex w-full items-center gap-2 rounded-lg border px-2 py-2 text-right text-[11px] font-bold transition duration-150 ${
                t.id === draft.id ? 'border-gold bg-gold/18 text-amber-100' : 'border-border bg-panel text-slate-200 hover:border-gold/50'
              }`}
            >
              <span className={DIVISION_ICON_TONE[kind]}>
                <DivisionIconSvg kind={kind} className="h-4 w-6" />
              </span>
              <span className="min-w-0 flex-1 truncate">{t.nameAr}</span>
            </button>
          );
        })}
        {isPlayer && (
          <button
            type="button"
            disabled={templates.length >= MAX_TEMPLATES}
            title={templates.length >= MAX_TEMPLATES ? DIVISION_DESIGNER_AR.templateLimitReached : DIVISION_DESIGNER_AR.newTemplateTitle}
            onClick={newTemplate}
            className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gold/60 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-gold/15 disabled:opacity-40"
          >
            <Plus size={12} />
            {DIVISION_DESIGNER_AR.newTemplate}
          </button>
        )}
      </section>

      {/* The division itself */}
      <section aria-label={T.title} className="space-y-3 rounded-xl border border-border bg-panel/60 p-3">
        <input
          type="text"
          aria-label={T.name}
          value={draft.nameAr}
          disabled={!isPlayer}
          onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })}
          className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 font-editorial text-lg font-bold text-amber-100 outline-none focus:border-gold"
        />

        <div className="grid grid-cols-[104px_1fr] gap-3">
          <div>
            <div className="mb-1 text-[11px] font-bold text-slate-300">
              <Bidi>{T.support(draft.supportCompanies.length, MAX_SUPPORT_COMPANIES)}</Bidi>
            </div>
            <div className="space-y-1.5">
              {SUPPORT.filter(([type]) => !detail?.notResearched?.[type] || draft.supportCompanies.includes(type)).map(([type, label, Icon]) => {
                const on = draft.supportCompanies.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={on}
                    disabled={!isPlayer}
                    title={tipText(buildSupportTooltip(type))}
                    onClick={() => toggleSupport(type)}
                    className={`flex h-10 w-full items-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold transition duration-150 ${
                      on ? 'border-emerald-400/70 bg-emerald-500/18 text-emerald-100' : 'border-dashed border-border bg-surface text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    <Icon size={14} className={on ? 'text-emerald-300' : 'text-slate-500'} />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
              <Bidi>{T.battalions(draft.battalions.length, MAX_BATTALIONS_PER_DIVISION)}</Bidi>
              {full && <span className="text-amber-300">{T.full}</span>}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, (_, i) => {
                const type = draft.battalions[i];
                return type ? (
                  <button
                    key={i}
                    type="button"
                    disabled={!isPlayer}
                    title={`${tipText(buildBattalionTooltip(type))}\n${T.clickToRemove}`}
                    onClick={() => removeAt(i)}
                    className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border bg-surface text-[11px] font-bold text-slate-100 transition duration-150 hover:border-contested-red ${
                      SPECIAL_FORCES_BATTALIONS.has(type) ? 'border-violet-400/60' : 'border-sky-500/50'
                    }`}
                  >
                    <span className={DIVISION_ICON_TONE[type]}>
                      <DivisionIconSvg kind={type} className="h-6 w-9" />
                    </span>
                    {nameOf(type)}
                  </button>
                ) : (
                  <div key={i} title={T.emptySlot} className="h-14 rounded-lg border border-dashed border-border bg-surface/50" />
                );
              })}
            </div>
          </div>
        </div>

        {isPlayer && (
          <div className="grid grid-cols-2 gap-1.5">
            {BATTALIONS.map(([type, label]) => {
              const count = draft.battalions.filter((b) => b === type).length;
              return (
                <div
                  key={type}
                  title={tipText(buildBattalionTooltip(type))}
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-bold text-slate-200"
                >
                  <span className={DIVISION_ICON_TONE[type]}>
                    <DivisionIconSvg kind={type} className="h-4 w-6" />
                  </span>
                  <span className="flex-1">{label}</span>
                  <button
                    type="button"
                    aria-label={T.remove(label)}
                    disabled={count === 0}
                    onClick={() => removeAt(draft.battalions.lastIndexOf(type))}
                    className="flex h-6 w-6 items-center justify-center rounded border border-border bg-panel hover:border-contested-red disabled:opacity-30"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-4 text-center font-mono text-sm tabular-nums">{count}</span>
                  <button
                    type="button"
                    aria-label={T.add(label)}
                    disabled={full}
                    onClick={() => addBattalion(type)}
                    className="flex h-6 w-6 items-center justify-center rounded border border-border bg-panel hover:border-emerald-400 disabled:opacity-30"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {isPlayer && problem && (
          <p className="flex items-start gap-1.5 rounded-lg border border-contested-red/60 bg-contested-red/12 px-2.5 py-1.5 text-[11px] font-bold text-rose-200">
            <AlertTriangle size={12} className="mt-0.5 shrink-0" />
            <Bidi>{problem}</Bidi>
          </p>
        )}
        {isPlayer && (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={draft.battalions.length === 0}
              onClick={() => save(DIVISION_DESIGNER_AR.templateSaved(template.nameAr))}
              className="flex items-center justify-center gap-1 rounded-lg border border-border bg-panel py-2 text-xs font-bold text-slate-100 hover:border-gold/60 disabled:opacity-40"
            >
              <Save size={13} />
              {T.save}
            </button>
            <button
              type="button"
              disabled={problem !== null}
              title={problem ?? undefined}
              onClick={() => {
                save();
                sendCommand(
                  { type: 'queueDivisionTraining', country: countryIndex, templateId: template.id },
                  DIVISION_DESIGNER_AR.trainingStarted(template.nameAr),
                );
              }}
              className="flex items-center justify-center gap-1 rounded-lg bg-gold py-2 text-xs font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-40"
            >
              <PackagePlus size={13} />
              {T.train}
            </button>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-slate-400">
          {DESIGNER_U8_AR.sizeExplain} {T.trainNote}{' '}
          <span className="text-violet-300" title={T.specialHint}>
            <Bidi>{T.specialCap(specialUsed + special, specialCap)}</Bidi>
          </span>
        </p>
      </section>

      {/* What it is worth and what it costs */}
      <section className="space-y-2">
        <DivisionStatsPanel
          draftStats={stats}
          baseStats={savedStats}
          battalions={draft.battalions}
          supportCompanies={draft.supportCompanies}
          detail={detail}
        />
      </section>
    </div>
  );
}
