import { useRef } from 'react';
import {
  Activity,
  Download,
  GitBranch,
  Globe,
  Landmark,
  Pause,
  Play,
  Save,
  Shield,
  StepForward,
  Trophy,
  Upload,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatSimDateAr, UI_AR } from '../i18n/ar';
import type { SimSpeed } from '../worker/protocol';
import { downloadSaveJson, listSaveSlots, loadFromSlot, parseSaveFile, saveToSlot } from './saveLoad';
import { useSimStore } from './store';

const SPEED_OPTIONS: Array<Exclude<SimSpeed, 0>> = [1, 2, 3, 4, 5];

export function TopBar() {
  const day = useSimStore((s) => s.day);
  const paused = useSimStore((s) => s.paused);
  const speed = useSimStore((s) => s.speed);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const victory = useSimStore((s) => s.victory);
  const focusTreeOpen = useSimStore((s) => s.focusTreeOpen);
  const unscOpen = useSimStore((s) => s.unscOpen);
  const unscActiveMeasures = useSimStore((s) => s.unscActiveMeasures);
  const causalityOpen = useSimStore((s) => s.causalityOpen);
  const saveMenuOpen = useSimStore((s) => s.saveMenuOpen);

  const togglePause = useSimStore((s) => s.togglePause);
  const setSpeed = useSimStore((s) => s.setSpeed);
  const stepDay = useSimStore((s) => s.stepDay);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const setUnscOpen = useSimStore((s) => s.setUnscOpen);
  const setCausalityOpen = useSimStore((s) => s.setCausalityOpen);
  const setSaveMenuOpen = useSimStore((s) => s.setSaveMenuOpen);
  const exportSave = useSimStore((s) => s.exportSave);
  const loadSave = useSimStore((s) => s.loadSave);
  const showToast = useSimStore((s) => s.showToast);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const playerDef = COUNTRIES[playerCountry];
  const bestVictoryPct = Math.max(victory.economicPct, victory.regionalPct);
  const activeFocus = playerDetail?.activeFocus;
  const focusPct = activeFocus ? Math.round((activeFocus.daysDone / activeFocus.durationDays) * 100) : 0;

  const slots = saveMenuOpen ? listSaveSlots() : [];

  const handleSlotSave = async (slot: number) => {
    try {
      const data = await exportSave();
      saveToSlot(slot, data);
      showToast(`تم الحفظ في الخانة ${slot}`);
      setSaveMenuOpen(false);
    } catch {
      showToast('تعذر حفظ اللعبة');
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await exportSave();
      downloadSaveJson(data);
      showToast('تم تصدير ملف الحفظ JSON');
      setSaveMenuOpen(false);
    } catch {
      showToast('تعذر تصدير ملف الحفظ');
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const save = await parseSaveFile(file);
      loadSave(save);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل قراءة ملف الحفظ');
    }
  };

  return (
    <header className="fixed top-3 right-3 left-3 z-30 flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-[#0b1120]/90 px-3 py-1.5 shadow-2xl backdrop-blur-md sm:px-4">
      {/* Brand + Player Country Quick Button */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/12 text-amber-300">
          <Shield size={17} />
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight text-slate-100">{UI_AR.title}</h1>
          <p className="hidden text-[10px] text-slate-400 sm:block">2000 – 2040 · غرفة العمليات</p>
        </div>

        {playerDef && (
          <button
            type="button"
            onClick={() => selectCountry(playerCountry)}
            className="mr-1 flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20"
            title="عرض لوحة دولتك"
          >
            <span>{playerDef.nameAr}</span>
          </button>
        )}
      </div>

      {/* Action Buttons: Focus Tree, Causality Lens, Victory Tracker, Save/Load */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFocusTreeOpen(!focusTreeOpen)}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
            focusTreeOpen
              ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
              : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-sky-400/50 hover:text-sky-300'
          }`}
        >
          <Landmark size={14} className="text-sky-400" />
          <span>{UI_AR.focusTree}</span>
          {activeFocus ? (
            <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] text-sky-200">{focusPct}%</span>
          ) : (
            <span className="h-2 w-2 rounded-full bg-amber-400" title="لا يوجد قرار نشط" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setUnscOpen(!unscOpen)}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
            unscOpen
              ? 'border-indigo-400/70 bg-indigo-500/20 text-indigo-200'
              : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-indigo-400/50 hover:text-indigo-300'
          }`}
        >
          <Globe size={14} className="text-indigo-400" />
          <span className="hidden md:inline">{UI_AR.unscCouncil}</span>
          {unscActiveMeasures.length > 0 && (
            <span className="rounded bg-indigo-500/25 px-1.5 py-0.5 text-[10px] text-indigo-200">
              {unscActiveMeasures.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setCausalityOpen(!causalityOpen)}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
            causalityOpen
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300'
          }`}
        >
          <GitBranch size={14} className="text-cyan-400" />
          <span className="hidden sm:inline">{UI_AR.whyHappened}</span>
        </button>

        {/* Victory Tracker Pill */}
        <div
          className="hidden items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/85 px-2.5 py-1.5 text-xs xl:flex"
          title={`الهيمنة الاقتصادية: ${victory.economicPct}% | القوة الإقليمية: ${victory.regionalPct}%`}
        >
          <Trophy size={14} className={victory.achieved ? 'text-amber-300' : 'text-emerald-400'} />
          <span className="text-[11px] text-slate-300">النصر:</span>
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-l from-amber-400 to-emerald-400 transition-all"
              style={{ width: `${Math.min(100, bestVictoryPct)}%` }}
            />
          </div>
          <span className="text-[11px] font-bold text-emerald-300">{bestVictoryPct}%</span>
        </div>

        {/* Save / Load Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setSaveMenuOpen(!saveMenuOpen)}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              saveMenuOpen
                ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-emerald-400/50'
            }`}
          >
            <Save size={14} className="text-emerald-400" />
            <span className="hidden md:inline">{UI_AR.saveLoad}</span>
          </button>

          {saveMenuOpen && (
            <div className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-700 bg-[#0b1120]/96 p-3 shadow-2xl backdrop-blur-md">
              <div className="mb-2 text-xs font-bold text-slate-200">خانات الحفظ المحلية</div>
              <div className="space-y-1.5">
                {[1, 2, 3].map((slot, idx) => {
                  const meta = slots[idx];
                  return (
                    <div
                      key={slot}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-200">خانة {slot}</div>
                        <div className="truncate text-[10px] text-slate-400">
                          {meta ? `${meta.countryNameAr} · ${meta.dateAr}` : 'فارغة'}
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => handleSlotSave(slot)}
                          className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          حفظ
                        </button>
                        {meta && (
                          <button
                            type="button"
                            onClick={() => {
                              const s = loadFromSlot(slot);
                              if (s) loadSave(s);
                            }}
                            className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-300 hover:bg-sky-500/25"
                          >
                            تحميل
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 flex gap-1.5 border-t border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-400/50"
                >
                  <Download size={13} />
                  <span>تصدير JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-400/50"
                >
                  <Upload size={13} />
                  <span>استيراد JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportJson}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Clock & Speed Controls */}
      <div className="flex items-center gap-1.5">
        <div className="flex min-w-[126px] items-center justify-center gap-2 rounded-lg border border-slate-700/60 bg-slate-900/90 px-2.5 py-1.5 text-xs font-bold text-slate-100">
          <Activity size={13} className={paused ? 'text-slate-500' : 'text-emerald-400'} />
          <span>{formatSimDateAr(day)}</span>
        </div>

        <button
          type="button"
          onClick={togglePause}
          title={paused ? UI_AR.play : UI_AR.pause}
          aria-label={paused ? UI_AR.play : UI_AR.pause}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
            paused
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
          }`}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>

        <button
          type="button"
          onClick={stepDay}
          title={UI_AR.stepDay}
          aria-label={UI_AR.stepDay}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-200 transition hover:border-sky-400/50 hover:text-sky-300"
        >
          <StepForward size={15} />
        </button>

        <div
          className="flex overflow-hidden rounded-lg border border-slate-700 bg-slate-900/90"
          role="group"
          aria-label="سرعة المحاكاة"
        >
          {SPEED_OPTIONS.map((s) => {
            const active = !paused && speed === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`border-l border-slate-700/80 px-2 py-1.5 text-[11px] font-bold transition last:border-l-0 ${
                  active
                    ? 'bg-sky-500/25 text-sky-300'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {s}x
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
