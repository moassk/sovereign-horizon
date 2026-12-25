import { Mountain } from 'lucide-react';
import { getStrategicZoneById } from '../sim-core';
import { ZONE_WORK_DEFS } from '../sim-core/construction';
import { TERRAIN_PREP_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { TERRAIN_CAPABILITY_AR, TERRAIN_OBSTACLE_AR } from '../sim-core/terrainPenalty';
import { KIT_PER_BATTALION, KIT_PRICE_B, TERRAIN_FOCUSES, TRAINING_XP_COST, type TerrainFocus } from '../sim-core/terrainPrep';
import { useSimStore } from './store';

const BUY = 100;

/** Each division's terrain capabilities, its penalty per terrain, and how to improve them. */
export function TerrainReadiness() {
  const detail = useSimStore((s) => s.playerDetail);
  const country = useSimStore((s) => s.playerCountry);
  const sendCommand = useSimStore((s) => s.sendCommand);
  if (!detail?.terrainReadiness) return null;

  return (
    <section data-panel="terrain" className="space-y-2 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
      <div className="flex items-center justify-between text-xs font-bold text-emerald-200">
        <span className="flex items-center gap-1.5">
          <Mountain size={14} />
          {TERRAIN_PREP_AR.title}
        </span>
        <span className="text-[11px] text-amber-200">
          <Bidi>{TERRAIN_PREP_AR.armyXp(detail.armyXp ?? 0)}</Bidi>
        </span>
      </div>

      <p className="text-[11px] leading-snug text-slate-400">{TERRAIN_PREP_AR.kitsHint}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {TERRAIN_FOCUSES.map((terrain, i) => (
          <button
            key={terrain}
            type="button"
            onClick={() =>
              sendCommand(
                { type: 'purchaseTerrainKit', country, terrain, amount: BUY },
                TERRAIN_PREP_AR.ordered(BUY, TERRAIN_PREP_AR.kits[terrain]),
              )
            }
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-1.5 text-center hover:border-amber-400/60"
          >
            <span className="block text-[11px] text-slate-400">{TERRAIN_PREP_AR.kits[terrain]}</span>
            <span className="block font-mono text-xs font-bold text-sky-300">{detail.terrainKits?.[i] ?? 0}</span>
            <span className="mt-0.5 block rounded border border-amber-500/35 bg-amber-500/12 text-[11px] font-bold text-amber-200">
              <Bidi>{TERRAIN_PREP_AR.buy(BUY, BUY * KIT_PRICE_B)}</Bidi>
            </span>
          </button>
        ))}
      </div>

      {(detail.zoneWorks?.length ?? 0) > 0 && (
        <ul className="max-h-32 space-y-1 overflow-y-auto text-[11px]">
          {detail.zoneWorks!.map((work) => (
            <li key={`${work.zoneId}-${work.type}`} className="flex items-center justify-between gap-2">
              <span className="truncate text-slate-300">
                {ZONE_WORK_DEFS[work.type].nameAr} — {getStrategicZoneById(work.zoneId)?.nameAr}
              </span>
              {work.daysLeft === undefined ? (
                <button
                  type="button"
                  onClick={() => sendCommand({ type: 'buildZoneWork', country, zoneId: work.zoneId, work: work.type })}
                  className="shrink-0 rounded border border-slate-700 px-1.5 py-0.5 font-bold text-sky-200 hover:border-sky-400"
                >
                  <Bidi>{TERRAIN_PREP_AR.build(ZONE_WORK_DEFS[work.type].costB)}</Bidi>
                </button>
              ) : (
                <span className="shrink-0 text-amber-300">
                  <Bidi>{work.daysLeft === 0 ? TERRAIN_PREP_AR.built : TERRAIN_PREP_AR.building(work.daysLeft)}</Bidi>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] leading-snug text-slate-400">{TERRAIN_PREP_AR.penaltyHint}</p>
      <ul className="max-h-64 space-y-1.5 overflow-y-auto">
        {detail.terrainReadiness.map((row) => {
          const div = detail.divisions.find((d) => d.id === row.divisionId);
          if (!div) return null;
          return (
            <li key={row.divisionId} className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bold text-slate-100">{div.nameAr}</span>
                <span className="shrink-0 text-slate-400">
                  {(['desert', 'mountain', 'river'] as const).map((o) => (
                    <span key={o} className="ms-2">
                      {TERRAIN_OBSTACLE_AR[o]} <Bidi>-{row.penalties[o]}%</Bidi>
                    </span>
                  ))}
                </span>
              </div>
              <div className="text-slate-400">
                {row.capabilities.map((c) => TERRAIN_CAPABILITY_AR[c]).join('، ') || TERRAIN_PREP_AR.none}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {div.trainingTerrain ? (
                  <span className="text-amber-300">
                    <Bidi>{TERRAIN_PREP_AR.training(TERRAIN_OBSTACLE_AR[div.trainingTerrain], div.trainingDaysLeft ?? 0)}</Bidi>
                  </span>
                ) : (
                  <select
                    aria-label={TERRAIN_PREP_AR.train}
                    value=""
                    onChange={(e) =>
                      sendCommand({ type: 'trainTerrain', country, divisionId: div.id, terrain: e.target.value as TerrainFocus })
                    }
                    className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-200"
                  >
                    <option value="" disabled>
                      {TERRAIN_PREP_AR.trainCost(TRAINING_XP_COST)}
                    </option>
                    {TERRAIN_FOCUSES.map((t) => (
                      <option key={t} value={t}>
                        {TERRAIN_OBSTACLE_AR[t]}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label={TERRAIN_PREP_AR.kit}
                  value={div.terrainKit ?? ''}
                  onChange={(e) =>
                    sendCommand({
                      type: 'assignTerrainKit',
                      country,
                      divisionId: div.id,
                      terrain: (e.target.value || null) as TerrainFocus | null,
                    })
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-slate-200"
                >
                  <option value="">{TERRAIN_PREP_AR.noKit}</option>
                  {TERRAIN_FOCUSES.map((t) => (
                    <option key={t} value={t}>
                      {TERRAIN_PREP_AR.kits[t]} ({div.stats.totalBattalions * KIT_PER_BATTALION})
                    </option>
                  ))}
                </select>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
