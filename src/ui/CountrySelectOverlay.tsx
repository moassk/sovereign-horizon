import { useEffect, useMemo, useState } from 'react';
import { Crown, Flame, FolderOpen, Globe2, History, Play, Settings, Shield, Sparkles } from 'lucide-react';
import { COUNTRIES, COUNTRY_INDEX_BY_ID, getCountryProfile, QUICK_PICK_IDS } from '../data';
import { NATION_TREES } from '../data/trees';
import { formatGdpAr, GEO_REGION_AR, TIER_LABEL_AR, U9_AR, UI_AR, PLAIN_LABEL_AR, countAr } from '../i18n/ar';
import type { SimSpeed } from '../worker/protocol';
import { LeaderPortrait } from './components/LeaderPortrait';
import { hasAnySave, loadLatestSaveWithMeta } from './saveLoad';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

/**
 * Campaign Start Overlay over the live interactive natural-terrain map.
 * Player can click ANY country on the map or use the 9 quick-pick cards,
 * choose Historical (2000–2026+) or Sandbox / Open Chaos mode, and press «ابدأ الحملة».
 */
export function CountrySelectOverlay() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const campaignMode = useSimStore((s) => s.campaignMode);
  const seed = useSimStore((s) => s.seed);
  const ready = useSimStore((s) => s.ready);
  const setPreviewPlayer = useSimStore((s) => s.setPreviewPlayer);
  const setCampaignMode = useSimStore((s) => s.setCampaignMode);
  const setSeed = useSimStore((s) => s.setSeed);
  const setSettingsOpen = useSimStore((s) => s.setSettingsOpen);
  const startCampaign = useSimStore((s) => s.startCampaign);
  const loadSave = useSimStore((s) => s.loadSave);
  const setSpeed = useSimStore((s) => s.setSpeed);

  const [canContinue, setCanContinue] = useState(false);
  useEffect(() => {
    let active = true;
    void hasAnySave().then((has) => {
      if (active) setCanContinue(has);
    });
    return () => {
      active = false;
    };
  }, []);
  const country = COUNTRIES[playerCountry] ?? COUNTRIES[0];
  const profile = useMemo(() => getCountryProfile(country.countryId), [country.countryId]);

  // Nations with their own tree file use it, together with the satellite programmes.
  const tree = NATION_TREES[country.countryId];
  const decisionCount = tree
    ? tree.decisions.length + profile.focusTree.filter((f) => f.id.startsWith('sat_')).length
    : profile.focusTree.length;

  return (
    <div className="pointer-events-none fixed inset-0 z-35 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Banner */}
      <div className="pointer-events-auto mx-auto flex max-w-3xl items-center justify-between gap-4 rounded-2xl border border-sky-400/35 bg-[#0b1120]/90 px-5 py-3 text-center shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
            <Shield size={20} />
          </div>
          <div className="text-right">
            <h1 className="text-lg font-extrabold tracking-tight text-slate-50 sm:text-xl">
              {UI_AR.title} — Sovereign Horizon 2000
            </h1>
            <p className="text-xs text-slate-400">
              1 يناير 2000 · انقر على أي دولة على الخريطة أو اختر من القوى الرئيسية لبدء الحملة
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title="الإعدادات والصوت"
          aria-label="الإعدادات والصوت"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/90 text-slate-300 transition hover:border-sky-400/50 hover:text-sky-200"
        >
          <Settings size={16} />
        </button>
      </div>

      {/* Bottom Campaign Selection Dock */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-5xl flex-col gap-3 rounded-2xl border border-slate-700/80 bg-[#0b1120]/92 p-4 shadow-2xl backdrop-blur-md lg:flex-row">
        {/* Quick-Pick Cards */}
        <div className="flex-1">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-300">
            <span className="flex items-center gap-1.5">
              <Globe2 size={14} className="text-sky-400" />
              اختيار سريع (أو انقر على أي دولة في الخريطة)
            </span>
            <span className="text-[11px] font-normal text-slate-400">{COUNTRIES.length} دولة قابلة للعب</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUICK_PICK_IDS.map((cid) => {
              const idx = COUNTRY_INDEX_BY_ID[cid];
              if (idx === undefined) return null;
              const c = COUNTRIES[idx];
              const active = idx === playerCountry;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setPreviewPlayer(idx)}
                  className={`flex flex-col items-start rounded-xl border px-3 py-2 text-right transition ${
                    active
                      ? 'border-amber-400/80 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                      : 'border-slate-700/70 bg-slate-900/75 hover:border-sky-400/50 hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-bold text-slate-100">{c.nameAr}</span>
                    {cid === 'SAU' && <Sparkles size={12} className="text-amber-300" />}
                  </div>
                  <div className="mt-1 flex w-full items-center justify-between text-[11px] text-slate-400">
                    <span><Bidi>{formatGdpAr(c.gdpBillions)}</Bidi></span>
                    <span><Bidi>استقرار {c.stability}%</Bidi></span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Campaign Mode Selector: Historical 2000-2026+ vs Sandbox / Open Chaos */}
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setCampaignMode('historical')}
              aria-pressed={campaignMode === 'historical'}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-right transition ${
                campaignMode === 'historical'
                  ? 'border-sky-400/75 bg-sky-500/15 text-slate-50'
                  : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              <History size={15} className="mt-0.5 shrink-0 text-sky-300" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold">الحملة التاريخية (2000–2026+)</div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                  توازنات عام 2000، والقادة يتعاقبون في سنواتهم، والأحداث تأتي في تواريخها.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setCampaignMode('sandbox')}
              aria-pressed={campaignMode === 'sandbox'}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-right transition ${
                campaignMode === 'sandbox'
                  ? 'border-fuchsia-400/75 bg-fuchsia-500/15 text-slate-50'
                  : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Flame size={15} className="mt-0.5 shrink-0 text-fuchsia-300" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold">عالم مفتوح بلا سيناريو</div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                  علاقات متقلبة ودول أكثر جرأة.
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Selected Country Dossier + Start Button */}
        <div className="flex w-full flex-col justify-between rounded-xl border border-slate-700/80 bg-slate-900/85 p-3.5 lg:w-[360px]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-50">{country.nameAr}</h2>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                {TIER_LABEL_AR[country.aiTier]}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {GEO_REGION_AR[country.geoRegion]} · {profile.eraTitleAr}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{profile.summaryAr}</p>

            {/* Key 2000 Stats */}
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-1.5 py-1.5">
                <div className="text-[11px] text-slate-400">الناتج 2000</div>
                <div className="text-[11px] font-bold text-sky-300"><Bidi>{formatGdpAr(country.gdpBillions)}</Bidi></div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-1.5 py-1.5">
                <div className="text-[11px] text-slate-400">الدين</div>
                <div className="text-[11px] font-bold text-amber-300"><Bidi>{country.debtToGdp}%</Bidi></div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-1.5 py-1.5">
                <div className="text-[11px] text-slate-400">الاستقرار</div>
                <div className="text-[11px] font-bold text-emerald-300"><Bidi>{country.stability}%</Bidi></div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-1.5 py-1.5">
                <div className="text-[11px] text-slate-400">الطاقة</div>
                <div className="text-[11px] font-bold text-cyan-300"><Bidi>
                  {country.energyBalance > 0 ? `+${country.energyBalance}` : country.energyBalance}
                </Bidi></div>
              </div>
            </div>

            {profile.politicalLeaders[0] && (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-1.5 text-[11px] text-slate-300">
                <LeaderPortrait
                  portraitId={profile.politicalLeaders[0].portraitId ?? profile.politicalLeaders[0].id}
                  nameAr={profile.politicalLeaders[0].nameAr}
                  fallbackStyle={profile.politicalLeaders[0].fallbackStyle ?? 'western_suit'}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 truncate font-bold text-slate-100">
                    <Crown size={11} className="shrink-0 text-amber-300" />
                    <span className="truncate">{profile.politicalLeaders[0].nameAr}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    صناعة {PLAIN_LABEL_AR.level(profile.initialIndustryLevel)} · {countAr(decisionCount, 'قرار واحد', 'قراران', 'قرارات', 'قرارًا', 'قرار')} في شجرتها
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            title="الرقم نفسه مع الدولة نفسها يعيد الحملة نفسها بأحداثها العشوائية؛ غيّره لتجربة مختلفة"
            className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
          >
            <label htmlFor="campaign-seed-input" className="text-slate-400">
              رقم الحملة:
            </label>
            <input
              id="campaign-seed-input"
              type="number"
              min={1}
              max={2147483647}
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              dir="ltr"
              className="w-28 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-center font-mono text-[11px] font-bold text-sky-300 outline-none focus:border-sky-400"
            />
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              disabled={!ready}
              onClick={() => startCampaign(playerCountry)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-emerald-600 to-sky-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-sky-900/40 transition hover:brightness-110 disabled:opacity-50"
            >
              <Play size={16} />
              <span>{UI_AR.startCampaign}</span>
            </button>

            {canContinue && (
              <button
                type="button"
                title={U9_AR.continueLatestTitle}
                onClick={() => {
                  void loadLatestSaveWithMeta().then((res) => {
                    if (!res) return;
                    loadSave(res.save);
                    const ui = res.ui;
                    if (ui) {
                      if (typeof ui.quickGuideDismissed === 'boolean' && ui.quickGuideDismissed) {
                        useSimStore.getState().dismissQuickGuide();
                      }
                      if (ui.guideProgress) {
                        useSimStore.setState({ guideProgress: ui.guideProgress });
                      }
                      if (ui.speed && ui.speed >= 1 && ui.speed <= 5) {
                        setSpeed(ui.speed as Exclude<SimSpeed, 0>, true);
                      }
                    }
                  });
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-2.5 text-xs font-bold text-slate-200 transition hover:border-sky-400/50 hover:text-sky-300"
              >
                <FolderOpen size={15} />
                <span>متابعة</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
