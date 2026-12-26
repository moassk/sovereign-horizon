import { Building2, Factory, Trash2, Zap } from 'lucide-react';
import { daysAr, moneyAr } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { PANELS_AR } from '../i18n/panelsAr';
import { UnitSprite } from '../map/unitSprites';
import { BUILDING_DEFS, FACTORIES_PER_PROJECT, type BuildingType, type CountryDetailView } from '../sim-core';
import { crewsOf, queueDays } from './buildDays';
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
export function buildProblem(type: BuildingType, detail: CountryDetailView | null, treasury: number): string | null {
  const def = BUILDING_DEFS[type];
  if (def.coastalOnly && detail && !detail.isCoastal) return T.noCoast;
  if ((detail?.buildings[type] ?? 0) >= def.maxCount) return T.maxReached;
  if ((detail?.buildQueue.length ?? 0) >= MAX_QUEUE) return T.queueFull;
  if (def.usesSlot && (detail?.buildingSlotsUsed ?? 0) >= (detail?.buildingSlotsMax ?? 0)) return T.noSlot;
  if (treasury < def.treasuryCostB) return T.noMoney(moneyAr(def.treasuryCostB, 1));
  return null;
}

/** The projects first, with the factories on each, then the buildings to choose from. */
export function BuildSection({
  countryIndex,
  isPlayer,
  detail,
  factories,
  pointsPerFactory,
  wide = false,
}: {
  countryIndex: number;
  isPlayer: boolean;
  detail: CountryDetailView | null;
  factories: number;
  pointsPerFactory: number;
  wide?: boolean;
}) {
  const treasury = useSimStore((s) => s.fields.treasury[countryIndex] ?? 0);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const queue = detail?.buildQueue ?? [];
  const days = queueDays(queue, factories, pointsPerFactory);
  const crews = crewsOf(queue.length, factories);
  const idle = Math.max(0, factories - crews.reduce((a, b) => a + b, 0));
  const locked = new Set(Object.keys(detail?.notResearched ?? {}));
  const hidden = CATEGORIES.flatMap((c) => c.items).filter((b) => locked.has(b));

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
        {(
          [
            [T.free, `${idle} من ${factories}`, idle > 0 ? 'text-amber-300' : 'text-emerald-300', <Factory key="i" size={11} />],
            [T.slots, `${(detail?.buildingSlotsMax ?? 0) - (detail?.buildingSlotsUsed ?? 0)}`, 'text-sky-300', <Building2 key="i" size={11} />],
            [T.power, `${Math.round((detail?.powerEfficiency ?? 1) * 100)}%`, 'text-amber-300', <Zap key="i" size={11} />],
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
            const left = days[i];
            return (
              <div key={item.id} data-project className="flex items-center gap-2 rounded-md border border-border bg-surface/80 p-1.5">
                <Picture type={item.type} className="h-10 w-14 shrink-0 rounded" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 font-bold">
                    <span className="truncate text-slate-100">{BUILDING_DEFS[item.type].nameAr}</span>
                    <span className={left === null ? 'text-amber-300' : 'text-sky-200'}>
                      <Bidi>{left === null ? T.waiting : `~${daysAr(left)}`}</Bidi>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 flex items-center gap-0.5" title={T.crew(crews[i])} aria-label={T.crew(crews[i])}>
                    {Array.from({ length: FACTORIES_PER_PROJECT }, (_, k) => (
                      <span key={k} className={`h-2 w-3 rounded-[2px] ${k < crews[i] ? 'bg-emerald-400' : 'bg-slate-700'}`} />
                    ))}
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

      {CATEGORIES.map((cat) => {
        const items = cat.items.filter((b) => !locked.has(b));
        if (items.length === 0) return null;
        return (
          <section key={cat.id}>
            <h3 className="mb-1 text-[11px] font-bold text-slate-200">{cat.titleAr}</h3>
            <div className={`grid gap-1.5 ${wide ? 'grid-cols-6' : 'grid-cols-3'}`}>
              {items.map((type) => {
                const def = BUILDING_DEFS[type];
                const problem = buildProblem(type, detail, treasury);
                const eta = queueDays([...queue, { cost: def.buildCost, progress: 0 }], factories, pointsPerFactory).at(-1) ?? null;
                return (
                  <button
                    key={type}
                    type="button"
                    disabled={!isPlayer || problem !== null}
                    title={[T.owned(detail?.buildings[type] ?? 0, def.maxCount), def.descAr, problem].filter(Boolean).join('\n')}
                    aria-label={T.add(def.nameAr)}
                    onClick={() =>
                      sendCommand(
                        { type: 'queueBuilding', country: countryIndex, buildingType: type },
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
                          <span className="block text-amber-300"><Bidi>{moneyAr(def.treasuryCostB, 1)}</Bidi></span>
                          <span className="block text-slate-400"><Bidi>{eta === null ? T.waiting : `~${daysAr(eta)}`}</Bidi></span>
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
