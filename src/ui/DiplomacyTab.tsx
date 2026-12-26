import { useState } from 'react';
import { Ban, Crosshair, EyeOff, FileWarning, Handshake, HeartHandshake, Scale, ShieldCheck, Swords, X } from 'lucide-react';
import { ADJACENCY, COUNTRIES } from '../data';
import { countryNameAr, DIPLOMACY_DISABLED_AR, ppAr, daysAr } from '../i18n/ar';
import {
  BREACHED_INVESTMENT_REL_THRESHOLD,
  CASUS_BELLI_DEFS,
  GUARANTEE_PP_COST,
  PP_COSTS,
  UNPAID_LOANS_DEBT_THRESHOLD,
  WORLD_TENSION_THRESHOLDS,
  type CasusBelliType,
} from '../sim-core';
import { InstantTooltip, type InstantTooltipInfo } from './components/InstantTooltip';
import { ConfirmDialog } from './components/ConfirmDialog';
import { surpriseWarAction, type PendingAction } from './confirmActions';
import { DiplomacyRequests } from './DiplomacyRequests';
import { ShadowWarPanel } from './ShadowWarPanel';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

const CB_ORDER: CasusBelliType[] = [
  'borderDispute',
  'resourceClaim',
  'regimeChange',
  'defensiveCoalition',
  'unPariah',
  'unpaidLoans',
  'breachedInvestments',
];

interface DiplomacyTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

export function DiplomacyTab({ countryIndex, isPlayer }: DiplomacyTabProps) {
  const [subMode, setSubMode] = useState<'diplomacy' | 'shadow'>('diplomacy');
  const [selectedCbType, setSelectedCbType] = useState<CasusBelliType>('borderDispute');
  const [hoverInfo, setHoverInfo] = useState<InstantTooltipInfo | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  const worldTension = useSimStore((s) => s.worldTension);
  const casusBellis = useSimStore((s) => s.casusBellis);
  const defensiveGuarantees = useSimStore((s) => s.defensiveGuarantees);
  const unscActiveMeasures = useSimStore((s) => s.unscActiveMeasures);
  const warReparations = useSimStore((s) => s.warReparations);
  const foreignInvestments = useSimStore((s) => s.foreignInvestments);
  const fields = useSimStore((s) => s.fields);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const nemesis = useSimStore((s) => s.nemesis);
  const wars = useSimStore((s) => s.wars);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const selectCountry = useSimStore((s) => s.selectCountry);

  const detail = isPlayer ? playerDetail : selectedDetail;
  void dataVersion;
  const playerPp = fields.politicalPower[playerCountry] ?? 0;
  const isNemesisCountry = nemesis.rivalIndex >= 0 && nemesis.rivalIndex === countryIndex;
  const rel = playerRelations[countryIndex] ?? 0;
  const isAlliedWithPlayer = Boolean(playerDetail?.allies.includes(countryIndex));
  const playerSanctionsTarget = Boolean(playerDetail?.sanctionsImposedOn.includes(countryIndex));
  const activeWarWithPlayer = wars.find(
    (w) =>
      (w.attacker === playerCountry && w.defender === countryIndex) ||
      (w.defender === playerCountry && w.attacker === countryIndex),
  );

  const playerCid = COUNTRIES[playerCountry]?.countryId;
  const targetCid = COUNTRIES[countryIndex]?.countryId;
  const adjacent = Boolean(playerCid && targetCid && (ADJACENCY[playerCid]?.includes(targetCid) ?? false));

  const activeCb = casusBellis.find(
    (cb) =>
      cb.attackerIndex === playerCountry &&
      cb.targetIndex === countryIndex &&
      (cb.status === 'justifying' || (cb.status === 'ready' && (cb.expiresDay === null || cb.expiresDay >= day))),
  );
  const readyCb = activeCb?.status === 'ready' ? activeCb : null;
  const justifyingCb = activeCb?.status === 'justifying' ? activeCb : null;
  const activeGuarantee = defensiveGuarantees.find(
    (g) => g.active && g.guarantorIndex === playerCountry && g.targetIndex === countryIndex && g.expiresDay > day,
  );
  const targetIsAggressor = wars.some((w) => w.attacker === countryIndex);
  const targetIsUnPariah = unscActiveMeasures.some(
    (m) =>
      m.targetIndex === countryIndex &&
      m.expiresDay > day &&
      (m.type === 'ARMS_EMBARGO_SANCTIONS' || m.type === 'NO_FLY_ZONE' || m.type === 'INTERVENTION_MANDATE'),
  );
  const hasReparationClaim = warReparations.some(
    (r) => r.active && r.payerIndex === countryIndex && r.receiverIndex === playerCountry && r.expiresDay > day,
  );
  const hasInvestmentInTarget = foreignInvestments.some(
    (inv) => inv.investorIndex === playerCountry && inv.targetIndex === countryIndex,
  );
  const targetDefaulting =
    (fields.debtToGdp[countryIndex] ?? 0) >= UNPAID_LOANS_DEBT_THRESHOLD ||
    (fields.treasury?.[countryIndex] ?? 0) < 0;
  const targetSanctionsPlayer = Boolean(selectedDetail?.sanctionsImposedOn.includes(playerCountry));
  const hasUnpaidLoansOk = (hasReparationClaim || hasInvestmentInTarget) && targetDefaulting;
  const hasBreachedInvestmentsOk =
    hasInvestmentInTarget && (targetSanctionsPlayer || rel <= BREACHED_INVESTMENT_REL_THRESHOLD);

  const selectedCbDef = CASUS_BELLI_DEFS[selectedCbType];
  const cbTensionOk = selectedCbDef.minWorldTension === 0 || worldTension >= selectedCbDef.minWorldTension || targetIsAggressor;
  const cbAdjOk = !selectedCbDef.requiresAdjacency || adjacent;
  const cbSpecialOk =
    selectedCbType === 'unPariah'
      ? targetIsUnPariah
      : selectedCbType === 'unpaidLoans'
        ? hasUnpaidLoansOk
        : selectedCbType === 'breachedInvestments'
          ? hasBreachedInvestmentsOk
          : true;
  const canStartCb =
    !activeWarWithPlayer &&
    !isAlliedWithPlayer &&
    !activeCb &&
    cbTensionOk &&
    cbAdjOk &&
    cbSpecialOk &&
    playerPp >= selectedCbDef.ppCost;

  const waitDays = (kind: 'peace' | 'relations') =>
    playerDetail?.cooldowns?.find((k) => k.kind === kind && k.target === countryIndex)?.daysLeft ?? 0;
  const improveRelationsDisabledReason = waitDays('relations') > 0
    ? DIPLOMACY_DISABLED_AR.wait(waitDays('relations'))
    : rel >= 100 ? DIPLOMACY_DISABLED_AR.relationsFull : playerPp < PP_COSTS.improveRelations
      ? DIPLOMACY_DISABLED_AR.needPp(PP_COSTS.improveRelations, playerPp)
      : null;

  const breakAllianceDisabledReason =
    playerPp < PP_COSTS.breakAlliance
      ? DIPLOMACY_DISABLED_AR.needPp(PP_COSTS.breakAlliance, playerPp)
      : null;

  const formAllianceDisabledReason = playerSanctionsTarget
    ? DIPLOMACY_DISABLED_AR.sanctionsActive
    : rel < 35
      ? DIPLOMACY_DISABLED_AR.needRelations(35, rel)
      : playerPp < PP_COSTS.formAlliance
        ? DIPLOMACY_DISABLED_AR.needPp(PP_COSTS.formAlliance, playerPp)
        : (selectedDetail?.dealings?.allianceProblem ?? null);

  const liftSanctionsDisabledReason =
    playerPp < PP_COSTS.liftSanctions
      ? DIPLOMACY_DISABLED_AR.needPp(PP_COSTS.liftSanctions, playerPp)
      : null;

  const imposeSanctionsDisabledReason =
    playerPp < PP_COSTS.imposeSanctions
      ? DIPLOMACY_DISABLED_AR.needPp(PP_COSTS.imposeSanctions, playerPp)
      : null;

  const guaranteeDisabledReason =
    worldTension < WORLD_TENSION_THRESHOLDS.guaranteeUnlock
      ? DIPLOMACY_DISABLED_AR.needWorldTension(WORLD_TENSION_THRESHOLDS.guaranteeUnlock, worldTension)
      : rel < -15
        ? DIPLOMACY_DISABLED_AR.needRelations(-15, rel)
        : playerPp < GUARANTEE_PP_COST
          ? DIPLOMACY_DISABLED_AR.needPp(GUARANTEE_PP_COST, playerPp)
          : null;

  const startCbDisabledReason = activeWarWithPlayer
    ? DIPLOMACY_DISABLED_AR.alreadyAtWar
    : activeCb
        ? DIPLOMACY_DISABLED_AR.activeCbExists
        : !cbAdjOk
          ? DIPLOMACY_DISABLED_AR.needAdjacency
          : !cbTensionOk
            ? DIPLOMACY_DISABLED_AR.needWorldTensionOrAggressor(selectedCbDef.minWorldTension, worldTension)
            : selectedCbType === 'unPariah' && !targetIsUnPariah
              ? DIPLOMACY_DISABLED_AR.needUnPariah
              : selectedCbType === 'unpaidLoans' && !hasUnpaidLoansOk
                ? DIPLOMACY_DISABLED_AR.needUnpaidLoans
                : selectedCbType === 'breachedInvestments' && !hasBreachedInvestmentsOk
                  ? DIPLOMACY_DISABLED_AR.needBreachedInvestments
                  : playerPp < selectedCbDef.ppCost
                    ? DIPLOMACY_DISABLED_AR.needPp(selectedCbDef.ppCost, playerPp)
                    : null;

  return (
    <div className="space-y-3">
      {/* Sub-mode Toggle: Diplomacy vs Shadow War (keeps TopBar single-row & uncluttered) */}
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-1 text-[11px] font-bold">
        <button
          type="button"
          onClick={() => setSubMode('diplomacy')}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 transition ${
            subMode === 'diplomacy'
              ? 'bg-sky-500/20 text-sky-200'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Handshake size={12} />
          <span>الدبلوماسية</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('shadow')}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 transition ${
            subMode === 'shadow'
              ? 'bg-rose-500/20 text-rose-200'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <EyeOff size={12} />
          <span>حرب الظل</span>
        </button>
      </div>

      {subMode === 'shadow' ? (
        <ShadowWarPanel countryIndex={countryIndex} isPlayer={isPlayer} />
      ) : (
        <>
          {/* Nemesis AI Rival Tracker (Compact Card inside DiplomacyTab) */}
          {nemesis.rivalIndex >= 0 && (isPlayer || isNemesisCountry) && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                  <Crosshair size={13} className="text-rose-400" />
                  <span>أخطر خصم علينا</span>
                </div>
                <span className="rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-200"><Bidi>
                  تهديد {nemesis.threatScore}%
                </Bidi></span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => selectCountry(nemesis.rivalIndex)}
                  className="font-extrabold text-slate-100 underline decoration-rose-400/60 underline-offset-2 hover:text-rose-200"
                >
                  {countryNameAr(nemesis.rivalIndex)}
                </button>
                <span className="text-[11px] text-rose-300">
                  شدة رده علينا {nemesis.retaliationLevel} من 3 · تحركاته ضدنا: {nemesis.counterMovesCount}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-300"><Bidi>{nemesis.reasonAr}</Bidi></div>
              {nemesis.lastActionAr && (
                <div className="mt-1 rounded border border-rose-500/25 bg-slate-950/60 px-2 py-1 text-[11px] text-amber-200">
                  آخر تحرّك مضاد: {nemesis.lastActionAr}
                </div>
              )}
            </div>
          )}

          {!isPlayer && (
        <>
          {/* Relations Meter with Player */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">العلاقة مع {countryNameAr(playerCountry)}</span>
              <strong
                className={
                  rel >= 35 ? 'text-emerald-400' : rel <= -35 ? 'text-rose-400' : 'text-slate-100'
                }
              >
                <Bidi>{rel > 0 ? `+${rel}` : rel}</Bidi> من 100
              </strong>
            </div>
            <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-500" />
              {rel >= 0 ? (
                <div
                  className="absolute top-0 bottom-0 left-1/2 bg-emerald-400"
                  style={{ width: `${Math.min(50, rel / 2)}%` }}
                />
              ) : (
                <div
                  className="absolute top-0 bottom-0 right-1/2 bg-rose-400"
                  style={{ width: `${Math.min(50, Math.abs(rel) / 2)}%` }}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              {isAlliedWithPlayer && (
                <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-300">
                  حليف عسكري
                </span>
              )}
              {playerSanctionsTarget && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                  عقوبات مفروضة
                </span>
              )}
              {activeWarWithPlayer && (
                <span className="rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 font-bold text-rose-300">
                  في حالة حرب نشطة
                </span>
              )}
              {isNemesisCountry && (
                <span className="rounded-full border border-rose-400/60 bg-rose-500/25 px-2 py-0.5 font-bold text-rose-200">
                  الخصم الرئيسي
                </span>
              )}
              {adjacent && (
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-300">
                  حدود / ممر مباشر
                </span>
              )}
            </div>
          </div>

          {/* 5 Core Diplomatic Actions */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-200">الإجراءات الدبلوماسية والعسكرية</div>

            {!activeWarWithPlayer ? (
              <>
                <div title={improveRelationsDisabledReason ?? undefined}>
                  <button
                    type="button"
                    disabled={Boolean(improveRelationsDisabledReason)}
                    title={improveRelationsDisabledReason ?? undefined}
                    onClick={() => {
                      sendCommand(
                        { type: 'improveRelations', country: playerCountry, target: countryIndex },
                        `تم إرسال بعثة لتحسين العلاقات مع ${countryNameAr(countryIndex)} (الكلفة ${ppAr(PP_COSTS.improveRelations)})`,
                      );
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="flex items-center gap-2">
                      <HeartHandshake size={15} />
                      تحسين العلاقات
                    </span>
                    <span className="text-[11px] text-emerald-300"><Bidi>+10 علاقات · {ppAr(PP_COSTS.improveRelations)}</Bidi></span>
                  </button>
                  {improveRelationsDisabledReason && (
                    <div className="mt-0.5 px-1 text-[11px] text-amber-300/90" role="note">
                      {improveRelationsDisabledReason}
                    </div>
                  )}
                </div>

                {isAlliedWithPlayer ? (
                  <div title={breakAllianceDisabledReason ?? undefined}>
                    <button
                      type="button"
                      disabled={Boolean(breakAllianceDisabledReason)}
                      title={breakAllianceDisabledReason ?? undefined}
                      onClick={() => {
                        sendCommand(
                          { type: 'breakAlliance', country: playerCountry, target: countryIndex },
                          `تم إلغاء التحالف مع ${countryNameAr(countryIndex)} (الكلفة ${ppAr(PP_COSTS.breakAlliance)})`,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 transition hover:border-rose-400/50 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <Handshake size={15} />
                        إلغاء التحالف العسكري
                      </span>
                      <span className="text-[11px] text-rose-400">-22 علاقات · {ppAr(PP_COSTS.breakAlliance)}</span>
                    </button>
                    {breakAllianceDisabledReason && (
                      <div className="mt-0.5 px-1 text-[11px] text-amber-300/90" role="note">
                        {breakAllianceDisabledReason}
                      </div>
                    )}
                  </div>
                ) : (
                  <div title={formAllianceDisabledReason ?? undefined}>
                    <button
                      type="button"
                      disabled={Boolean(formAllianceDisabledReason)}
                      title={formAllianceDisabledReason ?? undefined}
                      onClick={() => {
                        sendCommand(
                          { type: 'formAlliance', country: playerCountry, target: countryIndex },
                          `تم توقيع تحالف عسكري مع ${countryNameAr(countryIndex)} (الكلفة ${ppAr(PP_COSTS.formAlliance)})`,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck size={15} />
                        تحالف عسكري
                      </span>
                      <span className="text-[11px] text-cyan-300">
                        {rel < 35 ? 'يتطلب +35' : `${ppAr(PP_COSTS.formAlliance)}`}
                      </span>
                    </button>
                    {formAllianceDisabledReason && (
                      <div className="mt-0.5 px-1 text-[11px] text-amber-300/90" role="note">
                        {formAllianceDisabledReason}
                      </div>
                    )}
                  </div>
                )}

                {playerSanctionsTarget ? (
                  <div title={liftSanctionsDisabledReason ?? undefined}>
                    <button
                      type="button"
                      disabled={Boolean(liftSanctionsDisabledReason)}
                      title={liftSanctionsDisabledReason ?? undefined}
                      onClick={() => {
                        sendCommand(
                          { type: 'liftSanctions', country: playerCountry, target: countryIndex },
                          `تم رفع العقوبات عن ${countryNameAr(countryIndex)} (الكلفة ${ppAr(PP_COSTS.liftSanctions)})`,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <Ban size={15} />
                        رفع العقوبات الاقتصادية
                      </span>
                      <span className="text-[11px]"><Bidi>+12 علاقات · {ppAr(PP_COSTS.liftSanctions)}</Bidi></span>
                    </button>
                    {liftSanctionsDisabledReason && (
                      <div className="mt-0.5 px-1 text-[11px] text-amber-300/90" role="note">
                        {liftSanctionsDisabledReason}
                      </div>
                    )}
                  </div>
                ) : (
                  <div title={imposeSanctionsDisabledReason ?? undefined}>
                    <button
                      type="button"
                      disabled={Boolean(imposeSanctionsDisabledReason)}
                      title={imposeSanctionsDisabledReason ?? undefined}
                      onClick={() => {
                        sendCommand(
                          { type: 'imposeSanctions', country: playerCountry, target: countryIndex },
                          `تم فرض عقوبات اقتصادية على ${countryNameAr(countryIndex)} (الكلفة ${ppAr(PP_COSTS.imposeSanctions)})`,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <Ban size={15} />
                        عقوبات اقتصادية
                      </span>
                      <span className="text-[11px] text-amber-300">{ppAr(PP_COSTS.imposeSanctions)}</span>
                    </button>
                    {imposeSanctionsDisabledReason && (
                      <div className="mt-0.5 px-1 text-[11px] text-amber-300/90" role="note">
                        {imposeSanctionsDisabledReason}
                      </div>
                    )}
                  </div>
                )}

                {/* Defensive Guarantee (unlocks at World Tension >= 35%) */}
                {activeGuarantee ? (
                  <button
                    type="button"
                    onClick={() => {
                      sendCommand(
                        { type: 'revokeGuarantee', country: playerCountry, target: countryIndex },
                        `تم إلغاء الضمان الدفاعي عن ${countryNameAr(countryIndex)}`,
                      );
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-sky-500/40 bg-sky-500/12 px-3 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck size={15} />
                      إلغاء الضمان الدفاعي
                    </span>
                    <span className="text-[11px] text-rose-300">-10 علاقات</span>
                  </button>
                ) : (
                  <div title={guaranteeDisabledReason ?? undefined}>
                    <button
                      type="button"
                      disabled={Boolean(guaranteeDisabledReason)}
                      title={guaranteeDisabledReason ?? undefined}
                      onMouseEnter={() =>
                        setHoverInfo({
                          title: 'منح ضمان دفاعي سيادي',
                          subtitle: `حماية ${countryNameAr(countryIndex)} لمدة 3 سنوات`,
                          ppCost: GUARANTEE_PP_COST,
                          pros: ['إذا هوجمت الدولة تُسأل: تدخل الحرب معها أم لا', '+12 علاقات دبلوماسية'],
                          cons: [`يتطلب توتراً عالمياً ≥ ${WORLD_TENSION_THRESHOLDS.guaranteeUnlock}%`, 'إذا رفضت وقتها ينتهي الضمان وتسوء العلاقة'],
                        })
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        sendCommand(
                          { type: 'issueGuarantee', country: playerCountry, target: countryIndex },
                          `تم منح ضمان دفاعي لـ ${countryNameAr(countryIndex)} (الكلفة ${ppAr(GUARANTEE_PP_COST)})`,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck size={15} />
                        ضمان دفاعي
                      </span>
                      <span className="text-[11px] text-sky-300"><Bidi>
                        {worldTension < WORLD_TENSION_THRESHOLDS.guaranteeUnlock
                          ? `توتر ≥ ${WORLD_TENSION_THRESHOLDS.guaranteeUnlock}%`
                          : `${ppAr(GUARANTEE_PP_COST)}`}
                      </Bidi></span>
                    </button>
                    {guaranteeDisabledReason && (
                      <div className="mt-0.5 px-1 text-[11px] text-amber-300/90" role="note">
                        {guaranteeDisabledReason}
                      </div>
                    )}
                  </div>
                )}

                {selectedDetail?.countryIndex === countryIndex && selectedDetail.dealings && (
                  <DiplomacyRequests countryIndex={countryIndex} dealings={selectedDetail.dealings} />
                )}

                {/* An ally cannot be attacked, so the war controls are not offered at all. */}
                {!isAlliedWithPlayer && (
                  <>
                {/* Casus Belli Justification Section */}
                <div className="space-y-2 rounded-lg border border-slate-700/80 bg-slate-950/70 p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200">
                    <span className="flex items-center gap-1.5">
                      <FileWarning size={13} className="text-amber-400" />
                      <span>تبرير ذريعة حرب</span>
                    </span>
                    {readyCb && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">
                        ذريعة جاهزة
                      </span>
                    )}
                  </div>

                  {justifyingCb ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-100">{CASUS_BELLI_DEFS[justifyingCb.type].nameAr}</span>
                        <span className="font-mono text-[11px] text-amber-300">
                          {Math.floor(justifyingCb.daysDone)}/{daysAr(justifyingCb.durationDays)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{ width: `${Math.min(100, (justifyingCb.daysDone / Math.max(1, justifyingCb.durationDays)) * 100)}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          sendCommand(
                            { type: 'cancelCasusBelli', country: playerCountry, cbId: justifyingCb.id },
                            'تم إلغاء تبرير ذريعة الحرب',
                          );
                        }}
                        className="flex w-full items-center justify-center gap-1 rounded border border-slate-700 bg-slate-900 py-1 text-[11px] text-slate-300 hover:border-rose-400/50 hover:text-rose-300"
                      >
                        <X size={11} />
                        إلغاء التبرير
                      </button>
                    </div>
                  ) : readyCb ? (
                    <div className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-1.5 text-[11px] text-emerald-200">
                      ذريعة <strong>{CASUS_BELLI_DEFS[readyCb.type].nameAr}</strong> مكتملة وجاهزة لإعلان حرب شرعية بدون عقوبات الحرب المفاجئة.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-1">
                        {CB_ORDER.map((type) => {
                          const def = CASUS_BELLI_DEFS[type];
                          const active = selectedCbType === type;
                          return (
                            <button
                              key={type}
                              type="button"
                              onMouseEnter={() =>
                                setHoverInfo({
                                  title: def.nameAr,
                                  subtitle: `مدة التبرير: ${daysAr(def.durationDays)}`,
                                  ppCost: def.ppCost,
                                  costLabel: `${ppAr(def.ppCost)} · ${daysAr(def.durationDays)}`,
                                  pros: ['يتجنب عقوبة الحرب المفاجئة (-15 استقرار والعقوبات الدولية)', `صلاحية الذريعة ${daysAr(def.validDays)}`],
                                  cons: [
                                    `+${def.justifyTension}% توتر عند البدء، +${def.declareTension}% عند الإعلان`,
                                    ...(def.requiresAdjacency ? ['يتطلب حدوداً برية مشتركة'] : []),
                                    ...(def.minWorldTension > 0 ? [`يتطلب توتراً عالمياً ≥ ${def.minWorldTension}% أو عدواناً من الهدف`] : []),
                                    ...(type === 'unPariah' ? [DIPLOMACY_DISABLED_AR.needUnPariah] : []),
                                    ...(type === 'unpaidLoans' ? [DIPLOMACY_DISABLED_AR.needUnpaidLoans] : []),
                                    ...(type === 'breachedInvestments' ? [DIPLOMACY_DISABLED_AR.needBreachedInvestments] : []),
                                  ],
                                })
                              }
                              onMouseLeave={() => setHoverInfo(null)}
                              onClick={() => setSelectedCbType(type)}
                              className={`rounded-md border px-2 py-1.5 text-[11px] font-bold transition ${
                                active
                                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                                  : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              {def.nameAr}
                            </button>
                          );
                        })}
                      </div>
                      <div title={startCbDisabledReason ?? undefined}>
                        <button
                          type="button"
                          disabled={!canStartCb}
                          title={startCbDisabledReason ?? undefined}
                          onClick={() => {
                            sendCommand(
                              {
                                type: 'justifyCasusBelli',
                                country: playerCountry,
                                target: countryIndex,
                                cbType: selectedCbType,
                              },
                              `بدأ تبرير ذريعة «${selectedCbDef.nameAr}» ضد ${countryNameAr(countryIndex)}`,
                            );
                          }}
                          className="flex w-full items-center justify-between rounded-md border border-amber-500/45 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <span>بدء تبرير الذريعة</span>
                          <span className="text-[11px]">
                            {ppAr(selectedCbDef.ppCost)} · {daysAr(selectedCbDef.durationDays)}
                          </span>
                        </button>
                        {startCbDisabledReason && (
                          <div className="mt-1 px-0.5 text-[11px] text-amber-300/90" role="note">
                            {startCbDisabledReason}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* War Declaration: Justified CB vs Surprise War */}
                {readyCb ? (
                  <div>
                    <button
                      type="button"
                      onMouseEnter={() =>
                        setHoverInfo({
                          title: 'إعلان حرب شرعية (بذريعة)',
                          subtitle: CASUS_BELLI_DEFS[readyCb.type].nameAr,
                          costLabel: `+${CASUS_BELLI_DEFS[readyCb.type].declareTension}% توتر عالمي`,
                          pros: ['بدون خسارة استقرار داخلية', 'بدون عقوبات دولية تلقائية من القوى العظمى'],
                          cons: [`يرفع التوتر العالمي +${CASUS_BELLI_DEFS[readyCb.type].declareTension}%`, 'قد يفعّل الضمانات الدفاعية على الهدف'],
                        })
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        sendCommand(
                          {
                            type: 'declareWar',
                            country: playerCountry,
                            target: countryIndex,
                            allowSurprise: false,
                            casusBelliId: readyCb.id,
                          },
                          `تم إعلان الحرب بذريعة مشروعة على ${countryNameAr(countryIndex)}`,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <Swords size={15} />
                        إعلان حرب (بذريعة جاهزة)
                      </span>
                      <span className="text-[11px] text-emerald-300"><Bidi>+{CASUS_BELLI_DEFS[readyCb.type].declareTension}% توتر</Bidi></span>
                    </button>
                  </div>
                ) : (() => {
                  const surpriseTension = selectedDetail?.surpriseWarTension ?? 18;
                  return (
                  <div>
                    <button
                      type="button"
                      onMouseEnter={() =>
                        setHoverInfo({
                          title: 'حرب مفاجئة بدون ذريعة!',
                          subtitle: 'هجوم فوري بعقوبات دولية قاسية',
                          costLabel: `+${surpriseTension} توتر · -15 استقرار · عقوبات`,
                          pros: ['هجوم فوري دون انتظار مدة تبرير ذريعة الحرب'],
                          cons: [
                            `قفزة +${surpriseTension}% في التوتر العالمي فوراً`,
                            'خسارة -15 نقطة من الاستقرار الداخلي',
                            'عقوبات اقتصادية تلقائية من القوى العظمى (-20 علاقات)',
                            'احتمال تدخل ائتلاف دفاعي عند ارتفاع التوتر',
                          ],
                        })
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        setPending(surpriseWarAction(playerCountry, countryIndex, playerDetail?.warJoiners?.[countryIndex], surpriseTension));
                      }}
                      className="flex w-full items-center justify-between rounded-lg border border-rose-500/60 bg-rose-600/20 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-600/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="flex items-center gap-2">
                        <Swords size={15} />
                        حرب مفاجئة
                      </span>
                      <span className="text-[11px] text-rose-300">
                        <Bidi>+{surpriseTension} توتر · -15 استقرار</Bidi>
                      </span>
                    </button>
                  </div>
                  );
                })()}
                  </>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={waitDays('peace') > 0}
                title={waitDays('peace') > 0 ? DIPLOMACY_DISABLED_AR.wait(waitDays('peace')) : undefined}
                onClick={() => {
                  sendCommand(
                    { type: 'proposePeace', country: playerCountry, target: countryIndex },
                    `تم تقديم مقترح سلام إلى ${countryNameAr(countryIndex)}`,
                  );
                }}
                className="flex w-full items-center justify-between rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="flex items-center gap-2">
                  <Scale size={15} />
                  مفاوضات سلام
                </span>
                <span className="text-[11px] text-sky-200">
                  <Bidi>{waitDays('peace') > 0 ? DIPLOMACY_DISABLED_AR.wait(waitDays('peace')) : `الجبهة: ${activeWarWithPlayer.front.toFixed(0)}`}</Bidi>
                </span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Allies List */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
        <div className="mb-1.5 text-xs font-bold text-slate-200">
          التحالفات العسكرية ({detail?.allies.length ?? 0})
        </div>
        {!detail || detail.allies.length === 0 ? (
          <p className="text-[11px] text-slate-500">لا توجد تحالفات عسكرية نشطة.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {detail.allies.map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => selectCountry(idx)}
                className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                {countryNameAr(idx)}
              </button>
            ))}
          </div>
        )}
      </div>

          {/* Sanctions Summary */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="mb-1.5 text-xs font-bold text-slate-200">
              العقوبات المفروضة عليها ({detail?.sanctionedBy.length ?? 0})
            </div>
            {!detail || detail.sanctionedBy.length === 0 ? (
              <p className="text-[11px] text-slate-500">لا توجد عقوبات دولية حالياً.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.sanctionedBy.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectCountry(idx)}
                    className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    {countryNameAr(idx)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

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
