import { useState } from 'react';
import { COUNTRIES } from '../data';
import { COMMANDER_AR, FRONT_PLAN_AR, FRONTLINE_UI_AR } from '../i18n/ar';
import { PANELS_AR } from '../i18n/panelsAr';
import { MAX_DIVISIONS_PER_GENERAL, type FrontPlan, type PlayerCommand } from '../sim-core';
import { getBorderingCountries } from '../sim-core/theater';
import { CommanderCard, type CommanderOrders } from './army/CommanderCard';
import { FrontPicker } from './army/FrontPicker';
import { LensStrip, stripPlace } from './army/LensStrip';
import { commanderStatus, officerName } from './commanderCard';
import { useUnitLens } from './LensBar';
import { useSimStore } from './store';

const T = PANELS_AR.army;

/** Attack is possible only with a plan against a country the nation is at war with. */
export function attackProblem(plans: readonly FrontPlan[], enemies: ReadonlySet<number>): string | null {
  if (plans.length === 0) return T.needFront;
  if (!plans.some((p) => enemies.has(p.targetIndex))) return T.needWar;
  return null;
}

/**
 * The chain of command at the bottom: the marshal above, and an arrow down to each general.
 * Each general orders the divisions assigned to that card; the marshal orders the whole army.
 * The selected divisions are listed at the side (`SelectionPanel`), never here.
 */
export function ArmyBar() {
  const drawerOpen = useSimStore(
    (s) => s.selectedCountry !== null || s.activeSidePanel !== null || s.influenceMarketOpen,
  );
  // The battle window and the list of wars use the same corner.
  const battleOpen = useSimStore((s) => s.selectedBattleId !== null || s.warsOpen);
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const playerCountry = useSimStore((s) => s.playerCountry);
  const detail = useSimStore((s) => s.playerDetail);
  const wars = useSimStore((s) => s.wars);
  const activeBattles = useSimStore((s) => s.activeBattles);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const selectedGeneralId = useSimStore((s) => s.selectedGeneralId);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const clearSelection = useSimStore((s) => s.clearDivisionSelection);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);
  const frontDrawMode = useSimStore((s) => s.frontDrawMode);
  const unitLens = useUnitLens((s) => s.lens);

  if (unitLens !== 'army') return <LensStrip lens={unitLens} />;
  if (!detail) return null;

  const marshal = detail.fieldMarshal;
  const generals = detail.generals ?? [];
  const divisions = detail.divisions ?? [];
  const plans = detail.frontPlans ?? [];
  const countryId = COUNTRIES[playerCountry]?.countryId;
  if (!marshal && generals.length === 0) return null;

  const warTargets = [
    ...new Set(
      wars
        .filter((w) => w.attacker === playerCountry || w.defender === playerCountry)
        .map((w) => (w.attacker === playerCountry ? w.defender : w.attacker)),
    ),
  ];
  const enemies = new Set(warTargets);
  const neighbors = getBorderingCountries(playerCountry);
  const peaceTargets = neighbors.filter((c) => !enemies.has(c));
  const plansOf = (generalId: number) => plans.filter((p) => p.generalIds.includes(generalId));

  /** A general's own front, or one front of the whole army under the marshal. */
  const orderFront = (target: number, officerId: number) => {
    const name = COUNTRIES[target]?.nameAr ?? '';
    const toast = enemies.has(target) ? FRONTLINE_UI_AR.assignedWarToast(name) : FRONTLINE_UI_AR.assignedPeaceToast(name);
    const wholeArmy = officerId === marshal?.id;
    const base = { country: playerCountry, targetCountry: target };
    // Without a shared border there is no line to hold: the engine gathers the divisions at the ports.
    if (!neighbors.includes(target)) {
      const under = wholeArmy ? generals.filter((g) => g.assignedDivisionIds.length > 0) : generals.filter((g) => g.id === officerId);
      for (const g of under) sendCommand({ type: 'assignFrontline', ...base, generalId: g.id }, toast);
    } else {
      sendCommand({ type: 'setFrontPlan', ...base, generalIds: [officerId] }, toast);
    }
    if (wholeArmy) {
      const led = new Set(generals.flatMap((g) => g.assignedDivisionIds));
      const rest = divisions.filter((d) => !led.has(d.id)).map((d) => d.id);
      if (rest.length > 0) sendCommand({ type: 'assignFrontline', ...base, divisionIds: rest }, toast);
    }
    setPickerFor(null);
  };

  const ordersFor = (officerId: number, own: readonly FrontPlan[]): CommanderOrders => {
    const each = (type: 'startFrontPlan' | 'pauseFrontPlan' | 'deleteFrontPlan', list: readonly FrontPlan[], toast: string) => {
      for (const p of list) sendCommand({ type, country: playerCountry, planId: p.id } as PlayerCommand, toast);
    };
    return {
      attackProblem: attackProblem(own, enemies),
      attacking: own.length > 0 && own.every((p) => p.state === 'attacking'),
      hasPlan: own.length > 0,
      onFront: () => {
        if (warTargets.length === 1 && peaceTargets.length === 0) orderFront(warTargets[0], officerId);
        else setPickerFor(pickerFor === officerId ? null : officerId);
      },
      onAttack: () => each('startFrontPlan', own.filter((p) => enemies.has(p.targetIndex)), T.started),
      onPause: () => each('pauseFrontPlan', own, T.stopped),
      onDelete: () => each('deleteFrontPlan', own, T.cancelled),
    };
  };

  const statusOf = (ids: readonly number[] | null, targets: readonly number[]) =>
    commanderStatus(ids === null ? divisions : divisions.filter((d) => ids.includes(d.id)), targets, activeBattles, enemies);
  const allSelected = divisions.length > 0 && selectedGeneralId === null && selectedDivisionIds.length === divisions.length;

  return (
    <div
      className={`pointer-events-none fixed bottom-2 z-25 flex flex-col gap-1.5 *:pointer-events-auto ${
        // With nothing open on the right the bar leaves the middle of the map free.
        drawerOpen || battleOpen ? 'items-center' : 'items-start'
      } ${stripPlace(drawerOpen, battleOpen)}`}
      dir="rtl"
    >
      {frontDrawMode && (
        <div className="rounded-lg border border-gold/65 bg-surface/96 px-3 py-1 text-[11px] font-bold text-amber-100 shadow-lg">
          {frontDrawMode === 'front' ? FRONT_PLAN_AR.drawingFrontHint : FRONT_PLAN_AR.drawingArrowHint}
        </div>
      )}
      {pickerFor !== null && (
        <FrontPicker
          warTargets={warTargets}
          peaceTargets={peaceTargets}
          onPick={(target) => orderFront(target, pickerFor)}
          onClose={() => setPickerFor(null)}
        />
      )}

      <div className="max-w-full overflow-x-auto pb-1">
        <div className="flex w-max min-w-full flex-col items-center">
          {marshal && (
            <CommanderCard
              officer={marshal}
              marshal
              countryId={countryId}
              capacity={`${divisions.length}`}
              status={statusOf(null, plans.map((p) => p.targetIndex))}
              selected={allSelected}
              orders={ordersFor(marshal.id, plans)}
              onSelect={() => (allSelected ? clearSelection() : selectDivisions(divisions.map((d) => d.id), null))}
            />
          )}
          {marshal && generals.length > 0 && <span className="h-2 w-0.5 bg-gold" />}
          <div className="flex">
            {generals.map((g, i) => (
              <div key={g.id} className="relative flex flex-col items-center px-1">
                {marshal && (
                  <>
                    {/* The line from the marshal spreads to every general and ends in an arrow. */}
                    <span
                      className={`absolute top-0 h-0.5 bg-gold ${i === 0 ? 'right-1/2' : 'right-0'} ${i === generals.length - 1 ? 'left-1/2' : 'left-0'}`}
                    />
                    <span className="h-1.5 w-0.5 bg-gold" />
                    <span className="h-0 w-0 border-x-4 border-t-[6px] border-x-transparent border-t-gold" />
                  </>
                )}
                <CommanderCard
                  officer={g}
                  countryId={countryId}
                  capacity={`${g.assignedDivisionIds.length}/${MAX_DIVISIONS_PER_GENERAL}`}
                  status={statusOf(g.assignedDivisionIds, g.planTargetIndex === undefined ? [] : [g.planTargetIndex])}
                  planText={
                    g.planTargetIndex === undefined
                      ? undefined
                      : FRONTLINE_UI_AR.planBonus(COUNTRIES[g.planTargetIndex]?.nameAr ?? '', g.planBonusPct ?? 0)
                  }
                  selected={selectedGeneralId === g.id}
                  dropping={dragOver === g.id}
                  orders={ordersFor(g.id, plansOf(g.id))}
                  onSelect={() => {
                    if (selectedGeneralId === g.id) {
                      clearSelection();
                      return;
                    }
                    selectDivisions(g.assignedDivisionIds.slice(), g.id);
                    if (g.assignedDivisionIds.length === 0) showToast(`${officerName(g.nameAr)}: ${COMMANDER_AR.noDivisions}`);
                  }}
                  drag={{
                    onDragOver: (e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOver !== g.id) setDragOver(g.id);
                    },
                    onDragLeave: () => setDragOver((now) => (now === g.id ? null : now)),
                    onDrop: (e) => {
                      e.preventDefault();
                      setDragOver(null);
                      const divisionId = Number(e.dataTransfer.getData('text/plain'));
                      if (!Number.isFinite(divisionId) || divisionId <= 0) return;
                      sendCommand(
                        { type: 'assignDivisionToGeneral', country: playerCountry, divisionId, generalId: g.id },
                        T.assigned(officerName(g.nameAr)),
                      );
                    },
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
