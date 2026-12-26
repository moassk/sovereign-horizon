import { useEffect, useState } from 'react';
import { Building2, Factory, Layers, Minus, Plus, Trash2, Zap } from 'lucide-react';
import { daysAr, moneyAr } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { PANELS_AR } from '../i18n/panelsAr';
import { UnitSprite } from '../map/unitSprites';
import { BUILDING_DEFS, type BuildingType, type CountryDetailView } from '../sim-core';
import { useBuildTab } from './buildTab';
import { crewOfNew, daysWith } from './buildDays';
import { useSimStore } from './store';

const T = PANELS_AR.build;
const MAX_QUEUE = 8;

const IMAGE: Record<BuildingType, string> = {
  civilianFactory: 'civilian_factory',
  militaryFactory: 'military_factory',
  navalDockyard: 'dockyard',
  refinery: 'oil_refinery',
  extractionSite: 'extraction_site',
  railwayLevel: 'railway_hub',
  supplyHub: 'supply_hub',
  powerPlant: 'power_station',
  fuelMunitionsSilo: 'fuel_silo',
  airbase: 'airbase',
  navalBase: 'naval_base',
  landFort: 'fortification',
  coastalFort: 'coastal_fort',
  radar: 'radar_station',
  antiAir: 'anti_air',
};

const CATEGORIES: { id: string; titleAr: string; items: BuildingType[] }[] = [
  { id: 'industry', titleAr: 'الصناعة والموارد', items: ['civilianFactory', 'militaryFactory', 'navalDockyard', 'refinery', 'extractionSite'] },
  { id: 'logistics', titleAr: 'الطاقة والإمداد والتخزين', items: ['powerPlant', 'railwayLevel', 'supplyHub', 'fuelMunitionsSilo'] },
  { id: 'defense', titleAr: 'القواعد والدفاعات', items: ['airbase', 'navalBase', 'landFort', 'coastalFort', 'radar', 'antiAir'] },
];

function Picture({ type, className }: { type: BuildingType; className: string }) {
  return (
    <UnitSprite
      src={`/assets/buildings/${IMAGE[type]}.webp`}
      alt=""
      className={`object-cover ${className}`}
      fallback={
        <span className={`flex items-center justify-center bg-slate-900 text-slate-400 ${className}`}>
          <Building2 size={16} />
        </span>
      }
    />
  );
}

/** Why a building cannot be ordered now, or null. The engine checks the same things again. */
export function buildProblem(type: BuildingType, detail: CountryDetailView | null, treasury: number, priceB?: number): string | null {
  const def = BUILDING_DEFS[type];
  if (def.coastalOnly && detail && !detail.isCoastal) return T.noCoast;
  const ordered = (detail?.buildQueue ?? []).filter((q) => q.type === type).length;
  if ((detail?.buildings[type] ?? 0) + ordered >= def.maxCount) return T.maxReached;
  if ((detail?.buildQueue.length ?? 0) >= MAX_QUEUE) return T.queueFull;
  if (def.usesSlot && (detail?.buildingSlotsUsed ?? 0) >= (detail?.buildingSlotsMax ?? 0)) return T.noSlot;
  const price = priceB ?? detail?.construction?.pricesB[type] ?? def.treasuryCostB;
  if (treasury < price) return T.noMoney(moneyAr(price, 1));
  return null;
}

/** Minus and plus from 1 to 10, and «تلقائي» for an even share. */
function FactoryStepper({
  value,
  auto,
  max,
  onChange,
}: {
  value: number;
  auto: boolean;
  max: number;
  onChange: (factories: number | null) => void;
}) {
  const button = 'flex h-6 w-6 items-center justify-center rounded border border-border bg-panel text-slate-100 hover:border-gold/70 disabled:opacity-30';
  return (
    <span className="flex items-center gap-1">
      <button type="button" aria-label={T.less} title={T.less} disabled={value <= 1} onClick={() => onChange(Math.max(1, value - 1))} className={button}>
        <Minus size={12} />
      </button>
      <span className="w-6 text-center font-mono text-sm font-bold tabular-nums text-slate-50">{value}</span>
      <button type="button" aria-label={T.moreFactories} title={T.moreFactories} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={button}>
        <Plus size={12} />
      </button>
      <button
        type="button"
        aria-pressed={auto}
        title={T.autoTitle}
        onClick={() => onChange(auto ? Math.max(1, value) : null)}
        className={`h-6 rounded border px-1.5 text-[11px] font-bold ${auto ? 'border-gold bg-gold/20 text-amber-100' : 'border-border bg-panel text-slate-300 hover:border-gold/60'}`}
      >
        {T.auto}
      </button>
    </span>
  );
}

/** The projects first, with the factories on each, then the buildings to choose from. */
export function BuildSection({
  countryIndex,
  isPlayer,
  detail,
  wide = false,
}: {
  countryIndex: number;
  isPlayer: boolean;
  detail: CountryDetailView | null;
  wide?: boolean;
}) {
  const treasury = useSimStore((s) => s.fields.treasury[countryIndex] ?? 0);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const queue = detail?.buildQueue ?? [];
  const view = detail?.construction;
  const max = view?.maxFactoriesPerProject ?? 10;
  const limit = view?.projectLimit ?? MAX_QUEUE;
  const setTab = useBuildTab((s) => s.setTab);
  const points = view?.pointsPerFactory ?? 0;
  /** Factories asked for on the next project; null: an even share. */
  const [chosen, setChosen] = useState<number | null>(null);
  /** A click on a project shows its new days at once; the engine's answer then takes over. */
  const [asked, setAsked] = useState<Record<number, number>>({});
  useEffect(() => setAsked({}), [view?.projects]);
  const crewNext = view ? crewOfNew(view, chosen) : 0;
  const locked = new Set(Object.keys(detail?.notResearched ?? {}));
  const hidden = CATEGORIES.flatMap((c) => c.items).filter((b) => locked.has(b));

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
        {(
          [
            [T.together, `${Math.min(queue.length, limit)} من ${limit}`, queue.length < limit ? 'text-amber-300' : 'text-emerald-300', <Layers key="i" size={11} />],
            [T.free, `${view?.factoriesFree ?? 0} من ${view?.factories ?? 0}`, (view?.factoriesFree ?? 0) > 0 ? 'text-amber-300' : 'text-emerald-300', <Factory key="i" size={11} />],
            [T.slots, `${(detail?.buildingSlotsMax ?? 0) - (detail?.buildingSlotsUsed ?? 0)}`, 'text-sky-300', <Building2 key="i" size={11} />],
            [detail?.power && detail.power.surplus < 0 ? T.powerShort : T.powerLeft, `${Math.round(Math.abs(detail?.power?.surplus ?? 0) * 10) / 10}`, (detail?.power?.surplus ?? 0) < 0 ? 'text-rose-300' : 'text-emerald-300', <Zap key="i" size={11} />],
          ] as const
        ).map(([label, value, tone, icon]) => (
          <div key={label} className="rounded-lg border border-border bg-panel/80 py-1.5">
            <div className="flex items-center justify-center gap-1 text-slate-400">
              {icon}
              {label}
            </div>
            <div className={`font-mono text-sm font-bold tabular-nums ${tone}`}><Bidi>{value}</Bidi></div>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-border bg-panel/80 p-2 text-[11px]">
        <h3 className="mb-1.5 text-xs font-bold text-amber-100"><Bidi>{T.queue(queue.length, MAX_QUEUE)}</Bidi></h3>
        {queue.length === 0 && <p className="text-slate-400">{T.empty}</p>}
        <div className="space-y-1.5">
          {queue.map((item, i) => {
            const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.cost)) * 100));
            const project = view?.projects.find((p) => p.itemId === item.id);
            const wanted = asked[item.id];
            const crew = wanted ?? project?.factories ?? 0;
            const waitsTurn = i >= limit;
            const left = wanted !== undefined && !waitsTurn ? daysWith(wanted, item.cost - item.progress, points) : (project?.daysLeft ?? null);
            return (
              <div key={item.id} data-project className="flex items-center gap-2 rounded-md border border-border bg-surface/80 p-1.5">
                <Picture type={item.type} className="h-10 w-14 shrink-0 rounded" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 font-bold">
                    <span className="truncate text-slate-100">
                      {detail?.power?.plants?.find((p) => p.kind === item.plant)?.nameAr ?? BUILDING_DEFS[item.type].nameAr}
                    </span>
                    <span className={left === null ? 'text-amber-300' : 'text-sky-200'}>
                      <Bidi>{left === null ? (waitsTurn ? T.waitsTurn : T.waiting) : daysAr(left)}</Bidi>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    {isPlayer && project ? (
                      <FactoryStepper
                        value={crew}
                        auto={project.auto && wanted === undefined}
                        max={max}
                        onChange={(n) => {
                          if (n !== null) setAsked({ ...asked, [item.id]: n });
                          sendCommand({ type: 'setProjectFactories', country: countryIndex, itemId: item.id, factories: n });
                        }}
                      />
                    ) : (
                      <span className="text-slate-300"><Bidi>{T.crew(crew)}</Bidi></span>
                    )}
                    <span className="mr-auto font-mono tabular-nums text-slate-400"><Bidi>{pct}%</Bidi></span>
                  </div>
                </div>
                {isPlayer && (
                  <button
                    type="button"
                    title={T.cancel}
                    aria-label={T.cancel}
                    onClick={() => sendCommand({ type: 'cancelBuilding', country: countryIndex, itemId: item.id })}
                    className="p-1 text-rose-300 hover:text-rose-200"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {isPlayer && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-gold/45 bg-gold/8 px-2.5 py-1.5 text-[11px]">
          <span className="font-bold text-amber-100">{T.nextProject}</span>
          <FactoryStepper value={chosen ?? Math.max(1, crewNext)} auto={chosen === null} max={max} onChange={setChosen} />
        </div>
      )}
      <p className="text-[11px] text-slate-400"><Bidi>{T.rule(view?.extraFactoryPct ?? 15, limit)}</Bidi></p>

      {CATEGORIES.map((cat) => {
        const items = cat.items.filter((b) => !locked.has(b));
        if (items.length === 0) return null;
        return (
          <section key={cat.id}>
            <h3 className="mb-1 text-[11px] font-bold text-slate-200">{cat.titleAr}</h3>
            {items.includes('railwayLevel') && <p className="mb-1 text-[11px] text-slate-400"><Bidi>{T.railway}</Bidi></p>}
            <div className={`grid gap-1.5 ${wide ? 'grid-cols-6' : 'grid-cols-3'}`}>
              {items.map((type) => {
                const def = BUILDING_DEFS[type];
                const problem = buildProblem(type, detail, treasury);
                const eta = daysWith(crewNext, def.buildCost, points);
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={!isPlayer || problem !== null}
                    title={[T.owned(detail?.buildings[type] ?? 0, def.maxCount), def.descAr, type === 'railwayLevel' && T.railway, problem].filter(Boolean).join('\n')}
                    aria-label={T.add(def.nameAr)}
                    onClick={() =>
                      // There are four kinds of power plants: the choice is made on their own tab.
                      type === 'powerPlant' && detail?.power?.plants ? setTab('power') : sendCommand(
                        { type: 'queueBuilding', country: countryIndex, buildingType: type, ...(chosen === null ? {} : { factories: chosen }) },
                        `تمت إضافة ${def.nameAr} إلى المشاريع`,
                      )
                    }
                    className="group overflow-hidden rounded-lg border border-border bg-panel text-right text-[11px] transition duration-150 hover:border-gold/70 disabled:cursor-not-allowed"
                  >
                    <span className="relative block">
                      <Picture type={type} className={`h-14 w-full ${problem ? 'opacity-40 grayscale' : ''}`} />
                      <span className="absolute top-1 left-1 rounded bg-surface/90 px-1.5 font-mono text-xs font-bold tabular-nums text-amber-100">
                        {detail?.buildings[type] ?? 0}
                      </span>
                    </span>
                    <span className="block px-1.5 py-1">
                      <span className="block truncate font-bold text-slate-100">{def.nameAr}</span>
                      {problem ? (
                        <span className="block leading-tight text-rose-300"><Bidi>{problem}</Bidi></span>
                      ) : (
                        <>
                          <span className="block text-amber-300"><Bidi>{moneyAr(view?.pricesB[type] ?? def.treasuryCostB, 1)}</Bidi></span>
                          <span className="block text-slate-400"><Bidi>{type === 'powerPlant' ? PANELS_AR.plants.choose : eta === null ? (queue.length >= limit ? T.waitsTurn : T.waiting) : daysAr(eta)}</Bidi></span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {hidden.length > 0 && (
        <p
          className="rounded-lg border border-dashed border-border px-2.5 py-1.5 text-[11px] text-slate-400"
          title={hidden.map((b) => `${BUILDING_DEFS[b].nameAr}: ${detail?.notResearched?.[b]}`).join('\n')}
        >
          <Bidi>{`${T.hidden(hidden.length)}: ${hidden.map((b) => BUILDING_DEFS[b].nameAr).join('، ')}`}</Bidi>
        </p>
      )}
    </div>
  );
}
