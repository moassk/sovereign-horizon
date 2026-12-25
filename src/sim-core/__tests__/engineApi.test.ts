import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getZoneTiles } from '../../data/tiles';
import {
  createDiffTracker,
  createWorld,
  enqueueCommand,
  exportWorldState,
  finalizePeaceConference,
  flushCommands,
  getCountryStrategicZones,
  hashWorld,
  importWorldState,
  newsNeedsDecision,
  openPeaceConference,
  startWar,
  submitPeaceDemand,
  triggerWarNewspaper,
  type NewspaperEvent,
  type PlayerCommand,
} from '../index';

function setup() {
  const w = createWorld(20261224);
  const c = (id: string) => w.index[id];
  w.player = c('SAU');
  return { w, c, detail: () => createDiffTracker().snapshot(w).playerDetail! };
}

describe('E0 — the contract with the UI', () => {
  it('refuses commands whose system is not built yet, with the reason', () => {
    const { w } = setup();
    const country = w.player;
    const commands: PlayerCommand[] = [
      { type: 'setFrontPlan', country, targetCountry: 0, generalIds: [] },
      { type: 'startFrontPlan', country, planId: 1 },
      { type: 'pauseFrontPlan', country, planId: 1 },
      { type: 'deleteFrontPlan', country, planId: 1 },
      { type: 'occupyZone', country, divisionIds: [], zoneId: 'x' },
      { type: 'transportDivisions', country, divisionIds: [], portZoneId: 'x' },
      { type: 'enactGovDecision', country, decisionId: 'x' },
      { type: 'takeLoan', country, amountB: 1 },
      { type: 'repayLoan', country, amountB: 1 },
      { type: 'requestAutonomy', country },
      { type: 'declareIndependence', country },
      { type: 'releaseSubject', country, subject: 0 },
      { type: 'supportIndependence', country, subject: 0 },
      { type: 'startResearch', country, itemId: 'x' },
      { type: 'cancelResearch', country, itemId: 'x' },
    ];
    for (const command of commands) {
      w.lastCommandError = null;
      enqueueCommand(w, command);
      flushCommands(w);
      expect(w.lastCommandError, command.type).toMatchObject({ messageAr: 'قريبًا', countryIndex: country });
    }
  });

  it('asks for a decision only when the news concerns the player and the choices differ', () => {
    const { w, c } = setup();
    const choices = ['a', 'b'].map((id) => ({ id, labelAr: id, descAr: '', effectsSummaryAr: id }));
    const war = (a: string, b: string): Pick<NewspaperEvent, 'category' | 'countryIndex' | 'targetIndex' | 'choices'> => ({
      category: 'war',
      countryIndex: c(a),
      targetIndex: c(b),
      choices,
    });
    w.alliances.fill(0);
    expect(newsNeedsDecision(w, war('SAU', 'IRQ'))).toBe(true);
    expect(newsNeedsDecision(w, war('IRQ', 'IRN'))).toBe(true); // Iraq is a neighbour
    expect(newsNeedsDecision(w, war('CHN', 'JPN'))).toBe(false);
    w.alliances[w.player * w.n + c('JPN')] = 1;
    expect(newsNeedsDecision(w, war('CHN', 'JPN'))).toBe(true);
    const same = choices.map((x) => ({ ...x, effectsSummaryAr: 'واحد' }));
    expect(newsNeedsDecision(w, { ...war('SAU', 'IRQ'), choices: same })).toBe(false);

    triggerWarNewspaper(w, w.player, c('IRQ'), 'نزاع');
    expect(w.activeNewspaper?.needsDecision).toBe(true);
    const old = exportWorldState(w);
    delete old.activeNewspaper!.needsDecision;
    expect(importWorldState(old).activeNewspaper?.needsDecision).toBe(true);
  });

  it('counts the tiles held inside a contested zone', () => {
    const { w, c } = setup();
    const zone = getCountryStrategicZones(c('IRQ')).find((z) => getZoneTiles(z.id).length >= 4)!;
    const tiles = getZoneTiles(zone.id);
    w.tileControl[tiles.find((t) => !t.main)!.id] = w.player;
    const row = () => createDiffTracker().snapshot(w).zoneProgress;
    expect(row()).toEqual([
      { zoneId: zone.id, countryIndex: w.player, heldTiles: 1, totalTiles: tiles.length, cityHeld: false },
    ]);
    w.tileControl[zone.id] = w.player;
    expect(row()[0]).toMatchObject({ heldTiles: 2, cityHeld: true });
  });

  it('lists annexed land apart from occupied land, through a save', () => {
    const { w, c } = setup();
    const [sau, yem] = [c('SAU'), c('YEM')];
    const war = startWar(w, sau, yem, [], 0.8)!;
    const zone = getCountryStrategicZones(yem)[0].id;
    w.zoneControl[zone] = sau;
    const pc = openPeaceConference(w, yem, war, sau)!;
    expect(createDiffTracker().snapshot(w).annexedZones).toEqual({});
    expect(submitPeaceDemand(w, pc.id, sau, { type: 'annexZone', zoneId: zone })).not.toBeNull();
    finalizePeaceConference(w, pc.id);
    expect(createDiffTracker().snapshot(w).annexedZones[zone]).toMatchObject({ owner: sau, from: yem });
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(copy.annexedZones).toEqual(w.annexedZones);
    expect(hashWorld(copy)).toBe(hashWorld(w));
    w.zoneControl[zone] = c('OMN');
    expect(createDiffTracker().snapshot(w).annexedZones).toEqual({});
  });

  it('tells what each division is doing and when it is whole', () => {
    const { w, detail } = setup();
    const [a, b, d] = w.divisions[w.player];
    for (const x of w.divisions[w.player]) {
      x.strength = 100;
      x.organization = x.stats.organization;
    }
    a.organization -= 3;
    b.noRecoveryUntilDay = w.day + 2;
    b.organization -= 3;
    d.targetZoneId = d.zoneId;
    const status = (id: number) => detail().divisionStatus!.find((s) => s.divisionId === id);
    expect(status(a.id)).toMatchObject({ status: 'recovering', daysToFull: 2 });
    expect(status(b.id)).toMatchObject({ status: 'retreating', daysToFull: 5 });
    expect(status(d.id)).toMatchObject({ status: 'moving', daysToFull: 0 });
    expect(status(w.divisions[w.player][3].id)).toMatchObject({ status: 'ready', daysToFull: 0 });
    a.strength = 50;
    w.manpowerPool[w.player] = 0;
    expect(status(a.id)?.daysToFull).toBeNull();
  });

  it('quotes loans and leaves the lists of later systems empty', () => {
    const { detail } = setup();
    const view = detail();
    expect(view.frontPlans).toEqual([]);
    expect(view.govDecisions).toEqual([]);
    expect(view.loanDebtB).toBe(0);
    expect(view.loanQuotes!.every((q) => q.amountB > 0 && !q.available && q.reasonAr === 'قريبًا')).toBe(true);
  });

  it('warns of an internal collapse and counts the days left', () => {
    const { w, detail } = setup();
    w.stability[w.player] = 21;
    expect(detail().stabilityWarning).toEqual({ active: false, daysUnder10: 0, daysLeft: null });
    w.stability[w.player] = 20;
    expect(detail().stabilityWarning).toMatchObject({ active: true, daysLeft: null });
    w.stability[w.player] = 9;
    w.lowStabilityDays[w.player] = 30;
    expect(detail().stabilityWarning).toEqual({ active: true, daysUnder10: 30, daysLeft: 150 });
  });

  it('shows subject states, opening dates and an empty research table', () => {
    const { w, c, detail } = setup();
    w.puppets.push({ id: 1, overlordIndex: c('USA'), puppetIndex: c('IRQ'), startedDay: 5, active: true });
    const [subject] = createDiffTracker().snapshot(w).subjectStates;
    expect(subject).toMatchObject({ subjectIndex: c('IRQ'), overlordIndex: c('USA'), startedDay: 5, autonomy: 20 });
    expect(subject.freedomPaths.map((p) => p.id)).toEqual(['peaceful', 'war', 'overlordFall']);
    expect(Object.values(detail().treeOpensOn!).every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).toBe(true);
    expect(detail().research?.items).toEqual([]);
  });

  it('shows how far the player is on each victory path', () => {
    const { w, detail } = setup();
    const paths = detail().victoryProgress!;
    expect(paths.map((p) => p.path)).toEqual(['economic', 'bloc', 'military']);
    expect(paths[0].conditions[0].value2000).toBeGreaterThan(0);
    for (const p of paths) expect(p.met).toBe(p.conditions.every((c) => c.met));
    expect(w.victory.outcome).toBe('ongoing');
  });

  it('ships city shapes within the size limit, the Gulf included', () => {
    const file = 'public/data/urban_areas.geojson';
    expect(statSync(file).size).toBeLessThanOrEqual(1_500_000);
    const { features } = JSON.parse(readFileSync(file, 'utf8'));
    const inRiyadh = features.filter((f: { geometry: { coordinates: unknown } }) => {
      const [x, y] = (f.geometry.coordinates as unknown[]).flat(Infinity) as number[];
      return Math.abs(x - 46.7) < 0.6 && Math.abs(y - 24.7) < 0.6;
    });
    expect(inRiyadh.length).toBeGreaterThan(0);
  });
});
