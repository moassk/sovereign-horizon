import { AlertTriangle, Crosshair, Factory, PackagePlus, ShieldAlert, Star, Swords, Wrench } from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import { COUNTRIES, FORCE_PACKAGES, getCountryProfile } from '../data';
import { INDUSTRY_LEVEL_LABELS_AR } from '../sim-core';
import { LeaderPortrait } from './components/LeaderPortrait';
import { useSimStore } from './store';

interface MilitaryTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

export function MilitaryTab({ countryIndex, isPlayer }: MilitaryTabProps) {
  const fields = useSimStore((s) => s.fields);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const setTankCustomizerOpen = useSimStore((s) => s.setTankCustomizerOpen);
  const showToast = useSimStore((s) => s.showToast);

  void dataVersion;
  const detail = isPlayer ? playerDetail : selectedDetail;
  const def = COUNTRIES[countryIndex];
  const profile = getCountryProfile(def.countryId);

  const missiles = Math.round(fields.missiles[countryIndex]);
  const drones = Math.round(fields.drones[countryIndex]);
  const interceptors = Math.round(fields.interceptors[countryIndex]);
  const weariness = Math.round(fields.warWeariness[countryIndex]);

  const industryLevel = detail?.industryLevel ?? profile.initialIndustryLevel;
  const quote = detail?.industryQuote;
  const activeTank = detail?.customTank ?? profile.defaultTankVisual;
  const leverage = detail?.armsLeverage;

  const handleRecruit = (packageIndex: number, nameAr: string) => {
    sendCommand({ type: 'recruitForce', country: countryIndex, packageIndex, amount: 2 });
    showToast(`تم تجنيد +2 وحدة من ${nameAr}`);
  };

  const handleStockpile = (kind: 'missiles' | 'drones' | 'interceptors', label: string) => {
    sendCommand({ type: 'stockpileAmmo', country: countryIndex, kind });
    showToast(`تم تعزيز مخزون ${label}`);
  };

  const handleCommander = (commanderId: string, nameAr: string) => {
    sendCommand({ type: 'assignCommander', country: countryIndex, commanderId });
    showToast(`تم تعيين ${nameAr} قائداً للمسرح`);
  };

  const handleUpgradeIndustry = () => {
    sendCommand({ type: 'upgradeIndustry', country: countryIndex });
    showToast(`بدء ترقية الصناعة الدفاعية إلى L${quote?.nextLevel ?? industryLevel + 1}`);
  };

  return (
    <div className="space-y-3">
      {/* Power & Weariness Header */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">مؤشر القوة القتالية</div>
          <div className="mt-0.5 text-base font-bold text-sky-300">{detail?.militaryPower ?? '—'}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">إنهاك الحرب</div>
          <div className={`mt-0.5 text-base font-bold ${weariness > 35 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {weariness}%
          </div>
        </div>
      </div>

      {/* Defense Industry (L0-L3) & Real Tank Showcase */}
      <section className="space-y-2 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
            <Factory size={14} className="text-amber-400" />
            <span>الصناعة الدفاعية والترسانة</span>
          </div>
          <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300">
            {INDUSTRY_LEVEL_LABELS_AR[industryLevel]}
          </span>
        </div>

        {/* Live TankSvg */}
        <div className="rounded-lg border border-slate-800 bg-[#070d19] p-2 text-center">
          <TankSvg config={activeTank} className="mx-auto h-28 w-full max-w-[270px]" />
          <div className="mt-0.5 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-200">
            <span>{activeTank.nameAr}</span>
            {detail?.customTank && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] text-emerald-300">
                تصميم وطني
              </span>
            )}
          </div>
        </div>

        {/* Historical Year-2000 Arsenal Summary */}
        <div className="space-y-1">
          {profile.arsenal.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded border border-slate-800/80 bg-slate-950/60 px-2 py-1 text-[10px]"
            >
              <span className="truncate text-slate-200">{item.nameAr}</span>
              <span className="shrink-0 font-mono text-slate-400">
                {item.originCountryId} · {Math.round(item.arsenalShare * 100)}%
              </span>
            </div>
          ))}
        </div>

        {/* Arms Supplier Leverage Warning */}
        {leverage?.isVulnerable && (
          <div
            className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] ${
              leverage.sparePartsCutoffActive
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            <AlertTriangle size={13} className="mt-0.5 shrink-0" />
            <span>
              اعتماد تسليحي مرتفع على <strong>{leverage.dominantSupplierId}</strong> (
              {Math.round(leverage.dominantShare * 100)}%)
              {leverage.sparePartsCutoffActive
                ? ' — قطع الغيار متوقفة (-25% اعتمادية قتالية)!'
                : ' — طوّر الصناعة لـ L2 لتقليل النفوذ الأجنبي.'}
            </span>
          </div>
        )}

        {/* Industry Upgrade + Tank Customizer Controls */}
        {isPlayer && (
          <div className="flex flex-col gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setTankCustomizerOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
            >
              <Wrench size={14} />
              <span>
                {industryLevel >= 2
                  ? 'فتح مُصمّم الدبابة الوطنية'
                  : 'معاينة مُصمّم الدبابة الوطنية (يُفتح عند L2)'}
              </span>
            </button>

            {quote && quote.nextLevel !== null && (
              <button
                type="button"
                disabled={!quote.canUpgrade}
                onClick={handleUpgradeIndustry}
                className="flex w-full items-center justify-between rounded-lg border border-sky-500/40 bg-sky-500/12 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/22 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex items-center gap-1.5">
                  <Factory size={13} />
                  {quote.inProgress
                    ? `جاري الترقية إلى L${quote.nextLevel}...`
                    : `ترقية الصناعة إلى L${quote.nextLevel}`}
                </span>
                <span className="font-mono text-[10px] text-sky-300">
                  {quote.inProgress
                    ? `${quote.daysLeft}ي متبقي`
                    : `+${quote.debtCostPct}% دين · ${quote.durationDays}ي`}
                </span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* 6 Fixed Force Packages */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Swords size={14} className="text-sky-400" />
            الحزم القتالية الست (Force Packages)
          </span>
        </div>

        <div className="space-y-1.5">
          {FORCE_PACKAGES.map((pkg, idx) => {
            const count = detail?.forces[idx] ?? 0;
            return (
              <div
                key={pkg.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/75 px-2.5 py-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100">{pkg.nameAr}</div>
                  <div className="text-[10px] text-slate-400">
                    هجوم {pkg.groundAttack} · دفاع {pkg.groundDefense}
                    {pkg.interceptBonus > 0 ? ` · اعتراض ${pkg.interceptBonus}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="min-w-[38px] text-left font-mono text-xs font-bold text-sky-300">
                    {count.toFixed(1)}
                  </span>
                  {isPlayer && (
                    <button
                      type="button"
                      onClick={() => handleRecruit(idx, pkg.nameAr)}
                      className="flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                      title={`تجنيد +2 وحدة (تكلفة ≈ ${pkg.recruitCostB * 2} مليار $ مضافة للدين)`}
                    >
                      <PackagePlus size={12} />
                      <span>+2</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ammo Economy L1 Stockpiles */}
      <section className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Crosshair size={14} className="text-amber-400" />
          <span>مخزون الذخائر الاستراتيجية (اقتصاد الذخيرة L1)</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['missiles', 'صواريخ', missiles, 'text-rose-300'],
              ['drones', 'مسيّرات', drones, 'text-amber-300'],
              ['interceptors', 'اعتراضية', interceptors, 'text-cyan-300'],
            ] as const
          ).map(([kind, label, qty, tone]) => (
            <div
              key={kind}
              className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-900/75 p-2 text-center"
            >
              <div className="text-[10px] text-slate-400">{label}</div>
              <div className={`my-1 font-mono text-sm font-bold ${tone}`}>{qty}</div>
              {isPlayer && (
                <button
                  type="button"
                  onClick={() => handleStockpile(kind, label)}
                  className="rounded border border-amber-500/40 bg-amber-500/12 py-1 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/25"
                >
                  تخزين +
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Military Commanders with LeaderPortrait */}
      <section className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Star size={14} className="text-amber-300" />
          <span>القادة العسكريون (تأثير مباشر على القتال والإمداد)</span>
        </div>

        <div className="space-y-1.5">
          {profile.militaryCommanders.map((cmd) => {
            const active = (detail?.activeCommander ?? profile.militaryCommanders[0]?.id) === cmd.id;
            return (
              <button
                key={cmd.id}
                type="button"
                disabled={!isPlayer}
                onClick={() => handleCommander(cmd.id, cmd.nameAr)}
                className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-right transition ${
                  active
                    ? 'border-amber-400/70 bg-amber-500/12'
                    : 'border-slate-800 bg-slate-900/70 hover:border-slate-600 disabled:hover:border-slate-800'
                }`}
              >
                <LeaderPortrait
                  portraitId={cmd.portraitId ?? cmd.id}
                  nameAr={cmd.nameAr}
                  fallbackStyle={cmd.fallbackStyle ?? 'military_uniform'}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-100">{cmd.nameAr}</span>
                    {active && (
                      <span className="shrink-0 rounded-full bg-amber-500/25 px-2 py-0.5 text-[9px] font-bold text-amber-200">
                        القائد النشط
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {cmd.rankAr} · {cmd.specialtyAr}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                      قتال +{Math.round(cmd.combatBonus * 100)}%
                    </span>
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                      إمداد +{Math.round(cmd.supplyBonus * 100)}%
                    </span>
                    {cmd.airDefenseBonus ? (
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
                        دفاع جوي +{Math.round(cmd.airDefenseBonus * 100)}%
                      </span>
                    ) : null}
                    {cmd.airPowerBonus ? (
                      <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-indigo-300">
                        سلاح جو +{Math.round(cmd.airPowerBonus * 100)}%
                      </span>
                    ) : null}
                    {cmd.techTransferBonus ? (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                        نقل تقنية +{Math.round(cmd.techTransferBonus * 100)}%
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {!isPlayer && (
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
            <ShieldAlert size={12} />
            <span>يمكنك تجنيد القوات وتعيين القادة وتصميم الدبابة من لوحة دولتك فقط.</span>
          </div>
        )}
      </section>
    </div>
  );
}
