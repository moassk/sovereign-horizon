import { GripVertical, Shield } from 'lucide-react';
import { COUNTRIES } from '../../data';
import { FRONT_PLAN_AR, PLAIN_LABEL_AR, STAFF_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { divisionStatusLabelAr } from '../../map/frontPlanDraw';
import {
  DIVISION_ICON_TONE,
  DivisionIconSvg,
  getDivisionIconKind,
  getGeneralPortraitSrc,
  OfficerPortraitSvg,
  UnitSprite,
} from '../../map/unitSprites';
import { MAX_DIVISIONS_PER_GENERAL } from '../../sim-core';
import { officerName } from '../commanderCard';
import { useSimStore } from '../store';

const TYPE_LABEL_AR: Record<string, string> = {
  infantry: 'مشاة',
  armor: 'مدرعات',
  artillery: 'مدفعية',
  mountaineer: 'جبلي',
  marine: 'بحري',
  paratrooper: 'مظلي',
};

/**
 * Side-panel army list opened when selecting a general in the bottom bar:
 * - General card (portrait, attack, defense, planning, logistics, unit type counts)
 * - Draggable rows per division with NATO icon, green organization bar, amber strength bar, name, and live status.
 */
export function GeneralArmyListPanel() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedGeneralId = useSimStore((s) => s.selectedGeneralId);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const selectDivisions = useSimStore((s) => s.selectDivisions);

  if (!playerDetail) return null;

  const countryId = COUNTRIES[playerCountry]?.countryId;
  const general =
    selectedGeneralId !== null
      ? (playerDetail.generals.find((g) => g.id === selectedGeneralId) ?? null)
      : null;
  const officer = general ?? playerDetail.fieldMarshal;
  const isMarshal = general === null;

  const divisions = general
    ? playerDetail.divisions.filter((d) => general.assignedDivisionIds.includes(d.id))
    : playerDetail.divisions;

  const statusMap = new Map((playerDetail.divisionStatus ?? []).map((s) => [s.divisionId, s]));
  const selectedSet = new Set(selectedDivisionIds);

  // Unit type counts
  const typeCounts = new Map<string, number>();
  for (const d of divisions) {
    const tpl = playerDetail.divisionTemplates.find((t) => t.id === d.templateId);
    const kind = getDivisionIconKind(tpl);
    typeCounts.set(kind, (typeCounts.get(kind) ?? 0) + 1);
  }

  return (
    <div className="space-y-3" dir="rtl">
      {officer && (
        <section className="rounded-xl border border-gold/45 bg-panel/90 p-3">
          <div className="flex items-start gap-2.5">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-gold/60 bg-surface">
              <UnitSprite
                src={getGeneralPortraitSrc(isMarshal, officer.id, officer.traits, countryId)}
                alt={officerName(officer.nameAr)}
                className="h-full w-full object-cover"
                fallback={<OfficerPortraitSvg isMarshal={isMarshal} />}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-extrabold text-amber-100">
                  {officerName(officer.nameAr)}
                </span>
                <span className="shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-sky-200">
                  {PLAIN_LABEL_AR.level(officer.level)}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                <Bidi>
                  {divisions.length}/{isMarshal ? playerDetail.divisions.length : MAX_DIVISIONS_PER_GENERAL} فرقة
                </Bidi>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[11px]">
                <div className="rounded bg-surface/90 py-1">
                  <div className="text-slate-400">{STAFF_AR.attack}</div>
                  <div className="font-mono font-bold text-rose-300">{officer.attack}</div>
                </div>
                <div className="rounded bg-surface/90 py-1">
                  <div className="text-slate-400">{STAFF_AR.defense}</div>
                  <div className="font-mono font-bold text-emerald-300">{officer.defense}</div>
                </div>
                <div className="rounded bg-surface/90 py-1">
                  <div className="text-slate-400">{STAFF_AR.planning}</div>
                  <div className="font-mono font-bold text-sky-300">{officer.planning}</div>
                </div>
                <div className="rounded bg-surface/90 py-1">
                  <div className="text-slate-400">{STAFF_AR.logistics}</div>
                  <div className="font-mono font-bold text-amber-300">{officer.logistics}</div>
                </div>
              </div>
            </div>
          </div>

          {typeCounts.size > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border pt-2">
              <span className="text-[11px] font-bold text-slate-400">{FRONT_PLAN_AR.unitTypes}:</span>
              {Array.from(typeCounts.entries()).map(([kind, count]) => (
                <span
                  key={kind}
                  className="inline-flex items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-bold text-slate-200"
                >
                  <span className={DIVISION_ICON_TONE[kind as keyof typeof DIVISION_ICON_TONE] ?? 'text-slate-300'}>
                    <DivisionIconSvg kind={kind as never} className="h-3 w-4" />
                  </span>
                  <span>
                    <Bidi>
                      {TYPE_LABEL_AR[kind] ?? kind} ×{count}
                    </Bidi>
                  </span>
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="text-[11px] text-slate-400">{FRONT_PLAN_AR.dropHint}</div>

      {divisions.length === 0 ? (
        <div className="rounded-lg border border-border bg-panel/60 p-3 text-center text-xs text-slate-400">
          {FRONT_PLAN_AR.noDivisionsAssigned}
        </div>
      ) : (
        <div className="space-y-1.5">
          {divisions.map((div) => {
            const tpl = playerDetail.divisionTemplates.find((t) => t.id === div.templateId);
            const kind = getDivisionIconKind(tpl);
            const orgPct = Math.round(Math.max(0, Math.min(100, (div.organization / Math.max(1, div.stats.organization)) * 100)));
            const strPct = Math.round(Math.max(0, Math.min(100, div.strength)));
            const liveStatus = statusMap.get(div.id);
            const statusText = divisionStatusLabelAr(
              liveStatus?.status ?? (div.targetZoneId ? 'moving' : 'ready'),
              liveStatus?.daysToFull,
            );
            const active = selectedSet.has(div.id);

            return (
              <div
                key={div.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', String(div.id));
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onClick={() => selectDivisions([div.id], div.generalId)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 transition duration-150 ${
                  active
                    ? 'border-gold/75 bg-gold/15'
                    : 'border-border bg-panel/80 hover:border-slate-500'
                }`}
              >
                <GripVertical size={13} className="shrink-0 cursor-grab text-slate-500" />
                <span className={`shrink-0 ${DIVISION_ICON_TONE[kind]}`}>
                  <DivisionIconSvg kind={kind} className="h-4 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-100">{div.nameAr}</span>
                    <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-sky-200">
                      <Bidi>{statusText}</Bidi>
                    </span>
                  </div>
                  {/* Green organization bar + Amber strength bar */}
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full bg-emerald-400" style={{ width: `${orgPct}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full bg-amber-400" style={{ width: `${strPct}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
                <Shield size={12} className="shrink-0 text-slate-500" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
