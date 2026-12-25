import { useState } from 'react';
import { ArrowRight, Crosshair, Pause, PenTool, Play, Shield, Trash2, X } from 'lucide-react';
import { COUNTRIES } from '../data';
import { COMMANDER_AR, divisionsAr, FRONT_PLAN_AR, MAP_UI_AR, FRONTLINE_UI_AR, LENS_STRIP_AR, PLAIN_LABEL_AR, UNIT_LENS_AR, type UnitLens } from '../i18n/ar';
import { getGeneralPortraitSrc, OfficerPortraitSvg, UnitSprite } from '../map/unitSprites';
import { MAX_DIVISIONS_PER_GENERAL } from '../sim-core';
import { getBorderingCountries } from '../sim-core/theater';
import { commanderStatus, officerName, splitRank, type CommanderStatus } from './commanderCard';
import { useUnitLens } from './LensBar';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

/** The strip sits between the lens buttons on the left and whatever is open on the right. */
function stripPlace(drawerOpen: boolean, battleOpen: boolean): string {
  return `left-[290px] ${drawerOpen ? 'right-[428px]' : battleOpen ? 'right-[348px]' : 'right-4'}`;
}

/** Read-only list of the player's fleets, air wings or division supply (lenses F2–F4). */
function LensStrip({ lens }: { lens: Exclude<UnitLens, 'army'> }) {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const fleets = useSimStore((s) => s.fleets);
  const airAssignments = useSimStore((s) => s.airAssignments);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const drawerOpen = useSimStore(
    (s) => s.selectedCountry !== null || s.activeSidePanel !== null || s.influenceMarketOpen,
  );
  const battleOpen = useSimStore((s) => s.selectedBattleId !== null);

  let empty: string = LENS_STRIP_AR.noDivisions;
  let items: Array<{ key: string; title: string; detail: string; warn?: boolean; onClick?: () => void }> = [];
  if (lens === 'navy') {
    empty = LENS_STRIP_AR.noFleets;
    items = fleets
      .filter((f) => f.countryIndex === playerCountry)
      .map((f) => ({
        key: `f${f.id}`,
        title: f.nameAr,
        detail: LENS_STRIP_AR.fleet(f.warships, f.transportShips),
      }));
  } else if (lens === 'air') {
    empty = LENS_STRIP_AR.noWings;
    items = airAssignments
      .filter((a) => a.countryIndex === playerCountry)
      .map((a, i) => ({
        key: `a${i}`,
        title: a.mission === 'cas' ? LENS_STRIP_AR.cas : LENS_STRIP_AR.airSuperiority,
        detail: LENS_STRIP_AR.wing(a.fighters, a.casBombers),
      }));
  } else {
    items = (playerDetail?.divisions ?? [])
      .slice()
      .sort((a, b) => a.supplyStatus - b.supplyStatus)
      .map((d) => {
        const low = d.supplyStatus < 50;
        return {
          key: `d${d.id}`,
          title: d.nameAr,
          detail: `${LENS_STRIP_AR.supplyLine(Math.round(d.supplyStatus))} · ${low ? LENS_STRIP_AR.supplyLow : LENS_STRIP_AR.supplyOk}`,
          warn: low,
          onClick: () => selectDivisions([d.id], d.generalId),
        };
      });
  }

  return (
    <div
      className={`pointer-events-none fixed bottom-4 z-25 flex justify-center ${stripPlace(drawerOpen, battleOpen)}`}
      dir="rtl"
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-border bg-surface/94 px-2 py-1.5 shadow-2xl backdrop-blur-md">
      <span className="shrink-0 text-[11px] font-bold text-amber-200">{UNIT_LENS_AR[lens]}</span>
      {items.length === 0 ? (
        <span className="shrink-0 text-[11px] text-slate-400">{empty}</span>
      ) : (
        items.map((it) => (
          <button
            key={it.key}
            type="button"
            onClick={it.onClick}
            disabled={!it.onClick}
            className={`shrink-0 rounded-lg border px-2 py-1 text-right ${
              it.warn ? 'border-dashed border-tension-amber bg-tension-amber/15' : 'border-border bg-panel/90'
            } disabled:cursor-default`}
          >
            <span className="block max-w-[140px] truncate text-[11px] font-bold text-slate-100">{it.title}</span>
            <span className="block text-[11px] text-slate-300">{it.detail}</span>
          </button>
        ))
      )}
      </div>
    </div>
  );
}

/** Compact commander card: name, division count + front button, and one short status line; full details in tooltip. */
function CommanderText({
  title,
  fallbackRank,
  level,
  status,
  planBonusText,
  onFront,
}: {
  title: string;
  fallbackRank: string;
  level: number;
  status: CommanderStatus;
  planBonusText?: string;
  onFront: () => void;
}) {
  const { rank, name } = splitRank(title);
  const fullTip = [
    `${rank || fallbackRank} ${name} · ${PLAIN_LABEL_AR.level(level)}`,
    `${divisionsAr(status.divisions)} · ${status.order}`,
    `${COMMANDER_AR.readiness} ${status.readiness}% · ${COMMANDER_AR.supply} ${status.supply}%`,
    `${COMMANDER_AR.front}: ${status.front}`,
    ...(planBonusText ? [planBonusText] : []),
  ].join('\n');
  return (
    <span
      data-commander="status"
      title={fullTip}
      className="flex min-w-0 max-w-[132px] flex-col text-[11px] leading-[15px] text-slate-300"
    >
      <span
        className={`truncate font-bold ${fallbackRank === COMMANDER_AR.marshal ? 'text-amber-200' : 'text-slate-100'}`}
      >
        {name}
      </span>
      <span className="flex items-center gap-1 whitespace-nowrap">
        <span className="truncate text-slate-200">
          <Bidi>{divisionsAr(status.divisions)}</Bidi>
        </span>
        <FrontButton onClick={onFront} />
      </span>
      <span className="truncate text-[11px] text-slate-400">
        <Bidi>{status.order}</Bidi>
      </span>
    </span>
  );
}

function FrontButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-fit items-center gap-0.5 rounded border border-slate-600/80 bg-slate-800/80 px-1 py-[1px] text-[11px] font-bold text-rose-300 hover:border-rose-400/70 hover:bg-rose-500/20"
      title={COMMANDER_AR.frontTitle}
    >
      <Shield size={9} />
      <span>{COMMANDER_AR.frontButton}</span>
    </button>
  );
}

/**
 * Compact bottom-center Arabic RTL military theater bar (positioned above LensBar).
 * Shows the Field Marshal + Generals portraits (`/assets/generals/${id}.webp` with military SVG fallback),
 * assigned division counts, and quick buttons to select divisions or assign a frontline (`assignFrontline`).
 */
export function ArmyBar() {
  const drawerOpen = useSimStore(
    (s) => s.selectedCountry !== null || s.activeSidePanel !== null || s.influenceMarketOpen,
  );
  const battleOpen = useSimStore((s) => s.selectedBattleId !== null);
  const [frontlinePickerOfficerId, setFrontlinePickerOfficerId] = useState<number | null>(null);

  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const wars = useSimStore((s) => s.wars);
  const activeBattles = useSimStore((s) => s.activeBattles);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const selectedGeneralId = useSimStore((s) => s.selectedGeneralId);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const clearDivisionSelection = useSimStore((s) => s.clearDivisionSelection);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);
  const setActiveSidePanel = useSimStore((s) => s.setActiveSidePanel);
  const frontDrawMode = useSimStore((s) => s.frontDrawMode);
  const setFrontDrawMode = useSimStore((s) => s.setFrontDrawMode);
  const unitLens = useUnitLens((s) => s.lens);
  const [dragOverGenId, setDragOverGenId] = useState<number | null>(null);

  if (unitLens !== 'army') return <LensStrip lens={unitLens} />;
  if (!playerDetail) return null;

  const fieldMarshal = playerDetail.fieldMarshal;
  const generals = playerDetail.generals ?? [];
  const allDivisions = playerDetail.divisions ?? [];
  const playerCountryId = COUNTRIES[playerCountry]?.countryId;

  if (!fieldMarshal && generals.length === 0) return null;

  // Candidate frontline target countries: active war enemies + bordering countries in peacetime
  const warTargets = Array.from(
    new Set(
      wars
        .filter((w) => w.attacker === playerCountry || w.defender === playerCountry)
        .map((w) => (w.attacker === playerCountry ? w.defender : w.attacker)),
    ),
  );
  const warTargetSet = new Set(warTargets);
  const peaceNeighborTargets = getBorderingCountries(playerCountry).filter(
    (nc) => !warTargetSet.has(nc),
  );

  const activeEnemies = new Set(warTargets);
  const statusOf = (ids: readonly number[] | null, targets: readonly number[]) =>
    commanderStatus(
      ids === null ? allDivisions : allDivisions.filter((d) => ids.includes(d.id)),
      targets,
      activeBattles,
      activeEnemies,
    );

  const handleAssignFrontline = (targetCountry: number, generalId?: number) => {
    const name = COUNTRIES[targetCountry]?.nameAr ?? 'الهدف';
    const isWarTarget = warTargetSet.has(targetCountry);
    const toast = isWarTarget ? FRONTLINE_UI_AR.assignedWarToast(name) : FRONTLINE_UI_AR.assignedPeaceToast(name);
    const order = { type: 'assignFrontline' as const, country: playerCountry, targetCountry };
    if (generalId !== undefined) {
      sendCommand({ ...order, generalId }, toast);
    } else {
      // The marshal's front: each general plans against the target, then the unassigned divisions follow.
      const commanded = new Set(generals.flatMap((g) => g.assignedDivisionIds));
      for (const g of generals) {
        if (g.assignedDivisionIds.length > 0) sendCommand({ ...order, generalId: g.id }, toast);
      }
      const rest = allDivisions.filter((d) => !commanded.has(d.id)).map((d) => d.id);
      if (rest.length > 0) sendCommand({ ...order, divisionIds: rest }, toast);
    }
    setFrontlinePickerOfficerId(null);
  };

  const activePlan = (playerDetail.frontPlans ?? []).find((p) =>
    selectedGeneralId !== null
      ? p.commanderId === selectedGeneralId || p.generalIds.includes(selectedGeneralId)
      : p.commanderId === fieldMarshal?.id,
  );

  const half = Math.ceil(generals.length / 2);
  const rightGenerals = generals.slice(0, half);
  const leftGenerals = generals.slice(half);

  const renderGeneralCard = (gen: (typeof generals)[number]) => {
    const isSelected = selectedGeneralId === gen.id;
    const isDropTarget = dragOverGenId === gen.id;
    const divCount = gen.assignedDivisionIds.length;
    return (
      <div
        key={gen.id}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverGenId !== gen.id) setDragOverGenId(gen.id);
        }}
        onDragLeave={() => {
          if (dragOverGenId === gen.id) setDragOverGenId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverGenId(null);
          const raw = e.dataTransfer.getData('text/plain');
          const divId = Number(raw);
          if (!Number.isFinite(divId) || divId <= 0) return;
          sendCommand(
            { type: 'assignDivisionToGeneral', country: playerCountry, divisionId: divId, generalId: gen.id },
            `تم إسناد الفرقة إلى ${officerName(gen.nameAr)}`,
          );
        }}
        className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-1.5 py-1 transition ${
          isDropTarget
            ? 'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/50'
            : isSelected
              ? 'border-sky-400 bg-sky-500/20'
              : 'border-slate-700/80 bg-slate-900/75 hover:border-slate-500'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (isSelected) {
              clearDivisionSelection();
              setActiveSidePanel(null);
            } else {
              selectDivisions(gen.assignedDivisionIds.slice(), gen.id);
              setActiveSidePanel('armyList');
              if (divCount === 0) {
                showToast(`${officerName(gen.nameAr)}: ${COMMANDER_AR.noDivisions}`);
              }
            }
          }}
          title={`${officerName(gen.nameAr)} — ${divCount}/${MAX_DIVISIONS_PER_GENERAL}`}
          className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md border border-slate-500/80 bg-slate-900"
        >
          <UnitSprite
            src={getGeneralPortraitSrc(false, gen.id, gen.traits, playerCountryId)}
            alt={officerName(gen.nameAr)}
            className="h-full w-full object-cover"
            fallback={<OfficerPortraitSvg />}
          />
          <span className="absolute bottom-0 right-0 rounded-tl bg-sky-500 px-1 font-mono text-[11px] font-black tabular-nums text-slate-950">
            <Bidi>{divCount}/{MAX_DIVISIONS_PER_GENERAL}</Bidi>
          </span>
        </button>
        <CommanderText
          title={gen.nameAr}
          fallbackRank={COMMANDER_AR.general}
          level={gen.level}
          status={statusOf(gen.assignedDivisionIds, gen.planTargetIndex === undefined ? [] : [gen.planTargetIndex])}
          planBonusText={
            gen.planTargetIndex !== undefined
              ? FRONTLINE_UI_AR.planBonus(COUNTRIES[gen.planTargetIndex]?.nameAr ?? '', gen.planBonusPct ?? 0)
              : undefined
          }
          onFront={() => {
            if (warTargets.length === 1 && peaceNeighborTargets.length === 0) {
              handleAssignFrontline(warTargets[0], gen.id);
            } else {
              setFrontlinePickerOfficerId(frontlinePickerOfficerId === gen.id ? null : gen.id);
            }
          }}
        />
      </div>
    );
  };

  return (
    <div
      className={`pointer-events-none fixed bottom-4 z-25 flex flex-col items-center gap-1.5 *:pointer-events-auto ${stripPlace(drawerOpen, battleOpen)}`}
      dir="rtl"
    >
      {/* Front Plan Tools Bar: shown only when a general or divisions are selected (or drawing) */}
      {(selectedGeneralId !== null || selectedDivisionIds.length > 0 || frontDrawMode !== null) && (
      <div className="flex items-center gap-1 rounded-xl border border-border bg-surface/95 px-2 py-1 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => setFrontDrawMode(frontDrawMode === 'front' ? null : 'front')}
          title={FRONT_PLAN_AR.drawingFrontHint}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition duration-150 ${
            frontDrawMode === 'front'
              ? 'border-gold bg-gold/25 text-amber-100'
              : 'border-border bg-panel text-slate-200 hover:border-gold/60'
          }`}
        >
          <PenTool size={12} className="text-amber-300" />
          <span>{FRONT_PLAN_AR.drawFront}</span>
        </button>
        <button
          type="button"
          onClick={() => setFrontDrawMode(frontDrawMode === 'arrow' ? null : 'arrow')}
          title={FRONT_PLAN_AR.drawingArrowHint}
          className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition duration-150 ${
            frontDrawMode === 'arrow'
              ? 'border-rose-400 bg-rose-500/25 text-rose-100'
              : 'border-border bg-panel text-slate-200 hover:border-gold/60'
          }`}
        >
          <ArrowRight size={12} className="text-rose-300" />
          <span>{FRONT_PLAN_AR.drawArrow}</span>
        </button>
        <div className="mx-0.5 h-4 w-px bg-border" />
        <button
          type="button"
          onClick={() =>
            sendCommand({
              type: 'startFrontPlan',
              country: playerCountry,
              planId: activePlan?.id ?? 1,
            })
          }
          className="flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-200 transition duration-150 hover:bg-emerald-500/30"
        >
          <Play size={11} />
          <span>{FRONT_PLAN_AR.startPlan}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            sendCommand({
              type: 'pauseFrontPlan',
              country: playerCountry,
              planId: activePlan?.id ?? 1,
            })
          }
          className="flex items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200 transition duration-150 hover:bg-amber-500/30"
        >
          <Pause size={11} />
          <span>{FRONT_PLAN_AR.pausePlan}</span>
        </button>
        <button
          type="button"
          onClick={() =>
            sendCommand({
              type: 'deleteFrontPlan',
              country: playerCountry,
              planId: activePlan?.id ?? 1,
            })
          }
          className="flex items-center gap-1 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 transition duration-150 hover:bg-rose-500/30"
        >
          <Trash2 size={11} />
          <span>{FRONT_PLAN_AR.deletePlan}</span>
        </button>
      </div>
      )}

      {frontDrawMode && (
        <div className="rounded-lg border border-gold/65 bg-surface/96 px-3 py-1 text-[11px] font-bold text-amber-100 shadow-lg">
          {frontDrawMode === 'front' ? FRONT_PLAN_AR.drawingFrontHint : FRONT_PLAN_AR.drawingArrowHint}
        </div>
      )}

      {/* Selected divisions quick banner */}
      {selectedDivisionIds.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-gold/65 bg-surface/96 px-2.5 py-1 text-[11px] font-bold text-amber-100 shadow-lg backdrop-blur-md">
          <Crosshair size={12} className="text-gold" />
          <span className="whitespace-nowrap"><Bidi>{COMMANDER_AR.selected}: {divisionsAr(selectedDivisionIds.length)}</Bidi></span>
          <span className="text-[11px] font-normal text-slate-300">
            {MAP_UI_AR.moveHint}
          </span>
          <button
            type="button"
            onClick={clearDivisionSelection}
            className="rounded p-0.5 text-slate-400 transition duration-150 hover:bg-panel hover:text-slate-100"
            title="إلغاء التحديد"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Frontline target popover */}
      {frontlinePickerOfficerId !== null && (
        <div className="w-72 rounded-xl border border-gold/55 bg-surface/96 p-2.5 shadow-2xl backdrop-blur-md">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-amber-100">
            <span>{FRONTLINE_UI_AR.pickerTitle}</span>
            <button
              type="button"
              onClick={() => setFrontlinePickerOfficerId(null)}
              className="text-slate-400 hover:text-slate-100"
            >
              <X size={12} />
            </button>
          </div>
          {warTargets.length > 0 && (
            <div className="mb-2">
              <div className="mb-1 text-[11px] font-semibold text-rose-300">
                {FRONTLINE_UI_AR.warFrontsHeading}
              </div>
              <div className="flex flex-wrap gap-1">
                {warTargets.map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    onClick={() =>
                      handleAssignFrontline(
                        tc,
                        frontlinePickerOfficerId >= 0 ? frontlinePickerOfficerId : undefined,
                      )
                    }
                    className="rounded border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35"
                  >
                    {COUNTRIES[tc]?.nameAr ?? tc}
                  </button>
                ))}
              </div>
            </div>
          )}
          {peaceNeighborTargets.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-semibold text-amber-300">
                {FRONTLINE_UI_AR.peaceFrontsHeading}
              </div>
              <div className="mb-1.5 text-[11px] leading-snug text-slate-400">
                {FRONTLINE_UI_AR.peacePostureHint}
              </div>
              <div className="flex flex-wrap gap-1">
                {peaceNeighborTargets.map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    onClick={() =>
                      handleAssignFrontline(
                        tc,
                        frontlinePickerOfficerId >= 0 ? frontlinePickerOfficerId : undefined,
                      )
                    }
                    className="rounded border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/30"
                  >
                    {COUNTRIES[tc]?.nameAr ?? tc}
                  </button>
                ))}
              </div>
            </div>
          )}
          {warTargets.length === 0 && peaceNeighborTargets.length === 0 && (
            <div className="text-[11px] text-slate-400">
              {FRONTLINE_UI_AR.noBorderTargets}
            </div>
          )}
        </div>
      )}

      {/* Officers Bar: Generals on both sides, Field Marshal larger in the center */}
      <div className="flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl border border-border bg-surface/94 px-2 py-1.5 shadow-2xl backdrop-blur-md">
        {rightGenerals.map(renderGeneralCard)}

        {fieldMarshal && (
          <div
            className={`flex shrink-0 items-center gap-2 rounded-xl border-2 px-2 py-1 shadow-lg ${
              selectedGeneralId === null && selectedDivisionIds.length === allDivisions.length && allDivisions.length > 0
                ? 'border-gold bg-gold/20'
                : 'border-gold/65 bg-panel/95'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                const ids = allDivisions.map((d) => d.id);
                if (ids.length > 0) {
                  selectDivisions(ids, null);
                  setActiveSidePanel('armyList');
                }
              }}
              title={`${officerName(fieldMarshal.nameAr)} — ${COMMANDER_AR.selectAll}`}
              className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 border-amber-400/80 bg-slate-900"
            >
              <UnitSprite
                src={getGeneralPortraitSrc(true, fieldMarshal.id, fieldMarshal.traits, playerCountryId)}
                alt={officerName(fieldMarshal.nameAr)}
                className="h-full w-full object-cover"
                fallback={<OfficerPortraitSvg isMarshal />}
              />
              <span className="absolute bottom-0 right-0 rounded-tl bg-amber-500 px-1 font-mono text-[11px] font-black text-slate-950">
                {allDivisions.length}
              </span>
            </button>
            <div className="flex flex-col gap-0.5">
              <CommanderText
                title={fieldMarshal.nameAr}
                fallbackRank={COMMANDER_AR.marshal}
                level={fieldMarshal.level}
                status={statusOf(null, generals.flatMap((g) => (g.planTargetIndex === undefined ? [] : [g.planTargetIndex])))}
                onFront={() => {
                  if (warTargets.length === 1 && peaceNeighborTargets.length === 0) handleAssignFrontline(warTargets[0]);
                  else setFrontlinePickerOfficerId(frontlinePickerOfficerId === -1 ? null : -1);
                }}
              />
            </div>
          </div>
        )}

        {leftGenerals.map(renderGeneralCard)}
      </div>
    </div>
  );
}
