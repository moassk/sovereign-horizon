import { Swords, X } from 'lucide-react';
import { TankMapIcon } from '../assets/units/TankSvg';
import { BATTLE_AR, countryNameAr, daysAr, formatSimDateAr, U6_AR, U9_AR, UI_AR } from '../i18n/ar';
import { getStrategicZoneById, type CeasefireOffer, type ZoneProgressView } from '../sim-core';
import type { WarReport, WarSideReport } from '../sim-core/warReport';
import { formatRange } from './IntelSection';
import { OccupationPanel } from './OccupationPanel';
import { PANELS_AR } from '../i18n/panelsAr';
import { useWarSummary } from './WarSummaryWindow';
import { useWarWindow } from './WarWindow';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

const hasNonZero = (sides: readonly WarSideReport[], pick: (s: WarSideReport) => readonly number[] | undefined) =>
  sides.some((s) => {
    const r = pick(s);
    return Boolean(r && (r[0] > 0 || r[2] > 0));
  });

/** Belligerents' divisions, nearness to surrender, real battle losses, and contested zones ("X من Y قطع"). */
function WarSummary({ report, contested }: { report: WarReport | undefined; contested: ZoneProgressView[] }) {
  if (!report) return null;
  const rows: [string, (side: WarSideReport) => string][] = [
    [BATTLE_AR.divisions, (s) => formatRange(s.divisions)],
    [BATTLE_AR.capitulation, (s) => `${s.capitulationPct}%`],
    [U6_AR.war.killed, (s) => formatRange(s.losses?.killed ?? s.men)],
    ...(hasNonZero(report.sides, (s) => s.losses?.recovered)
      ? ([[U6_AR.war.recovered, (s: WarSideReport) => formatRange(s.losses?.recovered)]] as [string, (side: WarSideReport) => string][])
      : []),
    [U6_AR.war.equipmentLost, (s) => formatRange(s.losses?.equipmentLost ?? s.infantryGear)],
    ...(hasNonZero(report.sides, (s) => s.losses?.equipmentCaptured)
      ? ([[U6_AR.war.equipmentCaptured, (s: WarSideReport) => formatRange(s.losses?.equipmentCaptured)]] as [string, (side: WarSideReport) => string][])
      : []),
    ...(hasNonZero(report.sides, (s) => s.losses?.divisionsDestroyed)
      ? ([[U6_AR.war.divisionsDestroyed, (s: WarSideReport) => formatRange(s.losses?.divisionsDestroyed)]] as [string, (side: WarSideReport) => string][])
      : []),
  ];
  return (
    <div className="mt-1.5 space-y-1.5" dir="rtl">
      <table className="w-full text-[11px]">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-t border-slate-800/70">
              <td className="py-0.5 text-slate-400">{label}</td>
              {report.sides.map((side) => (
                <td key={side.country} className="text-center tabular-nums text-slate-100">
                  <Bidi>{value(side)}</Bidi>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {contested.length > 0 && (
        <div className="border-t border-slate-800/70 pt-1.5">
          <div className="mb-1 text-[11px] font-bold text-amber-200">{U6_AR.war.contestedZones}</div>
          <div className="space-y-1">
            {contested.map((zp) => {
              const zone = getStrategicZoneById(zp.zoneId);
              return (
                <div
                  key={`${zp.zoneId}-${zp.countryIndex}`}
                  className="flex items-center justify-between gap-2 rounded bg-surface/80 px-2 py-0.5 text-[11px]"
                >
                  <span className="truncate text-slate-200">
                    {zone?.nameAr ?? zp.zoneId} ({countryNameAr(zp.countryIndex)})
                  </span>
                  <span className="shrink-0 font-mono font-bold text-amber-300">
                    <Bidi>{U6_AR.war.tilesHeld(zp.heldTiles, zp.totalTiles)}</Bidi>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function CeasefireOfferCard({
  offer,
  onAccept,
  onRefuse,
}: {
  offer: CeasefireOffer;
  onAccept: () => void;
  onRefuse: () => void;
}) {
  return (
    <div className="mt-2 rounded-lg border border-amber-400/60 bg-amber-950/35 p-2 text-[11px]">
      <div className="font-bold text-amber-200">{U9_AR.ceasefireOfferTitle}</div>
      <p className="mt-0.5 text-slate-200">
        {offer.reason === 'max_duration'
          ? U9_AR.ceasefireMaxDuration
          : U9_AR.ceasefireNegotiated}
      </p>
      <p className="mt-0.5 text-rose-300">
        <Bidi>{U9_AR.ceasefireRefuseCost(offer.refusalStabilityCost, offer.refusalTensionCost)}</Bidi>
      </p>
      <div className="mt-1.5 flex gap-1.5">
        <button
          type="button"
          onClick={onAccept}
          className="flex-1 rounded-md border border-emerald-500/50 bg-emerald-500/20 px-2 py-1 font-bold text-emerald-200 hover:bg-emerald-500/35"
        >
          {U9_AR.ceasefireAccept}
        </button>
        <button
          type="button"
          onClick={onRefuse}
          className="flex-1 rounded-md border border-rose-500/50 bg-rose-500/20 px-2 py-1 font-bold text-rose-200 hover:bg-rose-500/35"
        >
          {U9_AR.ceasefireRefuse}
        </button>
      </div>
    </div>
  );
}

export function WarsDrawer() {
  const warsOpen = useSimStore((s) => s.warsOpen);
  const wars = useSimStore((s) => s.wars);
  const reports = useSimStore((s) => s.playerDetail?.warReports);
  const ceasefireOffers = useSimStore((s) => s.playerDetail?.ceasefireOffers) ?? [];
  const playerCountry = useSimStore((s) => s.playerCountry);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const day = useSimStore((s) => s.day);
  const zoneProgress = useSimStore((s) => s.zoneProgress);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setWarsOpen = useSimStore((s) => s.setWarsOpen);

  const openWar = useWarWindow((s) => s.open);
  const openSummary = useWarSummary((s) => s.open);
  const summaries = useSimStore((s) => s.playerDetail?.warSummaries) ?? [];

  if (!warsOpen) return null;

  return (
    <section className="fixed top-[104px] right-3 z-25 flex max-h-[calc(100vh-220px)] w-[320px] flex-col overflow-hidden rounded-xl border border-contested-red/45 bg-surface/95 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
          <Swords size={15} className="text-contested-red" />
          <span>
            {UI_AR.activeWars} (<span className="font-mono tabular-nums">{wars.length}</span>)
          </span>
        </div>
        <button
          type="button"
          onClick={() => setWarsOpen(false)}
          aria-label={UI_AR.close}
          className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-panel text-slate-400 transition duration-150 hover:border-gold/50 hover:text-slate-100"
        >
          <X size={13} />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {wars.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-panel/60 px-3 py-5 text-center text-xs text-slate-400">
            {UI_AR.noActiveWars}
          </div>
        ) : (
          wars.map((w) => {
            const pct = Math.max(0, Math.min(100, ((w.front + 100) / 200) * 100));
            return (
              <div
                key={w.id}
                className="rounded-lg border border-border bg-panel/90 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <button
                    type="button"
                    onClick={() => selectCountry(w.attacker)}
                    className="flex items-center gap-1.5 text-rose-300 hover:underline"
                  >
                    <TankMapIcon color="#fb7185" size={16} />
                    <span>{countryNameAr(w.attacker)}</span>
                  </button>
                  <span className="text-[11px] text-slate-500">ضد</span>
                  <button
                    type="button"
                    onClick={() => selectCountry(w.defender)}
                    className="flex items-center gap-1.5 text-sky-300 hover:underline"
                  >
                    <span>{countryNameAr(w.defender)}</span>
                    <TankMapIcon color="#38bdf8" size={16} />
                  </button>
                </div>

                {/* Frontline Progress Bar */}
                <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-l from-rose-500 to-amber-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-slate-200/70" />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>بدأت: {formatSimDateAr(w.startDay)}</span>
                  <span title={BATTLE_AR.frontHint}>
                    {Math.abs(w.front) < 1 ? (
                      BATTLE_AR.frontEven
                    ) : (
                      <strong className={w.front > 0 ? 'text-rose-300' : 'text-sky-300'}>
                        <Bidi>{BATTLE_AR.frontLead(countryNameAr(w.front > 0 ? w.attacker : w.defender), Math.abs(Math.round(w.front)))}</Bidi>
                      </strong>
                    )}
                  </span>
                </div>
                {w.limitedUntilDay !== undefined && (
                  <p className="mt-1 font-bold text-amber-200">
                    <Bidi>{PANELS_AR.war.limited(daysAr(Math.max(0, w.limitedUntilDay - day)))}</Bidi>
                  </p>
                )}
                <WarSummary
                  report={reports?.find((r) => r.warId === w.id)}
                  contested={zoneProgress.filter(
                    (zp) => zp.countryIndex === w.attacker || zp.countryIndex === w.defender,
                  )}
                />
                {reports?.some((r) => r.warId === w.id) && (
                  <button
                    type="button"
                    onClick={() => openWar(w.id)}
                    className="mt-2 w-full rounded-lg border border-gold/60 bg-gold/15 py-1.5 font-bold text-amber-100 transition duration-150 hover:bg-gold/30"
                  >
                    {PANELS_AR.war.open}
                  </button>
                )}
                {(() => {
                  const offer = ceasefireOffers.find((o) => o.warId === w.id);
                  if (!offer) return null;
                  return (
                    <CeasefireOfferCard
                      offer={offer}
                      onAccept={() =>
                        sendCommand(
                          { type: 'acceptCeasefire', country: playerCountry, warId: offer.warId },
                          U9_AR.ceasefireAccept,
                        )
                      }
                      onRefuse={() =>
                        sendCommand(
                          { type: 'refuseCeasefire', country: playerCountry, warId: offer.warId },
                          U9_AR.ceasefireRefuse,
                        )
                      }
                    />
                  );
                })()}
              </div>
            );
          })
        )}

        <OccupationPanel />

        {summaries.length > 0 && (
          <div className="space-y-1 border-t border-border pt-2.5 text-[11px]">
            <div className="font-bold text-amber-200">{PANELS_AR.war.finished}</div>
            {summaries.map((s) => (
              <button
                key={s.warId}
                type="button"
                onClick={() => openSummary(s.warId)}
                className="flex w-full justify-between gap-2 rounded-md border border-border bg-panel px-2 py-1.5 text-right font-bold text-slate-100 hover:border-gold/60"
              >
                <span className="truncate">{s.resultAr}</span>
                <span className="shrink-0 font-normal text-slate-400">{formatSimDateAr(s.endDay)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
