/** Session E1: rules that did not hold, and wins that came for free. */
import { describe, expect, it } from 'vitest';
import { SEA_LINKS, LAND_ADJACENCY } from '../../data/adjacency';
import { NATION_TREES } from '../../data/trees';
import { getTile, getZoneTiles } from '../../data/tiles';
import { proposePeace, improveRelations, startWar, endWar } from '../actions';
import { weeklyOilPriceSync } from '../blocs';
import { totalCampaignDays } from '../calendar';
import { countOccupiedZonesByCountry, weeklyOccupationTick } from '../occupation';
import { dailyDivisionTrainingTick, computeDivisionStats, queueDivisionTraining, saveDivisionTemplate } from '../divisions';
import { enqueueCommand, flushCommands, isCampaignOver, stepDay } from '../engine';
import { hashWorld } from '../hash';
import { capitulationProgress, finalizePeaceConference, openPeaceConference, submitPeaceDemand } from '../peaceConference';
import { triggerWarNewspaper } from '../pulse';
import { exportWorldState, importWorldState } from '../serialize';
import { stabilityWarningTick } from '../stabilityWarning';
import { decisionBlock, isoDate, treeDecision } from '../systems/treeRules';
import { captureTile, getCountryStrategicZones, getStrategicZoneGraph, getZoneOwner } from '../theater';
import type { PlayerCommand, WorldState } from '../types';
import { dailyVictoryLossTick } from '../victory';
import { createWorld } from '../world';

function worldAs(id: string): WorldState {
  const w = createWorld(7);
  w.player = w.index[id];
  return w;
}

function order(w: WorldState, cmd: PlayerCommand): string | null {
  w.lastCommandError = null;
  enqueueCommand(w, cmd);
  flushCommands(w);
  return (w.lastCommandError as { messageAr: string } | null)?.messageAr ?? null;
}

const news = (w: WorldState) => [w.activeNewspaper, ...w.newspaperQueue].filter((n) => n !== null);
const newsNamed = (w: WorldState, prefix: string) => news(w).filter((n) => n.key.startsWith(prefix));

describe('E1.1 training keeps the template it was ordered with', () => {
  it('ignores a template edited during training, also after a save', () => {
    let w = worldAs('SAU');
    const c = w.player;
    const tpl = w.divisionTemplates[c].find((t) => queueDivisionTraining(w, c, t.id))!;
    const promised = computeDivisionStats(tpl, w.customTankStats[c], w.industryLevel[c]);
    expect(saveDivisionTemplate(w, c, { ...tpl, battalions: ['infantry'], supportCompanies: [] })).not.toBeNull();
    w = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    const before = w.divisions[c].length;
    for (let i = 0; i < 400 && w.divisions[c].length === before; i++) dailyDivisionTrainingTick(w);
    expect(w.divisions[c].at(-1)!.stats.totalBattalions).toBe(promised.totalBattalions);
    expect(promised.totalBattalions).toBeGreaterThan(1);
  });
});

describe('E1.2 a sea crossing is not a land border', () => {
  it('joins no zones or tiles of a sea pair by land, and leaves a ship link', () => {
    const { byCountry, byId } = getStrategicZoneGraph();
    const w = createWorld(1);
    for (const [a, b] of SEA_LINKS) {
      expect(LAND_ADJACENCY[a]?.includes(b) ?? false, `${a}-${b}`).toBe(false);
      const [mine, theirs] = [byCountry[w.index[a]], byCountry[w.index[b]]];
      expect(mine.flatMap((z) => z.landNeighbors).filter((id) => byId.get(id)!.countryId === b), `${a}-${b}`).toEqual([]);
      for (const z of mine) {
        for (const t of getZoneTiles(z.id)) {
          expect(t.neighbors.filter((n) => byId.get(getTile(n)!.zoneId)!.countryId === b)).toEqual([]);
        }
      }
      expect(mine.some((z) => z.seaLinks.some((l) => theirs.some((t) => t.id === l.targetZoneId))), `${a}-${b}`).toBe(true);
      expect(w.adjacency[w.index[a]]).toContain(w.index[b]);
    }
  });

  it('keeps Moscow away from Chicago', () => {
    const { byId } = getStrategicZoneGraph();
    expect(byId.get('RUS_moscow')!.landNeighbors).not.toContain('USA_midwest');
    expect(byId.get('RUS_vladivostok')!.seaLinks.some((l) => l.targetZoneId.startsWith('USA_'))).toBe(true);
  });
});

describe('E1.3 approaches to one country must wait 30 days', () => {
  it('refuses a second friendly visit with the days left, but not to another country', () => {
    const w = worldAs('SAU');
    w.politicalPower[w.player] = 1000;
    const visit = (target: string) => order(w, { type: 'improveRelations', country: w.player, target: w.index[target] });
    expect(visit('EGY')).toBeNull();
    const after = w.relations[w.player * w.n + w.index['EGY']];
    expect(visit('EGY')).toContain('30 يومًا');
    expect(w.relations[w.player * w.n + w.index['EGY']]).toBe(after);
    expect(visit('JOR')).toBeNull();
    w.day += 30;
    expect(visit('EGY')).toBeNull();
  });

  it('refuses a second peace offer, also after loading', () => {
    let w = worldAs('SAU');
    const yem = w.index['YEM'];
    startWar(w, w.player, yem, [], 0.8, true)!;
    for (let i = 0; i < 40 && w.wars.length > 0; i++) {
      w.rng.s = i;
      w.approaches = {};
      proposePeace(w, w.player, yem);
    }
    startWar(w, w.player, yem, [], 0.8, true);
    w.approaches = {};
    w.rng.s = 3;
    const first = order(w, { type: 'proposePeace', country: w.player, target: yem });
    if (first === null) startWar(w, w.player, yem, [], 0.8, true);
    w = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(order(w, { type: 'proposePeace', country: w.player, target: yem })).toContain('انتظر');
  });

  it('holds for AI nations too', () => {
    const w = createWorld(3);
    const [a, b] = [w.index['EGY'], w.index['JOR']];
    expect(improveRelations(w, a, b)).toBe(true);
    expect(improveRelations(w, a, b)).toBe(false);
  });
});

describe('E1.4 news', () => {
  it('gives a distant war one plain button and a neighbour at war a real choice', () => {
    const w = worldAs('SAU');
    w.triggeredNewspaperKeys.push('early_dilemma');
    triggerWarNewspaper(w, w.index['CHN'], w.index['VNM'], 'اختبار');
    triggerWarNewspaper(w, w.index['USA'], w.index['IRQ'], 'اختبار');
    const [far, near] = newsNamed(w, 'war_');
    expect(far.needsDecision).toBe(false);
    expect(far.choices.map((c) => c.labelAr)).toEqual(['علمنا']);
    expect(near.needsDecision).toBe(true);
    expect(near.choices.length).toBe(2);
  });

  it('tells of an oil shock once, with the price and the reason, and of a new one with other words', () => {
    const w = worldAs('JPN');
    const at = (price: number, days: number) => {
      w.day += days;
      w.oilPrice = price;
      w.market.price[0] = price;
      weeklyOilPriceSync(w);
    };
    at(28, 7);
    for (let i = 0; i < 300; i++) at(60, 7);
    expect(newsNamed(w, 'oil_')).toHaveLength(1);
    for (let i = 0; i < 60; i++) at(28, 7);
    at(80, 7);
    const shocks = newsNamed(w, 'oil_');
    expect(shocks).toHaveLength(2);
    expect(shocks[0].headlineAr).not.toBe(shocks[1].headlineAr);
    expect(shocks[0].bodyAr).toContain(shocks[0].subheadlineAr);
  });

  it('reports the end of a war the player fought, however it ended, and no other', () => {
    const w = worldAs('SAU');
    const mine = startWar(w, w.player, w.index['YEM'], [], 0.8, true)!;
    const other = startWar(w, w.index['IND'], w.index['PAK'], [], 0.8, true)!;
    endWar(w, other, 'attacker');
    expect(newsNamed(w, 'war_end_')).toHaveLength(0);
    endWar(w, mine, 'peace');
    expect(newsNamed(w, 'war_end_')).toHaveLength(1);
    expect(newsNamed(w, 'war_end_')[0].needsDecision).toBe(false);
  });

  it('reports a finished tree decision of the player', () => {
    const w = worldAs('SAU');
    expect(order(w, { type: 'startFocus', country: w.player, focusId: 'sau_council' })).toBeNull();
    w.activeFocus[w.player]!.daysDone = 5000;
    stepDay(w);
    const [notice] = newsNamed(w, 'decision_done_sau_council');
    expect(notice.needsDecision).toBe(false);
    expect(notice.headlineAr).toContain('المجلس الاقتصادي الأعلى');
  });
});

describe('E1.5 land signed away is the winner\'s own', () => {
  function annexFirstBorderZone() {
    const w = worldAs('SAU');
    const [sau, yem] = [w.player, w.index['YEM']];
    const zones = getCountryStrategicZones(yem);
    const war = startWar(w, sau, yem, [], 0.8, true)!;
    for (const z of zones) for (const t of getZoneTiles(z.id)) captureTile(w, t.id, sau);
    weeklyOccupationTick(w);
    expect(w.zoneOccupation[zones[1].id].resistance).toBeGreaterThan(0);
    w.resourceBaseProd[yem * 5] = 20;
    const conf = openPeaceConference(w, yem, war, sau)!;
    expect(submitPeaceDemand(w, conf.id, sau, { type: 'annexZone', zoneId: zones[1].id })).not.toBeNull();
    finalizePeaceConference(w, conf.id);
    return { w, sau, yem, zoneId: zones[1].id, zones };
  }

  it('clears the occupation, the tiles and the resistance, and counts for no occupation cost', () => {
    const { w, sau, yem, zoneId } = annexFirstBorderZone();
    weeklyOccupationTick(w);
    expect(getZoneOwner(w, zoneId)).toBe(sau);
    expect(w.zoneOccupation[zoneId]).toBeUndefined();
    expect(getZoneTiles(zoneId).filter((t) => t.id in w.tileControl)).toEqual([]);
    expect(countOccupiedZonesByCountry(w, sau)).toBe(0);
    expect(w.resourceBaseProd[yem * 5]).toBe(10);
  });

  it('no longer counts as lost land of the old owner, and comes back only by a treaty', () => {
    const { w, sau, yem, zoneId } = annexFirstBorderZone();
    expect(capitulationProgress(w, yem)).toBe(0);
    const war = startWar(w, yem, sau, [], 0.8, true)!;
    for (const t of getZoneTiles(zoneId)) captureTile(w, t.id, yem);
    expect(getZoneOwner(w, zoneId)).toBe(yem);
    expect(countOccupiedZonesByCountry(w, yem)).toBe(1);
    const conf = openPeaceConference(w, sau, war, yem)!;
    finalizePeaceConference(w, conf.id);
    expect(getZoneOwner(w, zoneId)).toBe(conf.demands.some((d) => d.zoneId === zoneId) ? yem : sau);
    expect(zoneId in w.annexedZones).toBe(!conf.demands.some((d) => d.zoneId === zoneId));
  });

  it('counts part of a zone for the war score', () => {
    const score = (tiles: number) => {
      const w = createWorld(5);
      const [sau, yem] = [w.index['SAU'], w.index['YEM']];
      const war = startWar(w, sau, yem, [], 0.8, true)!;
      const [capital, frontier] = getCountryStrategicZones(yem);
      for (const z of [capital]) for (const t of getZoneTiles(z.id)) captureTile(w, t.id, sau);
      war.contributions![sau].battlesWon = 5;
      const small = getZoneTiles(frontier.id).filter((t) => !t.main);
      for (const t of small.slice(0, tiles)) captureTile(w, t.id, sau);
      return openPeaceConference(w, yem, war, sau)!.victors[0].totalWarScore;
    };
    expect(score(1)).toBeGreaterThan(score(0));
  });
});

describe('E1.7 dated decisions', () => {
  it('refuses Vision 2030 before its date, with the date, and opens it then', () => {
    const w = worldAs('SAU');
    const c = w.player;
    w.completedFocuses[c].push(...NATION_TREES.SAU.decisions.map((d) => d.id).filter((id) => id !== 'sau_vision'));
    const reason = order(w, { type: 'startFocus', country: c, focusId: 'sau_vision' });
    expect(reason).toContain('2016-04-25');
    while (isoDate(w.day) < '2016-04-25') w.day++;
    expect(order(w, { type: 'startFocus', country: c, focusId: 'sau_vision' })).toBeNull();
  });

  it('leaves every decision of every tree reachable before 2040', () => {
    for (const tree of Object.values(NATION_TREES)) {
      const done = new Map<string, number>();
      const w = createWorld(1);
      const dayOf = (iso: string | undefined) => {
        let d = 0;
        while (iso && isoDate(d) < iso) d++;
        return d;
      };
      const reach = (id: string): number => {
        if (done.has(id)) return done.get(id)!;
        const node = treeDecision(w, w.index[tree.nation], id)!;
        const all = Math.max(0, ...(node.requires ?? []).map(reach));
        const any = node.requiresAny?.length ? Math.min(...node.requiresAny.map(reach)) : 0;
        const start = Math.max(all, any, dayOf(node.opens), dayOf(node.opensOn));
        if (node.closes) expect(start, id).toBeLessThanOrEqual(dayOf(node.closes));
        done.set(id, start + node.days);
        return start + node.days;
      };
      for (const d of tree.decisions) expect(reach(d.id), d.id).toBeLessThan(totalCampaignDays());
    }
    const w = worldAs('SAU');
    expect(decisionBlock(w, w.player, treeDecision(w, w.player, 'sau_council')!).kind).toBe('open');
  });
});

describe('E1.8 the stability warning', () => {
  it('comes once at 20, names the causes and the rule, and again only after 25 was passed', () => {
    let w = worldAs('EGY');
    const p = w.player;
    const at = (stability: number) => {
      w.stability[p] = stability;
      stabilityWarningTick(w);
      return newsNamed(w, 'stability_warning').length;
    };
    w.inflation[p] = 60;
    expect(at(21)).toBe(0);
    expect(at(20)).toBe(1);
    expect(newsNamed(w, 'stability_warning')[0].bodyAr).toContain('180');
    expect(newsNamed(w, 'stability_warning')[0].bodyAr).toContain('التضخم');
    expect(at(12)).toBe(1);
    expect(at(24)).toBe(1);
    w = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(at(18)).toBe(1);
    expect(at(26)).toBe(1);
    expect(at(19)).toBe(2);
  });
});

describe('E1.9 an AI nation never ends the campaign', () => {
  it('goes on when a great power meets every path', () => {
    const w = worldAs('EGY');
    const usa = w.index['USA'];
    w.day = 6 * 365;
    w.gdpBillions[usa] *= 40;
    w.debtToGdp[usa] = 10;
    w.stability[usa] = 95;
    for (let i = 0; i < 70; i++) stepDay(w);
    expect(w.victory.topAiRival!.pct).toBe(100);
    expect(w.victory.outcome).toBe('ongoing');
    expect(isCampaignOver(w)).toBe(false);
  });

  it('remembers the fall of a core nation\'s capital', () => {
    const w = worldAs('SAU');
    const iraq = w.index['IRQ'];
    w.zoneControl[getCountryStrategicZones(iraq)[0].id] = w.index['USA'];
    dailyVictoryLossTick(w);
    expect(w.capitalLost[iraq]).toBe(1);
  });
});

it('keeps the new fields through a save', () => {
  const w = worldAs('SAU');
  w.politicalPower[w.player] = 500;
  order(w, { type: 'improveRelations', country: w.player, target: w.index['EGY'] });
  w.stabilityWarned = true;
  w.lastOilNewsPrice = 33;
  expect(hashWorld(importWorldState(JSON.parse(JSON.stringify(exportWorldState(w)))))).toBe(hashWorld(w));
});
