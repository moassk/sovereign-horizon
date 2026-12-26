import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Coins, Crown, MapPin, ShieldOff, Scale, Minimize2, Maximize2 } from 'lucide-react';
import { countryNameAr, formatSimDateAr, PEACE_AR, U6_AR } from '../i18n/ar';
import {
  ALLY_CONTEST_SURCHARGE,
  PEACE_DEMAND_BASE_COSTS,
  computeZoneAnnexBaseCost,
  getStrategicZoneById,
  type PeaceConference,
} from '../sim-core';

/**
 * The zones on the table, the most important first: those the player holds (nobody can outbid them),
 * then those nobody holds, then an ally's; within each group by worth.
 */
export function spoilsInOrder(conf: Pick<PeaceConference, 'zoneOccupiers' | 'loserIndex'>, player: number): string[] {
  const group = (id: string) => (conf.zoneOccupiers[id] === player ? 0 : conf.zoneOccupiers[id] === conf.loserIndex ? 1 : 2);
  const worth = (id: string) => computeZoneAnnexBaseCost(id, conf.loserIndex);
  return Object.keys(conf.zoneOccupiers).sort((a, b) => group(a) - group(b) || worth(b) - worth(a) || (a < b ? -1 : 1));
}

/** Computes ceasefire-aware header labels and flags for a PeaceConference. */
export function peaceConferenceHeader(
  conf: Pick<PeaceConference, 'ceasefire' | 'loserIndex'>,
  playerCountry: number,
) {
  const isCeasefire = Boolean(conf.ceasefire);
  const isPlayerLoser = !isCeasefire && conf.loserIndex === playerCountry;
  const title = isCeasefire ? 'وقف إطلاق نار' : PEACE_AR.title(countryNameAr(conf.loserIndex));
  const intro = isCeasefire
    ? 'تسوية لوقف إطلاق النار على خطوط التماس الحالية دون طرف مهزوم.'
    : isPlayerLoser
      ? PEACE_AR.introLoser
      : PEACE_AR.intro;
  return { isCeasefire, isPlayerLoser, allowPuppet: !isCeasefire, title, intro };
}
import { PANELS_AR } from '../i18n/panelsAr';
import { InstantTooltip, type InstantTooltipInfo } from './components/InstantTooltip';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

/**
 * Occupant-Priority Peace Conference Modal (Phase 4-B).
 * Automatically opens when an active PeaceConference involves the player,
 * with a prominent minimizable banner if collapsed.
 */
export function PeaceConferenceModal() {
  const [minimized, setMinimized] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<InstantTooltipInfo | null>(null);

  const playerCountry = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  const peaceConferences = useSimStore((s) => s.peaceConferences);
  const sendCommand = useSimStore((s) => s.sendCommand);

  const activeConf = useMemo(
    () =>
      peaceConferences.find(
        (pc) =>
          pc.status === 'open' &&
          (pc.loserIndex === playerCountry || pc.victors.some((v) => v.countryIndex === playerCountry)),
      ) ?? null,
    [peaceConferences, playerCountry],
  );

  if (!activeConf) return null;

  const playerVictor = activeConf.victors.find((v) => v.countryIndex === playerCountry) ?? null;
  const { isCeasefire, isPlayerLoser, title: confTitle, intro: confIntro } = peaceConferenceHeader(
    activeConf,
    playerCountry,
  );
  const zoneIds = spoilsInOrder(activeConf, playerCountry);
  const daysLeft = Math.max(0, activeConf.deadlineDay - day);

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed top-[104px] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/70 bg-[#0b1120]/95 px-4 py-2 text-xs font-extrabold text-amber-200 shadow-2xl backdrop-blur-md transition hover:bg-amber-950/80"
      >
        <Scale size={14} className="text-amber-300" />
        <span>
          {isCeasefire ? 'مؤتمر وقف إطلاق النار' : `مؤتمر سلام نشط ضد ${countryNameAr(activeConf.loserIndex)}`}
        </span>
        {playerVictor && (
          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px]">
            {playerVictor.remainingWarScore} نقطة
          </span>
        )}
        <Maximize2 size={12} />
      </button>
    );
  }

  const hasClaimType = (type: 'puppetNation' | 'warReparations' | 'demilitarize') =>
    activeConf.demands.some(
      (d) =>
        d.type === type &&
        (type === 'puppetNation' || type === 'demilitarize' || d.claimantIndex === playerCountry),
    );

  /** Under each demand: what it gives, or why it cannot be asked for. */
  const demandNote = (type: 'puppetNation' | 'warReparations' | 'demilitarize') =>
    hasClaimType(type)
      ? PEACE_AR.asked
      : (playerVictor?.remainingWarScore ?? 0) < PEACE_DEMAND_BASE_COSTS[type]
        ? PEACE_AR.notEnough(PEACE_DEMAND_BASE_COSTS[type])
        : PEACE_AR.gives[type];

  const submit = (
    demand:
      | { type: 'annexZone'; zoneId: string }
      | { type: 'puppetNation' }
      | { type: 'warReparations' }
      | { type: 'demilitarize' },
    labelAr: string,
  ) => {
    sendCommand(
      {
        type: 'submitPeaceDemand',
        country: playerCountry,
        conferenceId: activeConf.id,
        demand,
      },
      `تم تقديم مطلب: ${labelAr}`,
    );
  };

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed top-[104px] right-3 bottom-4 z-40 flex w-[min(640px,calc(100vw-24px))] flex-col"
    >
      <div role="dialog" aria-modal="false" aria-label={confTitle} className="pointer-events-auto flex max-h-full w-full flex-col overflow-hidden rounded-2xl border border-gold/55 bg-surface/96 shadow-2xl backdrop-blur-md">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-panel/85 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/50 bg-gold/15 text-gold">
              <Scale size={18} />
            </div>
            <div>
              <h2 className="font-editorial text-base font-bold text-slate-50">
                {confTitle}
              </h2>
              <div className="text-[11px] text-amber-200/85">
                {confIntro} {PEACE_AR.deadline(daysLeft)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-bold text-slate-300 transition duration-150 hover:border-gold/55 hover:text-amber-200"
          >
            <Minimize2 size={13} />
            <span>تصغير</span>
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-3">
          {/* Victors & WarScore */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-200">
              <Award size={14} className="text-amber-300" />
              <span>الأطراف المنتصرة ونقاط الحرب</span>
            </div>
            <div className="space-y-2">
              {activeConf.victors.map((v) => {
                const isMe = v.countryIndex === playerCountry;
                const pct = v.totalWarScore > 0 ? Math.min(100, (v.remainingWarScore / v.totalWarScore) * 100) : 0;
                return (
                  <div
                    key={v.countryIndex}
                    className={`rounded-xl border p-2.5 text-xs ${
                      isMe
                        ? 'border-amber-400/60 bg-amber-500/12'
                        : 'border-slate-800 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className={isMe ? 'text-amber-200' : 'text-slate-100'}>
                        {countryNameAr(v.countryIndex)} {isMe && '(دولتك)'}
                      </span>
                      <span className="text-emerald-300">
                        {v.remainingWarScore} من {v.totalWarScore}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>مناطق يحتلها: {v.zonesOccupied}</span>
                      <span>معارك كسبها: {v.battlesWon}</span>
                      <span>{v.passed ? 'أنهى دوره' : 'لم ينهِ دوره'}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Nation-wide Peace Demands */}
            {!isPlayerLoser && playerVictor && (
              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <div className="text-xs font-extrabold text-slate-200">مطالب على الدولة كلها</div>

                {!isCeasefire && (
                  <>
                <button
                  type="button"
                  disabled={hasClaimType('puppetNation') || playerVictor.remainingWarScore < PEACE_DEMAND_BASE_COSTS.puppetNation}
                  onMouseEnter={() =>
                    setHoverInfo({
                      title: 'فرض دولة تابعة',
                      subtitle: `مطلب سيادي على ${countryNameAr(activeConf.loserIndex)}`,
                      costLabel: `${PEACE_DEMAND_BASE_COSTS.puppetNation} نقطة حرب`,
                      pros: ['تحويل الدولة المستسلمة إلى حليف تابع لك', 'رفع العلاقات +85 وتوحيد السياسة الأمنية'],
                      cons: ['كلفة عالية من نقاط الحرب', 'يرفع التوتر العالمي +7%'],
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  onClick={() => submit({ type: 'puppetNation' }, 'فرض دولة تابعة')}
                  className="flex w-full items-center justify-between rounded-lg border border-violet-500/45 bg-violet-500/12 px-3 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="flex items-center gap-1.5">
                    <Crown size={13} />
                    دولة تابعة
                  </span>
                  <span className="text-[11px]">{PEACE_DEMAND_BASE_COSTS.puppetNation} نقطة</span>
                </button>
                <p className="text-[11px] leading-snug text-slate-400"><Bidi>{demandNote('puppetNation')}</Bidi></p>
                  </>
                )}

                <button
                  type="button"
                  disabled={hasClaimType('warReparations') || playerVictor.remainingWarScore < PEACE_DEMAND_BASE_COSTS.warReparations}
                  onMouseEnter={() =>
                    setHoverInfo({
                      title: 'تعويضات حرب (3 سنوات)',
                      subtitle: `تحصيل شهري من ${countryNameAr(activeConf.loserIndex)}`,
                      costLabel: `${PEACE_DEMAND_BASE_COSTS.warReparations} نقطة حرب`,
                      pros: ['12% من الدخل الشهري للدولة المهزومة لمدة 3 سنوات', '15% من حصة الموارد الاستراتيجية'],
                      cons: ['يستهلك نقاط حرب متاحة لضم المناطق', 'يرفع التوتر العالمي +2%'],
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  onClick={() => submit({ type: 'warReparations' }, 'تعويضات حرب')}
                  className="flex w-full items-center justify-between rounded-lg border border-emerald-500/45 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="flex items-center gap-1.5">
                    <Coins size={13} />
                    تعويضات حرب
                  </span>
                  <span className="text-[11px]">{PEACE_DEMAND_BASE_COSTS.warReparations} نقطة</span>
                </button>
                <p className="text-[11px] leading-snug text-slate-400"><Bidi>{demandNote('warReparations')}</Bidi></p>

                <button
                  type="button"
                  disabled={hasClaimType('demilitarize') || playerVictor.remainingWarScore < PEACE_DEMAND_BASE_COSTS.demilitarize}
                  onMouseEnter={() =>
                    setHoverInfo({
                      title: 'نزع السلاح (3 سنوات)',
                      subtitle: `تقييد عسكري على ${countryNameAr(activeConf.loserIndex)}`,
                      costLabel: `${PEACE_DEMAND_BASE_COSTS.demilitarize} نقطة حرب`,
                      pros: ['خفض القوات القائمة بنسبة 40% فوراً', 'تحديد سقف الإنفاق العسكري 1.5% ومنع إعلان الحرب'],
                      cons: ['لا يمنح مكاسب مالية مباشرة', 'يرفع التوتر العالمي +1.5%'],
                    })
                  }
                  onMouseLeave={() => setHoverInfo(null)}
                  onClick={() => submit({ type: 'demilitarize' }, 'نزع السلاح')}
                  className="flex w-full items-center justify-between rounded-lg border border-sky-500/45 bg-sky-500/12 px-3 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldOff size={13} />
                    نزع السلاح
                  </span>
                  <span className="text-[11px]">{PEACE_DEMAND_BASE_COSTS.demilitarize} نقطة</span>
                </button>
                <p className="text-[11px] leading-snug text-slate-400"><Bidi>{demandNote('demilitarize')}</Bidi></p>
              </div>
            )}
          </div>

          {/* Defeated Strategic Zones with Occupant-Priority Badges */}
          <div className="space-y-2.5 md:col-span-2">
            {isPlayerLoser && (
              <div className="rounded-xl border border-rose-500/50 bg-rose-950/30 p-3 text-xs">
                <div className="font-extrabold text-rose-200">{U6_AR.peace.loserHeading}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-rose-100/90">{U6_AR.peace.loserSub}</p>
                {activeConf.victors[0] && (
                  <p className="mt-1.5 rounded-lg border border-amber-500/35 bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-bold text-amber-200">
                    {U6_AR.peace.loserSubjectNotice(countryNameAr(activeConf.victors[0].countryIndex))}
                  </p>
                )}
              </div>
            )}
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-200">
              <span className="flex items-center gap-1.5">
                <MapPin size={14} className="text-sky-300" />
                <span>
                  {isPlayerLoser
                    ? `${U6_AR.peace.demandsList} (${zoneIds.length})`
                    : PANELS_AR.war.spoils(zoneIds.length)}
                </span>
              </span>
              <span className="text-[11px] font-normal text-slate-400">
                افتُتح: {formatSimDateAr(activeConf.openedDay)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {zoneIds.map((zoneId, rank) => {
                const zone = getStrategicZoneById(zoneId);
                const occupier = activeConf.zoneOccupiers[zoneId];
                const isPlayerOccupier = occupier === playerCountry;
                const isAllyOccupied = occupier !== activeConf.loserIndex && !isPlayerOccupier;
                const baseCost = computeZoneAnnexBaseCost(zoneId, activeConf.loserIndex);
                const multiplier = isAllyOccupied ? ALLY_CONTEST_SURCHARGE : 1.0;
                const effectiveCost = Math.round(baseCost * multiplier);
                const existingClaim = activeConf.demands.find((d) => d.type === 'annexZone' && d.zoneId === zoneId);
                const lockedByOccupant = Boolean(existingClaim && existingClaim.isOccupantClaim);
                const claimedByPlayer = existingClaim?.claimantIndex === playerCountry;
                const canAnnex =
                  !isPlayerLoser &&
                  Boolean(playerVictor) &&
                  !claimedByPlayer &&
                  !lockedByOccupant &&
                  (!existingClaim || isPlayerOccupier) &&
                  (playerVictor?.remainingWarScore ?? 0) >= effectiveCost;

                return (
                  <div
                    key={zoneId}
                    className={`rounded-xl border p-2.5 text-xs ${
                      isPlayerOccupier
                        ? 'border-emerald-500/45 bg-emerald-950/20'
                        : isAllyOccupied
                          ? 'border-amber-500/40 bg-amber-950/15'
                          : 'border-slate-800 bg-slate-900/75'
                    }`}
                  >
                    <div className="flex flex-col items-start gap-1.5">
                      <div>
                        <div className="font-bold text-slate-100">
                          {zone?.nameAr ?? zoneId}
                          {rank === 0 && zoneIds.length > 1 && (
                            <span className="mr-1.5 rounded bg-gold/25 px-1.5 text-[11px] text-amber-100">{PANELS_AR.war.best}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {PEACE_AR.heldBy(countryNameAr(occupier))}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-extrabold ${
                          isPlayerOccupier
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                            : isAllyOccupied
                              ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {isPlayerOccupier
                          ? PEACE_AR.tagOurs
                          : isAllyOccupied
                            ? PEACE_AR.tagAlly
                            : PEACE_AR.tagFree}
                      </span>
                    </div>

                    {existingClaim && (
                      <div className="mt-1.5 flex items-center gap-1 text-[11px] text-sky-300">
                        <CheckCircle2 size={11} />
                        <span>مطالبة مسجلة من {countryNameAr(existingClaim.claimantIndex)}</span>
                      </div>
                    )}

                    {!isPlayerLoser && (
                      <button
                        type="button"
                        disabled={!canAnnex}
                        title={!canAnnex && !claimedByPlayer && !lockedByOccupant ? PEACE_AR.notEnough(effectiveCost) : undefined}
                        onMouseEnter={() =>
                          setHoverInfo({
                            title: `ضم ${zone?.nameAr ?? zoneId}`,
                            subtitle: isPlayerOccupier
                              ? PEACE_AR.tagOurs
                              : isAllyOccupied
                                ? PEACE_AR.tagAlly
                                : PEACE_AR.tagFree,
                            costLabel: `${effectiveCost} نقطة حرب`,
                            pros: [
                              'تصبح المنطقة جزءًا من بلدك',
                              isPlayerOccupier ? 'أولوية محمية لا يمكن للحلفاء انتزاعها' : 'نقل حصة من الناتج المحلي للمهزوم',
                            ],
                            cons: [
                              ...(isAllyOccupied
                                ? [`الحليف يحتل المنطقة، فتدفع ${ALLY_CONTEST_SURCHARGE} ضعف الكلفة`]
                                : []),
                              'يرفع التوتر العالمي +4% ويولّد مقاومة احتلال أولية',
                            ],
                          })
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                        onClick={() => submit({ type: 'annexZone', zoneId }, `ضم ${zone?.nameAr ?? zoneId}`)}
                        className="mt-2 flex w-full items-center justify-between rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-100 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <span>{claimedByPlayer ? 'تم الضم في المسودة' : lockedByOccupant ? 'محجوزة للمحتل' : 'ضم المنطقة'}</span>
                        <span>{effectiveCost} نقطة</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Draft Demands */}
            {activeConf.demands.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-[11px]">
                <div className="mb-1.5 font-bold text-slate-300">مسودة البنود المسجّلة ({activeConf.demands.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {activeConf.demands.map((d) => {
                    const label =
                      d.type === 'annexZone'
                        ? `ضم ${getStrategicZoneById(d.zoneId ?? '')?.nameAr ?? d.zoneId}`
                        : d.type === 'puppetNation'
                          ? 'دولة تابعة'
                          : d.type === 'warReparations'
                            ? 'تعويضات حرب'
                            : 'نزع السلاح';
                    return (
                      <span
                        key={d.id}
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                      ><Bidi>
                        {countryNameAr(d.claimantIndex)}: {label} ({d.effectiveCost})
                      </Bidi></span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/80 px-5 py-3">
          <div className="text-[11px] text-slate-400">
            {isPlayerLoser
              ? 'دولتك هي الطرف المهزوم — يمكنك تصغير النافذة أو إنهاء المؤتمر.'
              : activeConf.demands.length === 0
                ? PEACE_AR.noDemands
                : PEACE_AR.footer}
          </div>
          <div className="flex items-center gap-2">
            {!isPlayerLoser && (
              <button
                type="button"
                onClick={() => {
                  sendCommand(
                    {
                      type: 'passPeaceConference',
                      country: playerCountry,
                      conferenceId: activeConf.id,
                    },
                    'تم تمرير دورك في مؤتمر السلام',
                  );
                }}
                className="rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
              >
                تمرير الدور
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sendCommand(
                  {
                    type: 'finalizePeaceConference',
                    country: playerCountry,
                    conferenceId: activeConf.id,
                  },
                  'تم توقيع معاهدة السلام النهائية',
                );
              }}
              className="rounded-lg border border-amber-400/60 bg-amber-500/20 px-4 py-2 text-xs font-extrabold text-amber-100 transition hover:bg-amber-500/30"
            >
              توقيع المعاهدة النهائية
            </button>
          </div>
        </div>
      </div>

      <InstantTooltip info={hoverInfo} />
    </div>
  );
}
