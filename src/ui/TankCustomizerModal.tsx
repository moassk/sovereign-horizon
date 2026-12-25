import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Factory, Lock, Shield, Wrench, X } from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import {
  COUNTRIES,
  getCountryProfile,
  type TankArmor,
  type TankCamo,
  type TankCannon,
  type TankDesignConfig,
  type TankHull,
  type TankTurret,
} from '../data';
import { UI_AR, PLAIN_LABEL_AR, daysAr } from '../i18n/ar';
import {
  calculateTankStats,
  HIGH_TECH_PARTS,
  INDUSTRY_LEVEL_LABELS_AR,
} from '../sim-core';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

const CAMO_OPTIONS: Array<{ id: TankCamo; labelAr: string; swatch: string }> = [
  { id: 'desert', labelAr: 'صحراوي', swatch: '#c9a976' },
  { id: 'olive', labelAr: 'زيتوني', swatch: '#5c6e46' },
  { id: 'natoGrey', labelAr: 'رمادي ناتو', swatch: '#64748b' },
  { id: 'urban', labelAr: 'حضري', swatch: '#717882' },
  { id: 'darkSand', labelAr: 'رملي داكن', swatch: '#a9895b' },
];

const HULL_OPTIONS: Array<{ id: TankHull; labelAr: string; noteAr: string }> = [
  { id: 'light', labelAr: 'هيكل خفيف (5 عجلات)', noteAr: 'اعتمادية عالية · كلفة أقل' },
  { id: 'standard', labelAr: 'هيكل قياسي (6 عجلات)', noteAr: 'توازن قتالي ولوجستي' },
  { id: 'heavy', labelAr: 'هيكل ثقيل (7 عجلات)', noteAr: 'دروع جانبية معززة' },
];

const TURRET_OPTIONS: Array<{ id: TankTurret; labelAr: string; noteAr: string; highTech?: boolean }> = [
  { id: 'eastern', labelAr: 'برج شرقي منخفض', noteAr: 'طراز T-72/T-90 مقوس' },
  { id: 'western', labelAr: 'برج غربي زاوي', noteAr: 'طراز أبرامز/لوكليرك مركّب' },
  { id: 'stealth', labelAr: 'برج شبحي غير مأهول', noteAr: 'بصريات متقدمة وتدريع زاوي', highTech: true },
];

const CANNON_OPTIONS: Array<{ id: TankCannon; labelAr: string; noteAr: string; highTech?: boolean }> = [
  { id: '105mm', labelAr: 'مدفع 105 ملم', noteAr: 'اعتمادية عالية وذخيرة متوفرة' },
  { id: '120mm', labelAr: 'مدفع 120 ملم أملس', noteAr: 'معيار الناتو عالي الدقة' },
  { id: '125mm_auto', labelAr: 'مدفع 125 ملم آلي التلقيم', noteAr: 'كثافة نيران ثقيلة' },
  { id: '130mm_rail', labelAr: 'مدفع 130 ملم كهرومغناطيسي', noteAr: 'اختراق فائق · تقنية متقدمة', highTech: true },
];

const ARMOR_OPTIONS: Array<{ id: TankArmor; labelAr: string; noteAr: string; highTech?: boolean }> = [
  { id: 'none', labelAr: 'تدريع قياسي بدون إضافات', noteAr: 'أخف وزناً وأسهل صيانة' },
  { id: 'era_bricks', labelAr: 'دروع تفاعلية متفجرة', noteAr: 'قوالب متفجرة ضد القذائف' },
  { id: 'slat_cage', labelAr: 'قفص شبكي ضد المسيّرات', noteAr: 'حماية من القذائف الصاروخية والمسيّرات' },
  { id: 'aps_radar', labelAr: 'حماية نشطة ورادار', noteAr: 'اعتراض فوري للمقذوفات', highTech: true },
];

export function TankCustomizerModal() {
  const open = useSimStore((s) => s.tankCustomizerOpen);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const setTankCustomizerOpen = useSimStore((s) => s.setTankCustomizerOpen);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  const country = COUNTRIES[playerCountry];
  const profile = useMemo(() => getCountryProfile(country.countryId), [country.countryId]);
  const initialDesign = playerDetail?.customTank ?? profile.defaultTankVisual;

  const [design, setDesign] = useState<TankDesignConfig>(initialDesign);

  useEffect(() => {
    if (open) {
      setDesign(playerDetail?.customTank ?? profile.defaultTankVisual);
    }
  }, [open, playerCountry, playerDetail?.customTank, profile.defaultTankVisual]);

  if (!open) return null;

  const level = playerDetail?.industryLevel ?? profile.initialIndustryLevel;
  const quote = playerDetail?.industryQuote;
  const underSanctions = playerDetail?.underSanctions ?? false;
  const unlocked = level >= 2;

  const stats = calculateTankStats(design, underSanctions);
  const blockedBySanctionsAtL2 = underSanctions && level === 2 && stats.restrictedParts.length > 0;

  const isPartLocked = (kind: 'turret' | 'cannon' | 'armor', id: string): boolean => {
    if (!underSanctions || level >= 3) return false;
    if (kind === 'turret') return HIGH_TECH_PARTS.turret.has(id as TankTurret);
    if (kind === 'cannon') return HIGH_TECH_PARTS.cannon.has(id as TankCannon);
    return HIGH_TECH_PARTS.armor.has(id as TankArmor);
  };

  const handleSave = () => {
    if (!unlocked) {
      showToast('يُفتح اعتماد التصميم الوطني عند الوصول إلى مستوى الصناعة 2');
      return;
    }
    if (blockedBySanctionsAtL2) {
      showToast('الأجزاء عالية التقنية محظورة تحت العقوبات عند المستوى 2 (تُفتح بالجيل الأول عند المستوى 3)');
      return;
    }
    sendCommand(
      { type: 'saveTankDesign', country: playerCountry, design },
      `تم اعتماد الدبابة الوطنية «${design.nameAr || 'الدبابة الوطنية'}» في القوات المدرعة!`,
    );
    setTankCustomizerOpen(false);
  };

  const handleUpgrade = () => {
    sendCommand(
      { type: 'upgradeIndustry', country: playerCountry },
      `بدأ مشروع تطوير الصناعة الدفاعية إلى ${PLAIN_LABEL_AR.level(quote?.nextLevel ?? level + 1)}`,
    );
  };

  return (
    <div className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1120]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Wrench size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-50">
                  {UI_AR.tankCustomizer} — {country.nameAr}
                </h2>
                <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                  {INDUSTRY_LEVEL_LABELS_AR[level]}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                صمّم الدبابة القتالية الوطنية بـ 4 طبقات قابلة للتبديل وتأثير مباشر على قوة المدرعات والاكتفاء الذاتي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTankCustomizerOpen(false)}
            aria-label={UI_AR.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Preview / Sanctions Banners */}
        {!unlocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-5 py-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <Lock size={14} className="shrink-0 text-amber-300" />
              <span>
                <strong>وضع المعاينة التفاعلية:</strong> يمكنك تجربة الطبقات ومعاينة التصميم الآن، ويُفتح الاعتماد والإنتاج عند الوصول إلى المستوى <strong>2</strong>.
              </span>
            </div>
            {quote?.canUpgrade && (
              <button
                type="button"
                onClick={handleUpgrade}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-500/30"
              >
                <Factory size={13} />
                <span><Bidi>
                  ترقية إلى {PLAIN_LABEL_AR.level(quote.nextLevel ?? level + 1)} (+{quote.debtCostPct}% دين · {daysAr(quote.durationDays)})
                </Bidi></span>
              </button>
            )}
          </div>
        )}

        {underSanctions && (
          <div className="flex items-center gap-2 border-b border-rose-500/30 bg-rose-500/10 px-5 py-2 text-xs text-rose-200">
            <AlertTriangle size={14} className="shrink-0 text-rose-400" />
            <span><Bidi>
              <strong>عقوبات دولية نشطة:</strong> التقنيات المستوردة المتقدمة (البرج الشبحي، المدفع الكهرومغناطيسي، الحماية النشطة APS)
              {level < 3
                ? ' محظورة عند المستوى 2 وتُفتح بتصنيع محلي (جيل أول) عند المستوى 3 بعقوبة -15% اعتمادية.'
                : ' متاحة كتصنيع محلي (جيل أول) مع عقوبة -15% اعتمادية و+25% تكلفة.'}
            </Bidi></span>
          </div>
        )}

        {/* Main Content Grid */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left/Right Live Blueprint Preview & Stats */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {/* Arabic Tank Name Input */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-300" htmlFor="tank-name-input">
                اسم الدبابة الوطنية
              </label>
              <input
                id="tank-name-input"
                type="text"
                value={design.nameAr}
                onChange={(e) => setDesign({ ...design, nameAr: e.target.value })}
                placeholder="مثال: الرعد-1 / الجزيرة-2000"
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            {/* Live Layered SVG Showcase */}
            <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-700/80 bg-[radial-gradient(ellipse_at_center,_rgba(30,41,59,0.75)_0%,_rgba(11,17,32,0.95)_80%)] p-4">
              <div className="mb-1 flex w-full items-center justify-between text-[11px] text-slate-400">
                <span>مخطط هندسي حي · 4 طبقات</span>
                <span className="font-mono text-sky-300">{country.nameAr} · {PLAIN_LABEL_AR.level(level)}</span>
              </div>
              <TankSvg config={design} className="h-44 w-full max-w-[360px]" />
              <div className="mt-1 text-xs font-extrabold text-amber-200">{design.nameAr || 'دبابة وطنية'}</div>
            </div>

            {/* Camo Palette Picker */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
              <div className="mb-2 text-xs font-bold text-slate-300">التمويه العسكري (5 ألوان)</div>
              <div className="grid grid-cols-5 gap-1.5">
                {CAMO_OPTIONS.map((c) => {
                  const active = design.camo === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDesign({ ...design, camo: c.id })}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="h-4 w-full rounded border border-white/20"
                        style={{ backgroundColor: c.swatch }}
                      />
                      <span className="truncate">{c.labelAr}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Calculated Combat & Logistics Stats */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-3.5">
              <div className="mb-2.5 flex items-center justify-between text-xs font-bold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Shield size={14} className="text-sky-400" />
                  الإحصائيات المحسوبة للدبابة
                </span>
                {stats.sanctionPenaltyApplied && (
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] text-rose-300"><Bidi>
                    -15% اعتمادية (عقوبات)
                  </Bidi></span>
                )}
              </div>

              <div className="space-y-2 text-xs">
                {[
                  { label: 'القوة النارية', val: stats.firepower, max: 100, color: 'bg-rose-400', text: `${stats.firepower}/100` },
                  { label: 'الحماية والتدريع', val: stats.protection, max: 100, color: 'bg-sky-400', text: `${stats.protection}/100` },
                  { label: 'الاعتمادية الميدانية', val: stats.reliability, max: 100, color: stats.reliability >= 75 ? 'bg-emerald-400' : 'bg-amber-400', text: `${stats.reliability}%` },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400"><Bidi>{row.label}</Bidi></span>
                      <strong className="text-slate-100"><Bidi>{row.text}</Bidi></strong>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${row.color}`}
                        style={{ width: `${Math.min(100, (row.val / row.max) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-[11px]">
                  <span className="text-slate-400">الكلفة الإنتاجية المقدّرة للوحدة</span>
                  <strong className="font-mono text-amber-300">{stats.cost.toFixed(1)} مليون $</strong>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Swappable Module Selectors */}
          <div className="space-y-3 lg:col-span-7">
            {/* Layer 1: Hull */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 text-xs font-bold text-sky-300">1. الهيكل والتعليق</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {HULL_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDesign({ ...design, hull: opt.id })}
                    className={`rounded-lg border p-2.5 text-right transition ${
                      design.hull === opt.id
                        ? 'border-sky-400/80 bg-sky-500/15 text-slate-100'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.labelAr}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{opt.noteAr}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Layer 2: Turret */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 text-xs font-bold text-sky-300">2. البرج وأنظمة البصريات</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {TURRET_OPTIONS.map((opt) => {
                  const locked = isPartLocked('turret', opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDesign({ ...design, turret: opt.id })}
                      className={`rounded-lg border p-2.5 text-right transition ${
                        design.turret === opt.id
                          ? locked
                            ? 'border-rose-400/80 bg-rose-500/15 text-rose-100'
                            : 'border-sky-400/80 bg-sky-500/15 text-slate-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-bold">
                        <span>{opt.labelAr}</span>
                        {locked && <Lock size={12} className="shrink-0 text-rose-400" />}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{opt.noteAr}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layer 3: Cannon */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 text-xs font-bold text-sky-300">3. المدفع الرئيسي</div>
              <div className="grid grid-cols-2 gap-2">
                {CANNON_OPTIONS.map((opt) => {
                  const locked = isPartLocked('cannon', opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDesign({ ...design, cannon: opt.id })}
                      className={`rounded-lg border p-2.5 text-right transition ${
                        design.cannon === opt.id
                          ? locked
                            ? 'border-rose-400/80 bg-rose-500/15 text-rose-100'
                            : 'border-sky-400/80 bg-sky-500/15 text-slate-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-bold">
                        <span>{opt.labelAr}</span>
                        {locked && <Lock size={12} className="shrink-0 text-rose-400" />}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{opt.noteAr}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layer 4: Armor */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 text-xs font-bold text-sky-300">4. الحماية الإضافية والدروع</div>
              <div className="grid grid-cols-2 gap-2">
                {ARMOR_OPTIONS.map((opt) => {
                  const locked = isPartLocked('armor', opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDesign({ ...design, armor: opt.id })}
                      className={`rounded-lg border p-2.5 text-right transition ${
                        design.armor === opt.id
                          ? locked
                            ? 'border-rose-400/80 bg-rose-500/15 text-rose-100'
                            : 'border-sky-400/80 bg-sky-500/15 text-slate-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-bold">
                        <span>{opt.labelAr}</span>
                        {locked && <Lock size={12} className="shrink-0 text-rose-400" />}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{opt.noteAr}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Save Action */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-400">
                اعتماد التصميم الوطني يرفع نسبة التسليح المحلي ويقلص نفوذ مورّدي السلاح الخارجيين.
              </p>
              <button
                type="button"
                disabled={!unlocked || blockedBySanctionsAtL2}
                onClick={handleSave}
                className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-l from-emerald-600 to-sky-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Check size={15} />
                <span>{unlocked ? 'اعتماد التصميم الوطني' : 'يتطلب المستوى 2'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
