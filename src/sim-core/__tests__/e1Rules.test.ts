import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { LAND_ADJACENCY, SEA_LINKS } from '../../data/adjacency';
import { getZoneTiles } from '../../data/tiles';
import { NATION_TREES } from '../../data/trees';
import { endWar, improveRelations, proposePeace, startWar } from '../actions';
import { checkExtremeOilShock } from '../blocs';
import { saveDivisionTemplate } from '../divisions';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, stepDay } from '../index';
import { countOccupiedZonesByCountry, ensureZoneOccupation, weeklyOccupationTick } from '../occupation';
import { finalizePeaceConference, occupiedShare, openPeaceConference, submitPeaceDemand } from '../peaceConference';
import { dailyStabilityWarningTick } from '../stabilityWarning';
import { decisionBlock, treeDecision } from '../systems/treeRules';
import { getCountryStrategicZones, getStrategicZoneById, getTileOwner, getZoneOwner } from '../theater';
import { DEFEAT_REASON_LABELS_AR } from '../victory';
import type { WorldState } from '../types';

const c = (id: string) => COUNTRY_INDEX_BY_ID[id];

function world(player = 'SAU'): WorldState {
  const w = createWorld(20261225);
  w.player = c(player);
  w.triggeredNewspaperKeys.push('early_dilemma');
  return w;
}

const news = (w: WorldState) => [w.activeNewspaper, ...w.newspaperQueue].flatMap((n) => (n ? [n] : []));
/** Days from the first of January 2000. */
const dayOf = (iso: string) => Math.round((Date.parse(iso) - Date.parse('2000-01-01')) / 86_400_000);

describe('E1.1 — a training order keeps its own template', () => {
  it('trains the division that was ordered, whatever happens to the template later', () => {
    const w = world();
    const sau = w.player;
    const tpl = w.divisionTemplates[sau][0];
    enqueueCommand(w, { type: 'queueDivisionTraining', country: sau, templateId: tpl.id });
    flushCommands(w);
    const order = w.divisionTrainingQueue[sau].at(-1)!;
    const ordered = tpl.battalions.length + tpl.supportCompanies.length;
    expect(order.template!.battalions).toHaveLength(tpl.battalions.length);
    saveDivisionTemplate(w, sau, { ...tpl, battalions: ['armor'], supportCompanies: [] });
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    copy.divisionTrainingQueue[sau].at(-1)!.daysDone = order.totalDays - 1;
    const before = copy.divisions[sau].length;
    stepDay(copy);
    const fresh = copy.divisions[sau][before];
    expect(fresh.stats.manpowerCost).toBe(order.manpowerCommitted);
    expect(ordered).toBeGreaterThan(1);
  });
});

describe('E1.2 — a strait is never a land border', () => {
  it('keeps every sea pair apart on land and lets it sail', () => {
    const w = world();
    for (const [a, b] of SEA_LINKS) {
      if (LAND_ADJACENCY[a]?.includes(b) || w.index[a] === undefined || w.index[b] === undefined) continue;
      const zones = getCountryStrategicZones(c(a));
      const other = c(b);
      expect(zones.some((z) => z.landNeighbors.some((n) => getStrategicZoneById(n)!.countryIndex === other)), `${a}-${b}`).toBe(false);
      expect(zones.some((z) => z.seaLinks.some((l) => getStrategicZoneById(l.targetZoneId)!.countryIndex === other)), `${a}-${b}`).toBe(true);
    }
  });
});

describe('E1.3 — no spamming of peace offers and friendship', () => {
  it('waits 30 days for the same country and says why', () => {
    const w = world();
    const [sau, egy, jor] = [c('SAU'), c('EGY'), c('JOR')];
    w.politicalPower[sau] = 500;
    expect(improveRelations(w, sau, egy)).toBe(true);
    enqueueCommand(w, { type: 'improveRelations', country: sau, target: egy });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('30 يومًا');
    expect(improveRelations(w, sau, jor)).toBe(true);
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(hashWorld(copy)).toBe(hashWorld(w));
    copy.day += 29;
    expect(improveRelations(copy, sau, egy)).toBe(false);
    copy.day += 1;
    expect(improveRelations(copy, sau, egy)).toBe(true);
  });

  it('allows one peace offer a month', () => {
    const w = world();
    const [sau, yem] = [c('SAU'), c('YEM')];
    startWar(w, sau, yem);
    w.warWeariness[yem] = 0;
    w.wars[0].front = -60;
    if (proposePeace(w, sau, yem)) throw new Error('the winning side was expected to be refused');
    enqueueCommand(w, { type: 'proposePeace', country: sau, target: yem });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('30 يومًا');
    w.day += 30;
    proposePeace(w, sau, yem);
    expect(w.actionCooldowns[`peace:${sau}:${yem}`]).toBe(w.day + 30);
  });
});

describe('E1.4 — news', () => {
  it('gives a distant war one plain button and a war next door a decision', () => {
    const w = world();
    startWar(w, c('USA'), c('CUB'), [], 0.8, true);
    const far = news(w).find((n) => n.category === 'war')!;
    expect(far.needsDecision).toBe(false);
    expect(far.choices).toHaveLength(1);
    startWar(w, c('USA'), c('IRQ'), [], 0.8, true);
    const near = news(w).filter((n) => n.category === 'war')[1];
    expect(near.needsDecision).toBe(true);
    expect(near.choices.length).toBeGreaterThan(1);
  });

  it('reports an oil shock once, until the price really moves', () => {
    const w = world();
    const shocks = () => w.events.filter((e) => e.kind === 'oil_price_shock').length;
    const at = (price: number) => {
      w.day += 400;
      w.oilPrice = price;
      checkExtremeOilShock(w, null);
    };
    at(50);
    expect(shocks()).toBe(1);
    at(50);
    at(58);
    expect(shocks()).toBe(1);
    at(90);
    expect(shocks()).toBe(2);
    const [first, second] = news(w).filter((n) => n.key.startsWith('oil_spike'));
    expect(second.bodyAr).not.toBe(first.bodyAr);
    expect(second.bodyAr).toContain('$50.0');
    at(16);
    expect(shocks()).toBe(3);
  });

  it('reports the end of the player\'s war and a finished tree decision', () => {
    const w = world();
    const war = startWar(w, c('SAU'), c('YEM'))!;
    endWar(w, war, 'attacker');
    const end = news(w).find((n) => n.key === `war_end_${war.id}`)!;
    expect(end.headlineAr).toContain('انتصرت');
    expect(end.needsDecision).toBe(false);
    enqueueCommand(w, { type: 'startFocus', country: w.player, focusId: 'sau_council' });
    flushCommands(w);
    w.activeFocus[w.player]!.daysDone = 89;
    stepDay(w);
    stepDay(w);
    expect(news(w).some((n) => n.key === 'decision_done_sau_council')).toBe(true);
  });
});

describe('E1.5 — peace', () => {
  it('makes an annexed zone the winner\'s own land at once', () => {
    const w = world();
    const [sau, irq] = [c('SAU'), c('IRQ')];
    const war = startWar(w, sau, irq, [], 0.8, true)!;
    const zones = getCountryStrategicZones(irq);
    for (const z of zones.slice(1)) {
      w.zoneControl[z.id] = sau;
      ensureZoneOccupation(w, z.id);
    }
    const target = zones[1].id;
    w.tileControl[getZoneTiles(target).at(-1)!.id] = irq;
    const conf = openPeaceConference(w, irq, war, sau)!;
    conf.victors[0].remainingWarScore = 999;
    submitPeaceDemand(w, conf.id, sau, { type: 'annexZone', zoneId: target });
    finalizePeaceConference(w, conf.id);
    expect(getZoneOwner(w, target)).toBe(sau);
    for (const t of getZoneTiles(target)) expect(getTileOwner(w, t.id)).toBe(sau);
    weeklyOccupationTick(w);
    expect(w.zoneOccupation[target]).toBeUndefined();
    expect(countOccupiedZonesByCountry(w, sau)).toBe(0);
    // Taken in a later war, it comes back to its new owner, not to the old one.
    w.zoneControl[target] = irq;
    ensureZoneOccupation(w, target);
    expect(w.zoneOccupation[target].originalOwnerIndex).toBe(sau);
  });

  it('counts held tiles by their share of the zone', () => {
    const w = world();
    const [sau, irq] = [c('SAU'), c('IRQ')];
    startWar(w, sau, irq, [], 0.8, true);
    const tiles = getZoneTiles(getCountryStrategicZones(irq)[1].id);
    expect(tiles.length).toBeGreaterThan(1);
    w.tileControl[tiles.at(-1)!.id] = sau;
    expect(occupiedShare(w, irq, sau)).toBeCloseTo(1 / tiles.length);
  });
});

describe('E1.7 — real dates of three Saudi decisions', () => {
  it('refuses each before its date with the date, and opens it on the day', () => {
    const w = world();
    const dates = { sau_vision: '2016-04-25', sau_neom: '2017-10-24', sau_aramco: '2019-12-11' };
    for (const [id, date] of Object.entries(dates)) {
      const node = treeDecision(w, w.player, id)!;
      w.completedFocuses[w.player] = [...(node.requires ?? [])];
      w.day = dayOf(date) - 1;
      expect(decisionBlock(w, w.player, node)).toEqual({ kind: 'early', date });
      enqueueCommand(w, { type: 'startFocus', country: w.player, focusId: id });
      flushCommands(w);
      const [y, m, d] = date.split('-').map(Number);
      expect(w.lastCommandError?.messageAr).toContain(`${d}/${m}/${y}`);
      w.day++;
      expect(decisionBlock(w, w.player, node).kind).toBe('open');
    }
    const dated = Object.values(NATION_TREES).flatMap((t) => t.decisions.filter((d) => d.opensOn).map((d) => d.id));
    expect(dated.sort()).toEqual(Object.keys(dates).sort());
  });
});

describe('E1.8 — stability warning', () => {
  it('warns once, says why, and rearms only above 25', () => {
    const w = world();
    const p = w.player;
    const warnings = () => news(w).filter((n) => n.key.startsWith('stability_warning')).length;
    w.inflation[p] = 40;
    w.stability[p] = 20;
    dailyStabilityWarningTick(w);
    dailyStabilityWarningTick(w);
    expect(warnings()).toBe(1);
    expect(news(w).at(-1)!.bodyAr).toMatch(/التضخم[\s\S]*180/);
    w.stability[p] = 24;
    dailyStabilityWarningTick(w);
    w.day++;
    w.stability[p] = 15;
    dailyStabilityWarningTick(w);
    expect(warnings()).toBe(1);
    w.stability[p] = 26;
    dailyStabilityWarningTick(w);
    w.stability[p] = 15;
    dailyStabilityWarningTick(w);
    expect(warnings()).toBe(2);
  });
});

describe('E1.9 — an AI nation never wins', () => {
  it('keeps the campaign going however strong a rival is', () => {
    const w = world('YEM');
    w.day = 5 * 365 + 20;
    const usa = c('USA');
    w.gdpBillions[usa] = 200_000;
    w.debtToGdp[usa] = 10;
    w.stability[usa] = 95;
    for (let i = 0; i < 32; i++) stepDay(w);
    expect(w.victory.topAiRival?.pct).toBe(100);
    expect(w.victory.outcome).toBe('ongoing');
    expect(DEFEAT_REASON_LABELS_AR.ai_victory).toContain('مؤشر التطور');
  });
});
