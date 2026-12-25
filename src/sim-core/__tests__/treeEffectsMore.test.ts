import { describe, expect, it } from 'vitest';
import { boundToStayAllied, breakAlliance, endWar, imposeSanctions, startWar } from '../actions';
import { joinWarOrAsk } from '../callToWar';
import { computeSideCombatPower } from '../combat';
import { applyCommands } from '../commands';
import { getPowerEfficiency } from '../construction';
import { computeCashflow } from '../economy';
import { createWorld, runDays } from '../index';
import { BASE_RENT_SLOTS, rentCapacity } from '../leases';
import { exportWorldState, importWorldState } from '../serialize';
import { resolveNewspaperChoice } from '../pulse';
import { coalitionNations } from '../systems/iraq';
import { applyTreeEffects, PENDING_KEYS, scaleEffects } from '../systems/treeEffects';
import { treeEventsDailyTick } from '../systems/treeEvents';
import { isoDate } from '../systems/treeRules';
import type { ActiveBattle, WorldState } from '../types';
import { getCountryStrategicZones } from '../theater';
import { findWar } from '../util';

const setup = () => {
  const w = createWorld(20261225);
  return { w, sau: w.index['SAU'], usa: w.index['USA'], irq: w.index['IRQ'], yem: w.index['YEM'], are: w.index['ARE'] };
};

const order = (w: WorldState, cmd: WorldState['commands'][number]) => {
  w.commands.push(cmd);
  applyCommands(w);
};

const goTo = (w: WorldState, date: string) => {
  while (isoDate(w.day) < date) w.day++;
};

describe('tree effects that used to say "soon"', () => {
  it('leaves only the terror risk waiting', () => {
    expect(PENDING_KEYS.filter((k) => k !== 'terrorRisk')).toEqual([]);
  });

  it('strengthens the defence of the named zone only, and never the attack', () => {
    const { w, sau } = setup();
    const ids = w.divisions[sau].slice(0, 3).map((d) => d.id);
    const power = (zoneId: string, attacking = false) =>
      computeSideCombatPower(w, sau, ids, 'plains', attacking, false, false, 0, 0, { zoneId } as ActiveBattle);
    const south = power('SAU_asir');
    const east = power('SAU_eastern');
    applyTreeEffects(w, sau, { borderDefense: { south: 20 } });
    applyTreeEffects(w, sau, { borderDefense: { YEM: 10 } });
    expect(power('SAU_asir')).toBeCloseTo(south * 1.3, 4);
    expect(power('SAU_eastern')).toBeCloseTo(east, 6);
  });

  it('costs the divisions in the border zone, without a war, and half after the pact with Yemen', () => {
    const lossWith = (factor: number) => {
      const { w, sau, yem } = setup();
      const [there, elsewhere] = w.divisions[sau];
      there.zoneId = 'SAU_asir';
      elsewhere.zoneId = 'SAU_riyadh';
      const before = [there.strength, elsewhere.strength];
      applyTreeEffects(w, sau, scaleEffects({ borderClash: 'YEM' }, factor));
      expect(elsewhere.strength).toBe(before[1]);
      expect(findWar(w, sau, yem)).toBeUndefined();
      return before[0] - there.strength;
    };
    expect(lossWith(1)).toBeCloseTo(12, 1);
    expect(lossWith(0.5)).toBeCloseTo(6, 1);
  });

  it('adds rent slots, and says why a further lease is refused', () => {
    const { w, sau, usa } = setup();
    w.treasury[sau] = 100;
    w.relations[sau * w.n + usa] = w.relations[usa * w.n + sau] = 60;
    for (let i = 0; i < BASE_RENT_SLOTS; i++) expect(rentCapacity(w, sau, usa, 'militaryFactory').ok).toBe(true);
    const refused = rentCapacity(w, sau, usa, 'militaryFactory');
    expect(refused.ok === false && refused.reasonAr).toContain('حد الاستئجار');
    applyTreeEffects(w, sau, { rentSlots: 2 });
    expect(rentCapacity(w, sau, usa, 'militaryFactory').ok).toBe(true);
  });

  it('moves the power grid both ways', () => {
    const { w, sau } = setup();
    const before = getPowerEfficiency(w, sau);
    applyTreeEffects(w, sau, { powerDemand: 20 });
    const strained = getPowerEfficiency(w, sau);
    expect(strained).toBeLessThan(before);
    applyTreeEffects(w, sau, { power: 20 });
    expect(getPowerEfficiency(w, sau)).toBeGreaterThan(strained);
  });

  it('builds faster with a larger workforce', () => {
    const progress = (workforce: number) => {
      const { w, sau } = setup();
      w.buildQueue[sau] = [];
      w.treasury[sau] = 500;
      applyTreeEffects(w, sau, { workforce });
      order(w, { type: 'queueBuilding', country: sau, buildingType: 'civilianFactory' });
      runDays(w, 1);
      return w.buildQueue[sau][0].progress;
    };
    expect(progress(8) / progress(0)).toBeCloseTo(1.08, 2);
  });

  it('softens a swing of the oil price in both directions', () => {
    const swing = (oilDependence: number, price: number) => {
      const { w, sau } = setup();
      const at = (p: number) => {
        w.oilPrice = p;
        return computeCashflow(w, sau).net;
      };
      applyTreeEffects(w, sau, { oilDependence });
      return at(price) - at(28);
    };
    expect(swing(-10, 60)).toBeLessThan(swing(0, 60));
    expect(swing(-10, 60)).toBeGreaterThan(0);
    expect(swing(-10, 16)).toBeGreaterThan(swing(0, 16));
  });

  it('keeps a bound ally whichever side wants out', () => {
    const { w, sau, are } = setup();
    applyTreeEffects(w, sau, { keepAlly: 'ARE' });
    expect(boundToStayAllied(w, sau, are)).toBe(true);
    expect(breakAlliance(w, are, sau)).toBe(false);
    expect(imposeSanctions(w, are, sau)).toBe(false);
    w.player = sau;
    order(w, { type: 'breakAlliance', country: sau, target: are });
    expect(w.lastCommandError?.messageAr).toContain('قرارك');
    expect(w.alliances[sau * w.n + are]).toBe(1);
  });

  it('sends foreign divisions home and ends their guarantee', () => {
    const { w, sau, usa } = setup();
    const guest = w.divisions[usa][0];
    guest.zoneId = 'SAU_eastern';
    delete guest.tileId;
    w.defensiveGuarantees.push({ id: 'g', guarantorIndex: usa, targetIndex: sau, active: true } as never);
    applyTreeEffects(w, sau, { foreignTroopsLeave: 'USA' });
    expect(guest.targetZoneId?.startsWith('USA_')).toBe(true);
    expect(w.defensiveGuarantees.some((g) => g.active && g.targetIndex === sau)).toBe(false);
  });

  it('brings willing Arab states into the war in Yemen, and asks a player among them', () => {
    const run = (playerId: string | null) => {
      const { w, sau, yem } = setup();
      for (const id of ['ARE', 'OMN', 'KWT']) {
        w.relations[sau * w.n + w.index[id]] = w.relations[w.index[id] * w.n + sau] = 95;
        w.alliances[yem * w.n + w.index[id]] = w.alliances[w.index[id] * w.n + yem] = 0;
      }
      w.player = playerId ? w.index[playerId] : -1;
      applyTreeEffects(w, sau, { startWar: 'YEM_houthi', allies: 'arab' });
      expect(findWar(w, sau, yem)).toBeDefined();
      return { w, joined: ['ARE', 'OMN', 'KWT'].filter((id) => findWar(w, w.index[id], yem)) };
    };
    expect(run(null).joined).toEqual(['ARE', 'OMN', 'KWT']);
    const asked = run('ARE');
    expect(asked.joined).toEqual(['OMN', 'KWT']);
    expect([asked.w.activeNewspaper, ...asked.w.newspaperQueue].some((n) => n?.key.startsWith('warcall:'))).toBe(true);
  });

  it('crowns Abdullah on the day of the event, not in January, and once', () => {
    const { w, sau } = setup();
    w.player = -1;
    runDays(w, 365 * 5 + 120);
    expect(isoDate(w.day) < '2005-08-01').toBe(true);
    expect(w.activeLeaderIds[sau]).toBe('sau_king_fahd');
    runDays(w, 150);
    expect(w.activeLeaderIds[sau]).toBe('sau_king_abdullah');
    expect(w.events.filter((e) => e.kind === 'leader_succession' && e.countryIndex === sau).length).toBeLessThanOrEqual(1);
    runDays(w, 200);
    expect(w.activeLeaderIds[sau]).toBe('sau_king_abdullah');
  });
});

describe('the 2003 war and the Saudi choice', () => {
  const invasion = (choice: Record<string, unknown>) => {
    const { w, sau, irq, usa } = setup();
    w.player = sau;
    applyTreeEffects(w, sau, choice as never);
    goTo(w, '2003-03-20');
    treeEventsDailyTick(w);
    expect(findWar(w, usa, irq)).toBeDefined();
    const call = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('warcall:'));
    return { w, sau, irq, usa, call };
  };

  it('asks a player who supported the war, and frees Iraq from the player too when Baghdad falls', () => {
    const { w, sau, irq, call } = invasion({ canJoinWar: 'IRQ' });
    expect(findWar(w, sau, irq)).toBeUndefined();
    expect(call).toBeDefined();
    expect(resolveNewspaperChoice(w, sau, call!.id, call!.choices[0].id)).toBe(true);
    expect(findWar(w, sau, irq)).toBeDefined();
    expect(coalitionNations(w)).toEqual(['USA', 'GBR', 'SAU']);
    for (const z of getCountryStrategicZones(irq)) if (z.id === 'IRQ_baghdad') w.zoneControl[z.id] = sau;
    treeEventsDailyTick(w);
    expect(w.treeState.flags).toContain('iraqRegimeFallen');
    expect(findWar(w, sau, irq)).toBeUndefined();
  });

  it('does not ask one who chose nothing, and keeps a neutral out of it after a save', () => {
    expect(invasion({ stability: 1 }).call).toBeUndefined();
    const { w } = invasion({ neutralIn: 'IRQ' });
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    const [sau, usa, irq] = ['SAU', 'USA', 'IRQ'].map((id) => back.index[id]);
    const call = { member: sau, caller: usa, enemy: irq, reason: 'bloc', intensity: 0.5 } as const;
    expect(joinWarOrAsk(back, call)).toBe(false);
    expect([back.activeNewspaper, ...back.newspaperQueue].some((n) => n?.key.startsWith('warcall:'))).toBe(false);
  });

  it('is neutral in that war only', () => {
    const { w, sau, irq } = setup();
    applyTreeEffects(w, sau, { neutralIn: 'IRQ' });
    const irn = w.index['IRN'];
    const war = startWar(w, irn, irq, [], 0.5, true, { casusBelliType: 'borderDispute' })!;
    w.player = sau;
    joinWarOrAsk(w, { member: sau, caller: irn, enemy: irq, reason: 'ally', intensity: 0.5 });
    expect([w.activeNewspaper, ...w.newspaperQueue].some((n) => n?.key.startsWith('warcall:'))).toBe(true);
    endWar(w, war, 'peace');
  });
});
