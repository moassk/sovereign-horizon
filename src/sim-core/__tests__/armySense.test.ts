/** How an army spreads, answers a build-up, retreats and is cut off (N3.2). */
import { describe, expect, it } from 'vitest';
import { getTile, getZoneTiles } from '../../data/tiles';
import { startWar } from '../actions';
import { aiPeacePosture, aiWarOrders } from '../ai/warAi';
import { armOnGround, dailyTheaterAndCombatTick, RETREAT_LOSS, startOrJoinGroundBattle, TANK_GROUND } from '../combat';
import { afterRetreat, deployTrainedDivision, isDivisionEncircled, isPursued } from '../divisions';
import { createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { divisionTileId, getBorderTiles, getTileOwner } from '../theater';
import type { DivisionUnit, WorldState } from '../types';

function world(): WorldState {
  const w = createWorld(91);
  w.player = -1;
  return w;
}
const at = (w: WorldState, id: string, tile: string, count: number, template = 'infantry_div'): DivisionUnit[] =>
  Array.from({ length: count }, () => Object.assign(deployTrainedDivision(w, w.index[id], template, id, getTile(tile)!.zoneId), { tileId: tile }));
const posts = (w: WorldState, c: number): Map<string, number> => {
  const out = new Map<string, number>();
  for (const d of w.divisions[c]) {
    const post = d.targetZoneId ? (d.path?.at(-1) ?? d.targetZoneId) : divisionTileId(d);
    out.set(post, (out.get(post) ?? 0) + 1);
  }
  return out;
};

describe('the line', () => {
  it('spreads over the border instead of standing in one place', () => {
    const w = world();
    const [irq, sau] = [w.index.IRQ, w.index.SAU];
    w.divisions[irq] = [];
    w.divisions[sau] = [];
    w.relations[irq * w.n + sau] = w.relations[sau * w.n + irq] = -60;
    const border = getBorderTiles(w, irq, sau);
    at(w, 'IRQ', border[0], 12);
    at(w, 'SAU', getBorderTiles(w, sau, irq)[0], 1);
    for (let i = 0; i < 12; i++) aiPeacePosture(w, irq);
    const p = posts(w, irq);
    for (const tile of border) expect(p.get(tile) ?? 0, tile).toBeGreaterThan(0);
    expect(Math.max(...p.values())).toBeLessThanOrEqual(6);
  });

  it('answers a build-up with one that fits, when it has the divisions', () => {
    const w = world();
    const [irq, sau] = [w.index.IRQ, w.index.SAU];
    w.divisions[irq] = [];
    w.divisions[sau] = [];
    startWar(w, sau, irq, [], 0.8, true);
    const border = getBorderTiles(w, irq, sau);
    const threatened = border[0];
    const from = getTile(threatened)!.neighbors.find((n) => getTileOwner(w, n) === sau)!;
    at(w, 'SAU', from, 7);
    at(w, 'IRQ', 'IRQ_mosul', 14);
    for (let i = 0; i < 20; i++) aiWarOrders(w, irq);
    const facing = getTile(from)!.neighbors.filter((t) => border.includes(t)).reduce((s, t) => s + (posts(w, irq).get(t) ?? 0), 0);
    expect(facing).toBeGreaterThanOrEqual(7);
  });

  it('keeps a guard in a capital on the front, and leaves no hostile border empty in peace', () => {
    const w = world();
    const isr = w.index.ISR;
    for (const id of ['SYR', 'EGY', 'JOR']) startWar(w, w.index[id], isr, [], 0.8, true);
    for (let d = 0; d < 40; d++) {
      stepDay(w);
      const home = w.divisions[isr].filter((x) => divisionTileId(x) === 'ISR_capital').length;
      expect(home, `day ${d}`).toBeGreaterThanOrEqual(2);
    }
    const p = world();
    const [irn, irq] = [p.index.IRN, p.index.IRQ];
    p.relations[irn * p.n + irq] = p.relations[irq * p.n + irn] = -60;
    p.divisions[irn] = [];
    at(p, 'IRN', 'IRN_tehran', 14);
    p.relations[irn * p.n + p.index.SAU] = 0;
    for (let i = 0; i < 8; i++) aiPeacePosture(p, irn);
    const held = posts(p, irn);
    expect(getBorderTiles(p, irn, irq).filter((t) => !held.get(t))).toEqual([]);
  });
});

describe('beaten and cut off', () => {
  it('a beaten division leaves men and tanks behind, recovers slowly, and not at all with the enemy on its heels', () => {
    const w = world();
    const [irq, sau] = [w.index.IRQ, w.index.SAU];
    w.divisions[irq] = [];
    w.divisions[sau] = [];
    startWar(w, sau, irq, [], 0.8, true);
    const target = getBorderTiles(w, irq, sau)[0];
    const from = getTile(target)!.neighbors.find((n) => getTileOwner(w, n) === sau)!;
    const [weak] = at(w, 'IRQ', target, 1);
    weak.organization = 12;
    const strong = at(w, 'SAU', from, 4, 'armored_bde');
    for (const d of strong) {
      Object.assign(d, { targetZoneId: getTile(target)!.zoneId, path: [target], moveProgress: 100 });
      startOrJoinGroundBattle(w, d, getTile(target)!.zoneId, irq, false, false, target);
    }
    let before = weak.strength;
    for (let i = 0; i < 20 && weak.retreatedDay === undefined; i++) {
      before = weak.strength;
      w.day++;
      dailyTheaterAndCombatTick(w);
    }
    expect(weak.retreatedDay).toBe(w.day);
    expect(divisionTileId(weak)).not.toBe(target);
    expect(weak.strength).toBeLessThan(before * (1 - RETREAT_LOSS) + 0.1);
    expect(afterRetreat(w, weak)).toBe(0.5);
    expect(isPursued(w, weak)).toBe(true);
    const org = weak.organization;
    w.day += 5;
    dailyTheaterAndCombatTick(w);
    if (isPursued(w, weak)) expect(weak.organization).toBeLessThanOrEqual(org);
    // Nobody follows: it rests, at half the pace.
    w.divisions[sau] = [];
    expect(isPursued(w, weak)).toBe(false);
    w.day += 40;
    expect(afterRetreat(w, weak)).toBe(1);
  });

  it('a pocket of a few tiles is a pocket, supply falls and it surrenders with part of its equipment', () => {
    const w = world();
    const [sau, yem] = [w.index.SAU, w.index.YEM];
    startWar(w, sau, yem, [], 0.8, true);
    w.divisions[yem] = [];
    // One inland tile of Yemen with every tile around it taken.
    const inland = getZoneTiles('YEM_capital').concat(getZoneTiles('YEM_hadramawt')).find((t) => t.id !== t.zoneId && t.neighbors.every((n) => n.startsWith('YEM_') || n.startsWith('SAU_')))!;
    const [d] = at(w, 'YEM', inland.id, 1);
    expect(isDivisionEncircled(w, yem, d)).toBe(false);
    for (const n of inland.neighbors) if (n.startsWith('YEM_')) w.tileControl[n] = sau;
    expect(isDivisionEncircled(w, yem, d)).toBe(true);
    const guns = w.equipmentStockpile[sau * 14];
    w.divisions[sau] = [];
    for (let i = 0; i < 9 && w.divisions[yem].includes(d); i++) stepDay(w);
    expect(w.divisions[yem].includes(d)).toBe(false);
    expect(w.equipmentStockpile[sau * 14]).toBeGreaterThan(guns);
  });
});

describe('every arm has its ground', () => {
  it('tanks are strong in the open and weak in streets and mountains', () => {
    const w = world();
    const [tanks] = at(w, 'EGY', 'EGY_sinai', 1, 'armored_bde');
    const [foot] = at(w, 'EGY', 'EGY_sinai', 1);
    const mul = (d: DivisionUnit, t: keyof typeof TANK_GROUND) => armOnGround(d, t, true, false);
    expect(mul(tanks, 'plains')).toBeGreaterThan(mul(foot, 'plains'));
    expect(mul(tanks, 'urban')).toBeLessThan(mul(foot, 'urban'));
    expect(mul(tanks, 'mountain')).toBeLessThan(mul(foot, 'mountain'));
  });

  it('equipment and training help on their own ground only', () => {
    const w = world();
    for (const [kit, ground, other] of [['desert', 'desert', 'mountain'], ['mountain', 'mountain', 'desert'], ['river', 'coastal', 'desert']] as const) {
      const [d] = at(w, 'EGY', 'EGY_sinai', 1);
      const plain = [armOnGround(d, ground, true, false), armOnGround(d, other, true, false)];
      Object.assign(d, { terrainKit: kit, terrainTraining: kit });
      expect(armOnGround(d, ground, true, false), kit).toBeGreaterThan(plain[0]);
      expect(armOnGround(d, other, true, false), kit).toBe(plain[1]);
    }
  });
});

it('goes on the same after save and load in the middle of the fighting', () => {
  const w = world();
  startWar(w, w.index.IRQ, w.index.SAU, [], 0.8, true);
  runDays(w, 45);
  const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
  runDays(w, 40);
  runDays(loaded, 40);
  expect(hashWorld(loaded)).toBe(hashWorld(w));
});
