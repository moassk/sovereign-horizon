import { LENS_STRIP_AR, UNIT_LENS_AR, type UnitLens } from '../../i18n/ar';
import { useSimStore } from '../store';

/** The strip sits between the lens buttons on the left and whatever is open on the right. */
export function stripPlace(drawerOpen: boolean, battleOpen: boolean): string {
  return `left-[290px] ${drawerOpen ? 'right-[428px]' : battleOpen ? 'right-[348px]' : 'right-4'}`;
}

/** Read-only list of the player's fleets, air wings or division supply (lenses F2–F4). */
export function LensStrip({ lens }: { lens: Exclude<UnitLens, 'army'> }) {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const fleets = useSimStore((s) => s.fleets);
  const airAssignments = useSimStore((s) => s.airAssignments);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const drawerOpen = useSimStore(
    (s) => s.selectedCountry !== null || s.activeSidePanel !== null || s.influenceMarketOpen,
  );
  const battleOpen = useSimStore((s) => s.selectedBattleId !== null || s.warsOpen);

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
