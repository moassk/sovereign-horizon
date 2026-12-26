import { useState } from 'react';
import {
  Bug,
  Clock,
  Eye,
  Flag,
  Play,
  Shield,
  Sparkles,
  Swords,
  Terminal,
  Zap,
} from 'lucide-react';
import { COUNTRIES } from '../../data';
import { DEV_UI_AR, formatSimDateAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import {
  DEV_SCENARIO_IDS,
  getCountryStrategicZones,
  type DevFinishKind,
  type DevScenarioId,
  type EquipmentType,
  type SeaZoneId,
} from '../../sim-core';
import { useSimStore } from '../store';

export interface BugReportInput {
  day: number;
  playerCountry: number;
  selectedCountry: number | null;
  warsCount: number;
  devUsed: boolean;
  lastError?: string | null;
}

/** Pure formatter for the "copy bug report" button. */
export function formatDevBugReport(info: BugReportInput): string {
  const player = COUNTRIES[info.playerCountry]?.nameAr ?? `#${info.playerCountry}`;
  const selected =
    info.selectedCountry !== null
      ? COUNTRIES[info.selectedCountry]?.nameAr ?? `#${info.selectedCountry}`
      : 'لا يوجد';
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'headless';
  return [
    '=== تقرير خطأ — ميزان القوى 2000 ===',
    `اليوم: ${info.day} (${formatSimDateAr(info.day)})`,
    `دولة اللاعب: ${player}`,
    `الدولة المحددة: ${selected}`,
    `الحروب النشطة: ${info.warsCount}`,
    `وضع المطور مستخدم: ${info.devUsed ? 'نعم' : 'لا'}`,
    `دقة الشاشة: ${viewport}`,
    `آخر خطأ أمر: ${info.lastError ?? 'لا يوجد'}`,
  ].join('\n');
}

const TEMPLATES = [
  { id: 'infantry_div', label: 'مشاة' },
  { id: 'armored_div', label: 'مدرّعة' },
  { id: 'mechanized_div', label: 'ميكانيكية' },
  { id: 'special_forces', label: 'قوات خاصة' },
  { id: 'paratrooper_div', label: 'مظليون' },
];

const EQUIP_TYPES: Array<{ id: EquipmentType; label: string }> = [
  { id: 'infantryGear', label: 'عتاد مشاة' },
  { id: 'armor', label: 'دبابات' },
  { id: 'artillery', label: 'مدفعية' },
  { id: 'supportGear', label: 'دعم' },
  { id: 'fighters', label: 'مقاتلات' },
  { id: 'casBombers', label: 'دعم جوي' },
  { id: 'transportPlanes', label: 'نقل جوي' },
  { id: 'attackHeli', label: 'مروحيات هجومية' },
];

const SEA_ZONES: Array<{ id: SeaZoneId; label: string }> = [
  { id: 'red_sea', label: 'البحر الأحمر' },
  { id: 'arabian_gulf', label: 'الخليج العربي' },
  { id: 'mediterranean', label: 'البحر المتوسط' },
  { id: 'indian_ocean', label: 'المحيط الهندي' },
];

const CRISES = ['unrest', 'insurgency', 'debt', 'succession', 'border', 'terror', 'refugees'];

export function DevPanel() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const day = useSimStore((s) => s.day);
  const wars = useSimStore((s) => s.wars);
  const lastCommandError = useSimStore((s) => s.lastCommandError);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  const dev = playerDetail?.dev;
  const devOn = Boolean(dev?.mode);
  const devUsed = Boolean(dev?.used);
  const revealOn = Boolean(dev?.reveal);
  const ignoreDates = Boolean(dev?.ignoreTreeDates);
  const job = dev?.job ?? null;

  const [targetNation, setTargetNation] = useState<number>(selectedCountry ?? playerCountry);
  const [advanceDays, setAdvanceDays] = useState('30');
  const [advanceDate, setAdvanceDate] = useState('2003-03-20');
  const [treasury, setTreasury] = useState('');
  const [debt, setDebt] = useState('');
  const [stability, setStability] = useState('');
  const [pp, setPp] = useState('');
  const [manpower, setManpower] = useState('');
  const [worldTension, setWorldTension] = useState('');
  const [relationsVal, setRelationsVal] = useState('');

  const [templateId, setTemplateId] = useState('infantry_div');
  const [divCount, setDivCount] = useState('3');
  const [equipType, setEquipType] = useState<EquipmentType>('armor');
  const [equipAmt, setEquipAmt] = useState('200');
  const [seaZone, setSeaZone] = useState<SeaZoneId>('red_sea');
  const [shipCount, setShipCount] = useState('6');

  const [warEnemy, setWarEnemy] = useState<number>(
    selectedCountry !== null && selectedCountry !== playerCountry ? selectedCountry : 0,
  );
  const [warAllies, setWarAllies] = useState(false);
  const [zoneMode, setZoneMode] = useState<'occupied' | 'annexed'>('occupied');
  const [zoneId, setZoneId] = useState('');
  const [eventId, setEventId] = useState('crisis:unrest');

  const targetZones = getCountryStrategicZones(warEnemy);

  const copyBugReport = async () => {
    const text = formatDevBugReport({
      day,
      playerCountry,
      selectedCountry,
      warsCount: wars.length,
      devUsed,
      lastError: lastCommandError?.messageAr ?? null,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(DEV_UI_AR.bugReportCopied);
    } catch {
      showToast(text);
    }
  };

  const applyNationValues = () => {
    const values: Record<string, unknown> = {};
    if (treasury.trim() !== '') values.treasury = Number(treasury);
    if (debt.trim() !== '') values.debt = Number(debt);
    if (stability.trim() !== '') values.stability = Number(stability);
    if (pp.trim() !== '') values.politicalPower = Number(pp);
    if (manpower.trim() !== '') values.manpower = Number(manpower);
    if (worldTension.trim() !== '') values.worldTension = Number(worldTension);
    if (relationsVal.trim() !== '' && targetNation !== playerCountry) {
      values.relations = { with: playerCountry, value: Number(relationsVal) };
    }
    sendCommand(
      { type: 'devSetNation', country: playerCountry, nation: targetNation, values },
      'تم تعديل بيانات الدولة',
    );
  };

  const jobProgress =
    job && job.untilDay > job.fromDay
      ? Math.max(0, Math.min(100, Math.round(((day - job.fromDay) / (job.untilDay - job.fromDay)) * 100)))
      : 0;

  return (
    <div className="space-y-3 text-xs">
      {/* Status & Bug Report */}
      <div className="rounded-xl border border-amber-500/45 bg-panel/90 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-200">
            <Terminal size={14} />
            <span>{DEV_UI_AR.settingTitle}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                sendCommand(
                  { type: 'setDevMode', country: playerCountry, on: !devOn },
                  !devOn ? 'تم تفعيل وضع المطور' : 'تم إيقاف وضع المطور',
                )
              }
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                devOn
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/60 bg-amber-500/20 text-amber-100'
              }`}
            >
              {devOn ? DEV_UI_AR.disableBtn : DEV_UI_AR.enableBtn}
            </button>
            <button
              type="button"
              onClick={() => void copyBugReport()}
              className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/60"
            >
              <Bug size={12} />
              <span>{DEV_UI_AR.copyBugReport}</span>
            </button>
          </div>
        </div>
        {!devOn && <p className="mt-1.5 text-[11px] text-slate-400">{DEV_UI_AR.modeOffNotice}</p>}
        {devUsed && (
          <p className="mt-1.5 rounded border border-amber-500/35 bg-amber-950/35 px-2 py-1 text-[11px] text-amber-200">
            {DEV_UI_AR.badgeUsedTip}
          </p>
        )}
      </div>

      {/* 1. Time */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center gap-1.5 font-bold text-slate-100">
          <Clock size={13} className="text-sky-300" />
          <span>{DEV_UI_AR.sections.time}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              type="button"
              disabled={!devOn}
              onClick={() =>
                sendCommand({ type: 'devAdvance', country: playerCountry, days: d }, `تم التقدم ${d} يومًا`)
              }
              className="rounded border border-border bg-surface px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/60 disabled:opacity-40"
            >
              +{d} يوم
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <input
            type="number"
            value={advanceDays}
            onChange={(e) => setAdvanceDays(e.target.value)}
            className="w-20 rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100"
            placeholder="أيام"
          />
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devAdvance', country: playerCountry, days: Math.max(1, Number(advanceDays) || 1) },
                'بدأ التقدم الزمني',
              )
            }
            className="rounded border border-sky-500/50 bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 disabled:opacity-40"
          >
            تقدّم
          </button>
          <input
            type="text"
            value={advanceDate}
            onChange={(e) => setAdvanceDate(e.target.value)}
            className="min-w-0 flex-1 rounded border border-border bg-surface px-2 py-1 font-mono text-[11px] text-slate-100"
            dir="ltr"
          />
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand({ type: 'devAdvanceTo', country: playerCountry, date: advanceDate }, 'بدأ القفز إلى التاريخ')
            }
            className="rounded border border-sky-500/50 bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-200 disabled:opacity-40"
          >
            إلى تاريخ
          </button>
        </div>
        {job?.running && (
          <div className="space-y-1 rounded-lg border border-sky-500/40 bg-sky-950/30 p-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-sky-200">
                جاري التقدم... <Bidi>{jobProgress}%</Bidi>
              </span>
              <button
                type="button"
                onClick={() => sendCommand({ type: 'devCancel', country: playerCountry }, 'تم إلغاء القفز الزمني')}
                className="rounded border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-200"
              >
                إلغاء
              </button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-sky-400" style={{ width: `${jobProgress}%` }} />
            </div>
          </div>
        )}
        {job && job.choices.length > 0 && (
          <div className="max-h-24 space-y-1 overflow-y-auto rounded border border-border bg-surface/70 p-1.5 text-[11px]">
            {job.choices.map((c, i) => (
              <div key={i} className="text-slate-300">
                <strong className="text-amber-200">{c.headlineAr}:</strong> {c.choiceAr}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Nation */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold text-slate-100">
            <Flag size={13} className="text-emerald-300" />
            <span>{DEV_UI_AR.sections.nation}</span>
          </span>
          <button
            type="button"
            disabled={!devOn || targetNation === playerCountry}
            onClick={() =>
              sendCommand(
                { type: 'devSwitchPlayer', country: playerCountry, nation: targetNation },
                `أصبحت تقود ${COUNTRIES[targetNation]?.nameAr ?? ''}`,
              )
            }
            className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-200 disabled:opacity-40"
          >
            قيادة هذه الدولة
          </button>
        </div>
        <select
          value={targetNation}
          onChange={(e) => setTargetNation(Number(e.target.value))}
          className="w-full rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100"
        >
          {COUNTRIES.map((c, idx) => (
            <option key={c.countryId} value={idx}>
              {c.nameAr}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          <input value={treasury} onChange={(e) => setTreasury(e.target.value)} placeholder="الخزينة (مليار $)" className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
          <input value={debt} onChange={(e) => setDebt(e.target.value)} placeholder="الدين (%)" className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
          <input value={stability} onChange={(e) => setStability(e.target.value)} placeholder="الاستقرار (0-100)" className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
          <input value={pp} onChange={(e) => setPp(e.target.value)} placeholder="القوة السياسية" className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
          <input value={manpower} onChange={(e) => setManpower(e.target.value)} placeholder="القوى البشرية" className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
          <input value={worldTension} onChange={(e) => setWorldTension(e.target.value)} placeholder="التوتر العالمي" className="rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
          <input value={relationsVal} onChange={(e) => setRelationsVal(e.target.value)} placeholder="العلاقات معك (-100..100)" className="col-span-2 rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100" />
        </div>
        <button
          type="button"
          disabled={!devOn}
          onClick={applyNationValues}
          className="w-full rounded-lg border border-emerald-500/50 bg-emerald-500/20 py-1 text-[11px] font-bold text-emerald-200 disabled:opacity-40"
        >
          تطبيق تعديلات الدولة
        </button>
      </section>

      {/* 3. Army */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center gap-1.5 font-bold text-slate-100">
          <Shield size={13} className="text-amber-300" />
          <span>{DEV_UI_AR.sections.army}</span>
        </div>
        <div className="flex gap-1">
          <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="min-w-0 flex-1 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100">
            {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <input type="number" value={divCount} onChange={(e) => setDivCount(e.target.value)} className="w-14 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100" />
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devAddDivision', country: playerCountry, nation: targetNation, templateId, count: Math.max(1, Number(divCount) || 1) },
                'تمت إضافة الفرق',
              )
            }
            className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-200 disabled:opacity-40"
          >
            إضافة فرق
          </button>
        </div>
        <div className="flex gap-1">
          <select value={equipType} onChange={(e) => setEquipType(e.target.value as EquipmentType)} className="min-w-0 flex-1 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100">
            {EQUIP_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <input type="number" value={equipAmt} onChange={(e) => setEquipAmt(e.target.value)} className="w-16 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100" />
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devAddEquipment', country: playerCountry, nation: targetNation, equipmentType: equipType, amount: Number(equipAmt) || 100 },
                'تمت إضافة العتاد',
              )
            }
            className="rounded border border-sky-400/50 bg-sky-500/20 px-2 py-1 text-[11px] font-bold text-sky-200 disabled:opacity-40"
          >
            عتاد
          </button>
        </div>
        <div className="flex gap-1">
          <select value={seaZone} onChange={(e) => setSeaZone(e.target.value as SeaZoneId)} className="min-w-0 flex-1 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100">
            {SEA_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
          </select>
          <input type="number" value={shipCount} onChange={(e) => setShipCount(e.target.value)} className="w-14 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100" />
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devAddShips', country: playerCountry, nation: targetNation, seaZoneId: seaZone, count: Math.max(1, Number(shipCount) || 1) },
                'تمت إضافة السفن',
              )
            }
            className="rounded border border-blue-400/50 bg-blue-500/20 px-2 py-1 text-[11px] font-bold text-blue-200 disabled:opacity-40"
          >
            سفن
          </button>
        </div>
        {selectedDivisionIds.length > 0 && (
          <div className="flex items-center justify-between gap-1 rounded border border-border bg-surface/80 p-1.5 text-[11px]">
            <span className="text-slate-300">الفرقة المحددة #{selectedDivisionIds[0]}</span>
            <div className="flex gap-1">
              <button
                type="button"
                disabled={!devOn}
                onClick={() =>
                  sendCommand(
                    { type: 'devSetDivision', country: playerCountry, divisionId: selectedDivisionIds[0], organization: 100, strength: 100 },
                    'تمت تعبئة الفرقة 100%',
                  )
                }
                className="rounded border border-emerald-500/45 bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-200 disabled:opacity-40"
              >
                تعبئة 100%
              </button>
              <button
                type="button"
                disabled={!devOn}
                onClick={() =>
                  sendCommand(
                    { type: 'devRemoveDivision', country: playerCountry, divisionId: selectedDivisionIds[0] },
                    'تم حذف الفرقة',
                  )
                }
                className="rounded border border-rose-500/45 bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-200 disabled:opacity-40"
              >
                حذف
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. War & Land */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center gap-1.5 font-bold text-slate-100">
          <Swords size={13} className="text-rose-400" />
          <span>{DEV_UI_AR.sections.war}</span>
        </div>
        <select
          value={warEnemy}
          onChange={(e) => {
            const next = Number(e.target.value);
            setWarEnemy(next);
            const zones = getCountryStrategicZones(next);
            setZoneId(zones[0]?.id ?? '');
          }}
          className="w-full rounded border border-border bg-surface px-2 py-1 text-[11px] text-slate-100"
        >
          {COUNTRIES.map((c, idx) => (
            <option key={c.countryId} value={idx}>
              {c.nameAr}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex items-center gap-1 text-[11px] text-slate-300">
            <input type="checkbox" checked={warAllies} onChange={(e) => setWarAllies(e.target.checked)} />
            استدعاء الحلفاء
          </label>
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devStartWar', country: playerCountry, a: playerCountry, b: warEnemy, allies: warAllies },
                'بدأت الحرب',
              )
            }
            className="rounded border border-rose-500/50 bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-200 disabled:opacity-40"
          >
            بدء حرب
          </button>
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devEndWar', country: playerCountry, a: playerCountry, b: warEnemy },
                'أُنهيت الحرب',
              )
            }
            className="rounded border border-emerald-500/50 bg-emerald-500/20 px-2 py-1 text-[11px] font-bold text-emerald-200 disabled:opacity-40"
          >
            إنهاء حرب
          </button>
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand({ type: 'devOpenPeace', country: playerCountry, loser: warEnemy }, 'فُتح مؤتمر السلام')
            }
            className="rounded border border-gold/50 bg-gold/20 px-2 py-1 text-[11px] font-bold text-amber-100 disabled:opacity-40"
          >
            مؤتمر سلام
          </button>
        </div>
        {targetZones.length > 0 && (
          <div className="flex gap-1">
            <select
              value={zoneId || targetZones[0]?.id || ''}
              onChange={(e) => setZoneId(e.target.value)}
              className="min-w-0 flex-1 rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100"
            >
              {targetZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.nameAr}
                </option>
              ))}
            </select>
            <select
              value={zoneMode}
              onChange={(e) => setZoneMode(e.target.value as 'occupied' | 'annexed')}
              className="rounded border border-border bg-surface px-1.5 py-1 text-[11px] text-slate-100"
            >
              <option value="occupied">احتلال</option>
              <option value="annexed">ضم</option>
            </select>
            <button
              type="button"
              disabled={!devOn}
              onClick={() =>
                sendCommand(
                  {
                    type: 'devSetZoneOwner',
                    country: playerCountry,
                    zoneId: zoneId || targetZones[0]!.id,
                    nation: playerCountry,
                    mode: zoneMode,
                  },
                  'تم تحديث ملكية المنطقة',
                )
              }
              className="rounded border border-amber-500/50 bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-200 disabled:opacity-40"
            >
              نقل
            </button>
          </div>
        )}
      </section>

      {/* 5. Decisions & Events */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center gap-1.5 font-bold text-slate-100">
          <Zap size={13} className="text-violet-300" />
          <span>{DEV_UI_AR.sections.events}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['decision', 'إنهاء القرار'],
              ['construction', 'إنهاء البناء'],
              ['training', 'إنهاء التدريب'],
              ['research', 'إنهاء البحث'],
            ] as Array<[DevFinishKind, string]>
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              disabled={!devOn}
              onClick={() =>
                sendCommand({ type: 'devFinish', country: playerCountry, kind }, `تم: ${label}`)
              }
              className="rounded border border-violet-400/45 bg-violet-500/15 px-2 py-1 text-[11px] font-bold text-violet-200 disabled:opacity-40"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <input
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            placeholder="معرّف الحدث أو crisis:unrest"
            dir="ltr"
            className="min-w-0 flex-1 rounded border border-border bg-surface px-2 py-1 font-mono text-[11px] text-slate-100"
          />
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand({ type: 'devFireEvent', country: playerCountry, eventId: eventId.trim() }, 'تم إطلاق الحدث')
            }
            className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[11px] font-bold text-amber-100 disabled:opacity-40"
          >
            إطلاق
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {CRISES.map((c) => (
            <button
              key={c}
              type="button"
              disabled={!devOn}
              onClick={() =>
                sendCommand({ type: 'devFireEvent', country: playerCountry, eventId: `crisis:${c}` }, `أزمة: ${c}`)
              }
              className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-slate-300 hover:border-rose-400/60 disabled:opacity-40"
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* 6. Reveal & AI Insight */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-bold text-slate-100">
            <Eye size={13} className="text-cyan-300" />
            <span>{DEV_UI_AR.sections.reveal}</span>
          </span>
          <button
            type="button"
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devReveal', country: playerCountry, on: !revealOn },
                !revealOn ? 'تم كشف الخريطة' : 'تمت إعادة الضباب',
              )
            }
            className={`rounded border px-2 py-0.5 text-[11px] font-bold disabled:opacity-40 ${
              revealOn
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                : 'border-border bg-surface text-slate-300'
            }`}
          >
            {revealOn ? 'الضباب مكشوف' : 'كشف الضباب'}
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-300">{PANELS_AR.dev.ignoreDates}</span>
          <button
            type="button"
            role="switch"
            aria-checked={ignoreDates}
            disabled={!devOn}
            onClick={() =>
              sendCommand(
                { type: 'devIgnoreTreeDates', country: playerCountry, on: !ignoreDates },
                ignoreDates ? PANELS_AR.dev.datesBack : PANELS_AR.dev.datesIgnored,
              )
            }
            className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-bold disabled:opacity-40 ${
              ignoreDates
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                : 'border-border bg-surface text-slate-300'
            }`}
          >
            {ignoreDates ? PANELS_AR.on : PANELS_AR.off}
          </button>
        </div>
        {selectedDetail?.aiInsight && (
          <div className="space-y-1.5 rounded-lg border border-cyan-500/35 bg-surface/80 p-2 text-[11px]">
            <div className="font-bold text-cyan-200">
              خطة الذكاء: {selectedDetail.aiInsight.plan.textAr}
            </div>
            {selectedDetail.aiInsight.wars.length > 0 && (
              <div className="space-y-1">
                {selectedDetail.aiInsight.wars.map((w, i) => (
                  <div key={i} className="rounded border border-border/70 bg-panel/70 px-2 py-1 text-slate-300">
                    <span className="font-bold text-slate-100">{COUNTRIES[w.target]?.nameAr}</span>:{' '}
                    <Bidi>فرصة {Math.round(w.winChance * 100)}% · صافي {w.net.toFixed(1)}%</Bidi> — {w.reasonAr}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 7. Ready Scenarios */}
      <section className="space-y-2 rounded-xl border border-border bg-panel/75 p-2.5">
        <div className="flex items-center gap-1.5 font-bold text-slate-100">
          <Sparkles size={13} className="text-gold" />
          <span>{DEV_UI_AR.sections.scenarios}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {DEV_SCENARIO_IDS.map((id: DevScenarioId) => (
            <button
              key={id}
              type="button"
              disabled={!devOn}
              onClick={() =>
                sendCommand(
                  { type: 'devLoadScenario', country: playerCountry, scenarioId: id },
                  `تم تحميل سيناريو: ${DEV_UI_AR.scenarios[id] ?? id}`,
                )
              }
              className="flex items-center justify-between gap-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-right text-[11px] font-bold text-slate-200 transition hover:border-gold/65 disabled:opacity-40"
            >
              <span className="truncate">{DEV_UI_AR.scenarios[id] ?? id}</span>
              <Play size={11} className="shrink-0 text-gold" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
