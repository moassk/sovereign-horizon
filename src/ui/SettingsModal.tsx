import {
  Home,
  Image,
  PauseCircle,
  RotateCcw,
  Settings,
  Sliders,
  Sparkles,
  Terminal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DEV_UI_AR, TREE_AR, MAP_CONTROLS_AR } from '../i18n/ar';
import { GRAPHICS_AR, HUD_AR, SHORTCUTS_AR } from '../i18n/ar';
import { PANELS_AR } from '../i18n/panelsAr';
import { useGraphicsStore } from '../map/WorldMap';
import { playUiSfx } from './audio';
import { useSimStore, type PortraitRenderMode } from './store';
import { Bidi } from '../i18n/numberFormat';

export function SettingsModal() {
  const settingsOpen = useSimStore((s) => s.settingsOpen);
  const setSettingsOpen = useSimStore((s) => s.setSettingsOpen);
  const sfxEnabled = useSimStore((s) => s.sfxEnabled);
  const sfxVolume = useSimStore((s) => s.sfxVolume);
  const autoPauseNewspaper = useSimStore((s) => s.autoPauseNewspaper);
  const portraitMode = useSimStore((s) => s.portraitMode);
  const reducedEffects = useSimStore((s) => s.reducedEffects);
  const legacyMapControls = useSimStore((s) => s.legacyMapControls);
  const mapDragSpeed = useSimStore((s) => s.mapDragSpeed);
  const phase = useSimStore((s) => s.phase);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const devMode = useSimStore((s) => Boolean(s.playerDetail?.dev?.mode));
  const sendCommand = useSimStore((s) => s.sendCommand);
  const victoryEnabled = useSimStore((s) => s.victoryEnabled);
  const setActiveSidePanel = useSimStore((s) => s.setActiveSidePanel);
  const campaignMode = useSimStore((s) => s.campaignMode);
  const seed = useSimStore((s) => s.seed);

  const setSfxEnabled = useSimStore((s) => s.setSfxEnabled);
  const setSfxVolume = useSimStore((s) => s.setSfxVolume);
  const setAutoPauseNewspaper = useSimStore((s) => s.setAutoPauseNewspaper);
  const setPortraitMode = useSimStore((s) => s.setPortraitMode);
  const setReducedEffects = useSimStore((s) => s.setReducedEffects);
  const setLegacyMapControls = useSimStore((s) => s.setLegacyMapControls);
  const setMapDragSpeed = useSimStore((s) => s.setMapDragSpeed);
  const resetSettings = useSimStore((s) => s.resetSettings);
  const setConfirmDialogOpen = useSimStore((s) => s.setConfirmDialogOpen);

  const tier = useGraphicsStore((s) => s.tier);
  const setTier = useGraphicsStore((s) => s.setTier);

  if (!settingsOpen) return null;

  const portraitOptions: Array<{ id: PortraitRenderMode; label: string; desc: string }> = [
    {
      id: 'auto',
      label: 'صور القادة المحلية + رسم بديل تلقائي',
      desc: 'يعرض الصور المحلية المدمجة مع انتقال فوري لرسم بديل ثقافي عند عدم توفر الصورة.',
    },
    {
      id: 'svg_only',
      label: 'الرسم الثقافي المنمّط فقط',
      desc: 'يستخدم الرسوم الخفيفة لكافة القادة بأقل استهلاك للذاكرة.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات غرفة العمليات والصوت"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface text-right shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-panel/90 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/45 bg-gold/15 text-gold">
              <Settings size={18} />
            </div>
            <div>
              <h2 className="font-editorial text-base font-bold text-slate-50">إعدادات غرفة العمليات والصوت</h2>
              <p className="text-[11px] text-slate-400"><Bidi>
                تعمل 100% محلياً دون إنترنت · تُحفظ التفضيلات تلقائياً على جهازك
              </Bidi></p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="إغلاق الإعدادات"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-slate-300 transition duration-150 hover:border-contested-red/60 hover:text-rose-200"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto px-5 py-4">
          {/* Audio Section */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-100">
                {sfxEnabled ? (
                  <Volume2 size={15} className="text-emerald-400" />
                ) : (
                  <VolumeX size={15} className="text-slate-500" />
                )}
                <span>المؤثرات الصوتية (توليد محلي)</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sfxEnabled}
                onClick={() => {
                  const next = !sfxEnabled;
                  setSfxEnabled(next);
                  if (next) playUiSfx('confirm', true, sfxVolume);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  sfxEnabled
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                {sfxEnabled ? 'مفعّل' : 'مكتوم'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
              <label htmlFor="sfx-volume-slider" className="shrink-0 text-[11px] text-slate-300">
                مستوى الصوت
              </label>
              <input
                id="sfx-volume-slider"
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={!sfxEnabled}
                value={sfxVolume}
                onChange={(e) => setSfxVolume(Number(e.target.value))}
                className="h-1.5 min-w-0 flex-1 cursor-pointer accent-sky-400 disabled:opacity-40"
              />
              <span className="w-9 shrink-0 text-left text-[11px] font-extrabold text-sky-300"><Bidi>{sfxVolume}%</Bidi></span>
              <button
                type="button"
                disabled={!sfxEnabled || sfxVolume === 0}
                onClick={() => playUiSfx('alert', true, sfxVolume)}
                className="shrink-0 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-40"
              >
                اختبار الصوت
              </button>
            </div>
          </section>

          {/* Map Controls Setting */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
                  <Sliders size={15} className="text-sky-300" />
                  <span>{MAP_CONTROLS_AR.settingTitle}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{MAP_CONTROLS_AR.settingDesc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={legacyMapControls}
                onClick={() => setLegacyMapControls(!legacyMapControls)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  legacyMapControls
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                }`}
              >
                {legacyMapControls ? MAP_CONTROLS_AR.modeLegacy : MAP_CONTROLS_AR.modeNew}
              </button>
            </div>
            <div className="mt-3 border-t border-slate-800 pt-2.5">
              <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
                <label htmlFor="map-drag-speed-slider" className="shrink-0 text-[11px] font-bold text-slate-200">
                  {MAP_CONTROLS_AR.dragSpeedTitle}
                </label>
                <input
                  id="map-drag-speed-slider"
                  type="range"
                  min={20}
                  max={150}
                  step={5}
                  value={Math.round(mapDragSpeed * 100)}
                  onChange={(e) => setMapDragSpeed(Number(e.target.value) / 100)}
                  className="h-1.5 min-w-0 flex-1 cursor-pointer accent-sky-400"
                />
                <span className="w-10 shrink-0 text-left font-mono text-[11px] font-extrabold text-sky-300">
                  <Bidi>{Math.round(mapDragSpeed * 100)}%</Bidi>
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{MAP_CONTROLS_AR.dragSpeedDesc}</p>
            </div>
          </section>

          {/* Developer Mode (U11) — off by default */}
          <section className="rounded-xl border border-amber-500/35 bg-slate-900/65 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                  <Terminal size={15} className="text-amber-300" />
                  <span>{DEV_UI_AR.settingTitle}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{DEV_UI_AR.settingDesc}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {devMode && phase === 'playing' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      setActiveSidePanel('dev');
                    }}
                    className="rounded-lg border border-gold/60 bg-gold/20 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-gold/35"
                  >
                    {DEV_UI_AR.openPanel}
                  </button>
                )}
                <button
                  type="button"
                  role="switch"
                  aria-checked={devMode}
                  disabled={phase !== 'playing'}
                  onClick={() =>
                    sendCommand(
                      { type: 'setDevMode', country: playerCountry, on: !devMode },
                      !devMode ? 'تم تفعيل وضع المطور' : 'تم إيقاف وضع المطور',
                    )
                  }
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-40 ${
                    devMode
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                  }`}
                >
                  {devMode ? 'مفعّل' : 'معطّل'}
                </button>
              </div>
            </div>
          </section>

          {/* Victory conditions or free play; may change during the campaign */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
                  <Trophy size={15} className="text-gold" />
                  <span>{PANELS_AR.victory.title}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {phase === 'playing' ? PANELS_AR.victory.desc : PANELS_AR.victory.whilePlaying}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={victoryEnabled}
                disabled={phase !== 'playing'}
                onClick={() =>
                  sendCommand(
                    { type: 'setVictoryConditions', country: playerCountry, enabled: !victoryEnabled },
                    victoryEnabled ? PANELS_AR.victory.nowFree : PANELS_AR.victory.nowOn,
                  )
                }
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-40 ${
                  victoryEnabled
                    ? 'border-gold/60 bg-gold/20 text-amber-100'
                    : 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                }`}
              >
                {victoryEnabled ? PANELS_AR.victory.on : PANELS_AR.victory.free}
              </button>
            </div>
          </section>

          {/* Gameplay & Newspaper Auto-Pause */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
                  <PauseCircle size={15} className="text-amber-300" />
                  <span>الإيقاف التلقائي عند صدور «الجريدة العالمية»</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  يوقف الزمن تلقائياً فور وصول خبر عاجل أو فصل أزمة حتى تتخذ قرارك الاستراتيجي بهدوء.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoPauseNewspaper}
                onClick={() => setAutoPauseNewspaper(!autoPauseNewspaper)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  autoPauseNewspaper
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                {autoPauseNewspaper ? 'مفعّل' : 'معطّل'}
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="mb-2 text-xs font-extrabold text-slate-100">{SHORTCUTS_AR.title}</div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              {SHORTCUTS_AR.list.map(([keys, label]) => (
                <div key={keys} className="flex items-center justify-between gap-2">
                  <dt className="text-slate-300">{label}</dt>
                  <dd>
                    <kbd dir="ltr" className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-amber-200">
                      {keys}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <p className="text-[11px] text-slate-400">{TREE_AR.editHint}</p>

          {/* Graphics & Portrait Fallback Behavior */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/65 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
              <Image size={15} className="text-sky-400" />
              <span>الرسوميات وصور القادة</span>
            </div>

            <div className="mb-3 border-b border-slate-800 pb-3">
              <div className="mb-1.5 text-xs font-bold text-slate-100">{GRAPHICS_AR.title}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as const).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={tier === id}
                    onClick={() => setTier(id)}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-bold transition duration-150 ${
                      tier === id
                        ? 'border-gold bg-gold/15 text-amber-100'
                        : 'border-border bg-panel text-slate-300 hover:border-gold/50'
                    }`}
                  >
                    {tier === id ? '✓ ' : ''}
                    {GRAPHICS_AR.tiers[id]}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">{GRAPHICS_AR.hints[tier]}</p>
            </div>

            <div className="space-y-2">
              {portraitOptions.map((opt) => {
                const active = portraitMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPortraitMode(opt.id)}
                    className={`w-full rounded-xl border px-3 py-2 text-right transition ${
                      active
                        ? 'border-sky-400/70 bg-sky-500/15 text-slate-50'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold"><Bidi>{opt.label}</Bidi></div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                  <Sparkles size={14} className="text-cyan-400" />
                  <span>وضع الأداء الخفيف (تقليل المؤثرات البصرية)</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  يخفي خطوط الشبكة الجغرافية ويقلّل الشفافية البصرية لتحسين السلاسة على الأجهزة المتوسطة.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedEffects}
                onClick={() => setReducedEffects(!reducedEffects)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  reducedEffects
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                {reducedEffects ? 'مفعّل' : 'قياسي'}
              </button>
            </div>
          </section>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              setConfirmDialogOpen(true);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-tension-amber/50 bg-tension-amber/10 py-2 text-xs font-bold text-amber-200 transition duration-150 hover:bg-tension-amber/25"
          >
            <Home size={14} />
            {HUD_AR.mainMenu}
          </button>

          {/* Active Campaign Info */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Sliders size={13} className="text-slate-400" />
              <span>
                النمط النشط:{' '}
                <strong className="text-slate-200">
                  {campaignMode === 'sandbox' ? 'عالم مفتوح بلا سيناريو' : 'الحملة التاريخية (2000–2026+)'}
                </strong>
              </span>
            </span>
            <span>
              رقم الحملة: <strong className="font-mono text-sky-300">{seed}</strong>
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/75 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              resetSettings();
              setTier('medium');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
          >
            <RotateCcw size={13} />
            <span>استعادة الافتراضي</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-extrabold text-white transition hover:bg-sky-500"
          >
            حفظ وإغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
