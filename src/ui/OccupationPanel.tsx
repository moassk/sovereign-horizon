import { useMemo, useState } from 'react';
import { countAr, divisionsAr, OCCUPATION_OUTPUT_AR, ppAr } from '../i18n/ar';
import { Flame, ShieldAlert, Skull } from 'lucide-react';
import { countryNameAr } from '../i18n/ar';
import {
  LOOT_RESISTANCE_SPIKE,
  LOOT_WORLD_TENSION_SPIKE,
  SCORCHED_EARTH_PP_COST,
  SCORCHED_WORLD_TENSION_SPIKE,
  getCountryStrategicZones,
  getStrategicZoneById,
} from '../sim-core';
import { ConfirmDialog } from './components/ConfirmDialog';
import { InstantTooltip, type InstantTooltipInfo } from './components/InstantTooltip';
import { lootAction, scorchedEarthAction, type PendingAction } from './confirmActions';
import { OccupiedIndustry } from './panels/OccupiedIndustry';
import { PANELS_AR } from '../i18n/panelsAr';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

/**
 * Occupation, Resistance, Compliance, Looting & Scorched Earth Controls (Phase 4-B).
 * Displays player-occupied enemy zones and threatened national zones inside WarsDrawer.
 */
export function OccupationPanel() {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [hoverInfo, setHoverInfo] = useState<InstantTooltipInfo | null>(null);

  const playerCountry = useSimStore((s) => s.playerCountry);
  const fields = useSimStore((s) => s.fields);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const zoneControl = useSimStore((s) => s.zoneControl);
  const zoneOccupation = useSimStore((s) => s.zoneOccupation);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const wars = useSimStore((s) => s.wars);
  const sendCommand = useSimStore((s) => s.sendCommand);

  void dataVersion;
  const playerPp = fields.politicalPower[playerCountry] ?? 0;
  const playerAtWar = wars.some((w) => w.attacker === playerCountry || w.defender === playerCountry);

  const relevantZones = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      zoneId: string;
      nameAr: string;
      isForeignOccupied: boolean;
      originCountry: number;
      resistance: number;
      compliance: number;
      output: number;
      looted: boolean;
      scorched: boolean;
      infraDamage: number;
      garrisonCount: number;
    }> = [];

    const countGarrison = (zoneId: string) => {
      const divs = playerDetail?.divisions ?? [];
      let count = 0;
      for (const d of divs) {
        if (d.zoneId === zoneId && d.strength > 0 && !d.targetZoneId) count++;
      }
      return count;
    };

    // 1. Foreign zones occupied by the player
    for (const [zoneId, owner] of Object.entries(zoneControl)) {
      if (owner !== playerCountry) continue;
      const z = getStrategicZoneById(zoneId);
      if (!z || z.countryIndex === playerCountry) continue;
      seen.add(zoneId);
      const occ = zoneOccupation[zoneId];
      list.push({
        zoneId,
        nameAr: z.nameAr,
        isForeignOccupied: true,
        originCountry: z.countryIndex,
        resistance: Math.round(occ?.resistance ?? 25),
        compliance: Math.round(occ?.compliance ?? 5),
        output: Math.round(occ?.output ?? 0),
        looted: Boolean(occ?.looted),
        scorched: Boolean(occ?.scorched),
        infraDamage: Math.round((occ?.infraDamage ?? 0) * 100),
        garrisonCount: countGarrison(zoneId),
      });
    }

    // 2. If at war, also show up to 3 threatened own strategic zones for Scorched Earth defense
    if (playerAtWar) {
      const homeZones = getCountryStrategicZones(playerCountry);
      let added = 0;
      for (const z of homeZones) {
        if (added >= 3 || seen.has(z.id)) continue;
        const owner = zoneControl[z.id] ?? z.countryIndex;
        if (owner !== playerCountry) continue;
        const occ = zoneOccupation[z.id];
        list.push({
          zoneId: z.id,
          nameAr: z.nameAr,
          isForeignOccupied: false,
          originCountry: playerCountry,
          resistance: 0,
          compliance: 100,
          output: 100,
          looted: false,
          scorched: Boolean(occ?.scorched),
          infraDamage: Math.round((occ?.infraDamage ?? 0) * 100),
          garrisonCount: countGarrison(z.id),
        });
        added++;
      }
    }

    return list;
  }, [playerCountry, zoneControl, zoneOccupation, playerDetail, playerAtWar]);

  if (relevantZones.length === 0) return null;

  return (
    <div className="space-y-2 border-t border-slate-800 pt-2.5">
      <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200">
        <span className="flex items-center gap-1.5">
          <ShieldAlert size={13} className="text-amber-400" />
          <span>مناطق الحرب</span>
        </span>
        <span className="text-[11px] font-normal text-slate-400">{countAr(relevantZones.length, 'منطقة واحدة', 'منطقتان', 'مناطق', 'منطقة', 'منطقة')}</span>
      </div>

      <div className="space-y-2">
        {relevantZones.map((z) => (
          <div key={z.zoneId} className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-slate-100">{z.nameAr}</div>
                <div className="text-slate-400">
                  {z.isForeignOccupied ? `محتلة من ${countryNameAr(z.originCountry)}` : 'من مناطق بلدك'} ·{' '}
                  <strong className={z.garrisonCount > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                    {z.garrisonCount > 0 ? divisionsAr(z.garrisonCount) : 'بلا حامية'}
                  </strong>
                </div>
              </div>
              {z.infraDamage > 0 && (
                <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-bold text-rose-300"><Bidi>
                  ضرر {z.infraDamage}%
                </Bidi></span>
              )}
            </div>

            {z.isForeignOccupied && (
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-rose-300">المقاومة</span>
                    <strong><Bidi>{z.resistance}%</Bidi></strong>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full ${z.resistance >= 50 ? 'bg-rose-500' : 'bg-amber-400'}`}
                      style={{ width: `${z.resistance}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-emerald-300">تعاون السكان</span>
                    <strong><Bidi>{z.compliance}%</Bidi></strong>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-emerald-400" style={{ width: `${z.compliance}%` }} />
                  </div>
                </div>
              </div>
            )}

            {z.isForeignOccupied && (
              <div className={`mt-1.5 text-[11px] ${z.output > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                <Bidi>{OCCUPATION_OUTPUT_AR.line(z.output)}</Bidi>
              </div>
            )}

            {z.isForeignOccupied && (
              <OccupiedIndustry
                view={playerDetail?.occupiedIndustry?.find((o) => o.zoneId === z.zoneId)}
                treasury={fields.treasury[playerCountry] ?? 0}
                onRepair={() =>
                  sendCommand({ type: 'repairOccupied', country: playerCountry, zoneId: z.zoneId }, PANELS_AR.war.repairStarted)
                }
              />
            )}

            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {z.isForeignOccupied && (
                <button
                  type="button"
                  disabled={z.looted}
                  onMouseEnter={() =>
                    setHoverInfo({
                      title: `نهب ${z.nameAr}`,
                      subtitle: 'مصادرة فورية للموارد والعتاد',
                      costLabel: z.looted ? 'تم النهب مسبقاً' : 'بلا كلفة سياسية، مع عقوبات دبلوماسية',
                      pros: [
                        'مكسب نقدي فوري للخزينة (1.5–22 مليار $)',
                        'الاستيلاء على عتاد عسكري ومخزون نفط/صلب/ألمنيوم',
                      ],
                      cons: [
                        `رفع المقاومة المحلية +${LOOT_RESISTANCE_SPIKE}% وخفض تعاون السكان -15%`,
                        `قفزة التوتر العالمي +${LOOT_WORLD_TENSION_SPIKE}% وتدهور العلاقات`,
                        'إلحاق ضرر مؤقت بالبنية التحتية',
                      ],
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  onClick={() => setPending(lootAction(playerCountry, z.zoneId, z.nameAr))}
                  className="flex items-center justify-center gap-1 rounded-md border border-amber-500/45 bg-amber-500/12 px-2 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Skull size={11} />
                  <span>{z.looted ? 'تم النهب' : 'نهب المنطقة'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={z.scorched || !playerAtWar || playerPp < SCORCHED_EARTH_PP_COST}
                onMouseEnter={() =>
                  setHoverInfo({
                    title: `الأرض المحروقة — ${z.nameAr}`,
                    subtitle: 'تدمير السكك والإمداد لتعطيل العدو',
                    ppCost: SCORCHED_EARTH_PP_COST,
                    costLabel: `${ppAr(SCORCHED_EARTH_PP_COST)} + أضرار اقتصادية`,
                    pros: [
                      'تدمير السكك ومحطات الإمداد لتجويع القوات المعادية المتقدمة',
                      'رفع ضرر اللوجستيات في القطاع بمقدار +55%',
                    ],
                    cons: [
                      'تدمير منشآت وبنية تحتية مكلفة إعادة البناء بعد الحرب',
                      `رفع التوتر العالمي +${SCORCHED_WORLD_TENSION_SPIKE}% وخفض الناتج -1.5%`,
                    ],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
                onClick={() => setPending(scorchedEarthAction(playerCountry, z.zoneId, z.nameAr))}
                className={`flex items-center justify-center gap-1 rounded-md border border-rose-500/50 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40 ${
                  !z.isForeignOccupied ? 'col-span-2' : ''
                }`}
              >
                <Flame size={11} />
                <span>{z.scorched ? 'أرض محروقة' : 'الأرض المحروقة'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {pending && (
        <ConfirmDialog
          title={pending.title}
          body={pending.body}
          confirmLabel={pending.confirmLabel}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            sendCommand(pending.command, pending.successToast);
            setPending(null);
          }}
        />
      )}

      <InstantTooltip info={hoverInfo} />
    </div>
  );
}
