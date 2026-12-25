import { describe, expect, it } from 'vitest';
import { createDiffTracker, createWorld, enqueueCommand, exportWorldState, hashWorld, importWorldState, runDays } from '../index';
import { grantAccess } from '../access';
import { startWar } from '../actions';
import { assessWar } from '../ai/warRisk';
import { addEquipment, getEquipmentCount } from '../equipment';
import { canReachBySea, checkTransport, expeditionDivisions, transportFleet, voyageDays } from '../seaTransport';
import { getZoneOwner } from '../theater';
import type { WorldState } from '../types';

/** The USA led by the player, with `count` fresh divisions on the quay of the east coast. */
function american(seed: number, count = 4): { w: WorldState; usa: number; ids: number[] } {
  const w = createWorld(seed);
  const usa = w.index.USA;
  w.player = usa;
  const ids = w.divisions[usa].slice(0, count).map((d) => {
    Object.assign(d, { zoneId: 'USA_east_coast', tileId: undefined, path: undefined, targetZoneId: null });
    return d.id;
  });
  return { w, usa, ids };
}

const sail = (w: WorldState, divisionIds: number[], portZoneId: string) => {
  w.lastCommandError = null;
  enqueueCommand(w, { type: 'transportDivisions', country: w.player, divisionIds, portZoneId });
  runDays(w, 1);
  return w.lastCommandError as { messageAr: string } | null;
};
const setShips = (w: WorldState, c: number, count: number) =>
  addEquipment(w, c, 'transportShips', count - getEquipmentCount(w, c, 'transportShips'));
const at = (w: WorldState, id: number) => w.divisions[w.player].find((d) => d.id === id)!;

describe('E5 — sea transport', () => {
  it('brings American divisions to Kuwait with permission, and they fight in Iraq', () => {
    const { w, usa, ids } = american(501);
    const irq = w.index.IRQ;
    grantAccess(w, usa, w.index.KWT);
    startWar(w, usa, irq, [], 0.9, true);
    const days = voyageDays('USA_east_coast', 'KWT_capital');
    expect(days).toBeGreaterThan(5);
    expect(sail(w, ids, 'KWT_capital')).toBeNull();
    expect(at(w, ids[0]).moveSeaZoneId).not.toBeNull();
    expect(at(w, ids[0]).zoneId).toBe('USA_east_coast');
    runDays(w, days + 2);
    for (const id of ids) expect(at(w, id).zoneId).toBe('KWT_capital');
    expect(getZoneOwner(w, 'KWT_capital')).toBe(w.index.KWT);
    expect(at(w, ids[0]).supplyStatus).toBeGreaterThan(30);

    enqueueCommand(w, { type: 'occupyZone', country: usa, divisionIds: ids, zoneId: 'IRQ_basra' });
    let fought = false;
    for (let i = 0; i < 40 && !fought; i++) {
      runDays(w, 1);
      fought = w.activeBattles.some((b) => b.attackerIndex === usa && b.defenderIndex === irq) || Object.values(w.tileControl).includes(usa);
    }
    expect(fought).toBe(true);
  });

  it('is refused with a clear reason', () => {
    const { w, usa, ids } = american(502);
    expect(sail(w, ids, 'KWT_capital')?.messageAr).toContain('إذن مرور');
    grantAccess(w, usa, w.index.KWT);
    setShips(w, usa, 3);
    expect(sail(w, ids, 'KWT_capital')?.messageAr).toContain('سفينة نقل');
    setShips(w, usa, 160);
    at(w, ids[0]).zoneId = 'USA_midwest';
    expect(sail(w, ids, 'KWT_capital')?.messageAr).toContain('ميناء');
    expect(sail(w, [], 'KWT_capital')?.messageAr).toMatch(/[\u0600-\u06ff]/);
    expect(sail(w, ids, 'nowhere')?.messageAr).toMatch(/[\u0600-\u06ff]/);
    expect(w.divisions[usa].every((d) => d.moveSeaZoneId === null)).toBe(true);
  });

  it('is closed by the fleet of an enemy on the way', () => {
    const { w, usa } = american(503);
    grantAccess(w, usa, w.index.KWT);
    startWar(w, w.index.CHN, usa, [], 0.9, true);
    expect(checkTransport(w, usa, 'USA_east_coast', 'KWT_capital', 1).ok).toBe(true);
    const fleet = w.fleets.find((f) => f.countryIndex === w.index.CHN)!;
    Object.assign(fleet, { seaZoneId: 'arabian_gulf', tileId: undefined, path: undefined, warships: 200 });
    const check = checkTransport(w, usa, 'USA_east_coast', 'KWT_capital', 1);
    expect(check).toMatchObject({ ok: false, code: 'SEA_ROUTE_CLOSED' });
    expect(check.reasonAr).toContain('أسطول العدو');
  });

  it('keeps ships busy during the voyage and shows it to the player', () => {
    const { w, usa, ids } = american(504);
    grantAccess(w, usa, w.index.KWT);
    const before = transportFleet(w, usa);
    expect(sail(w, ids, 'KWT_capital')).toBeNull();
    expect(transportFleet(w, usa).free).toBe(before.free - ids.length * 4);
    const view = createDiffTracker().snapshot(w, usa).playerDetail!.seaTransport!;
    expect(view.ships.busy).toBe(ids.length * 4);
    expect(view.voyages.map((v) => v.divisionId).sort()).toEqual([...ids].sort());
    expect(view.voyages[0].daysLeft).toBeLessThanOrEqual(voyageDays('USA_east_coast', 'KWT_capital'));
  });

  it('continues a voyage after save and load', () => {
    const { w, usa, ids } = american(505);
    grantAccess(w, usa, w.index.KWT);
    sail(w, ids, 'KWT_capital');
    runDays(w, 3);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    runDays(w, 25);
    runDays(loaded, 25);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    expect(at(loaded, ids[0]).zoneId).toBe('KWT_capital');
  });

  it('gives the big navies fleets in more than one sea', () => {
    const w = createWorld(506);
    for (const id of ['USA', 'GBR', 'FRA', 'RUS', 'CHN']) {
      const seas = new Set(w.fleets.filter((f) => f.countryIndex === w.index[id] && f.warships > 0).map((f) => f.seaZoneId));
      expect(seas.size, id).toBeGreaterThan(1);
    }
  });

  it('counts in the reach check of a war', () => {
    const w = createWorld(507);
    w.player = -1;
    const [usa, irq] = [w.index.USA, w.index.IRQ];
    grantAccess(w, usa, w.index.KWT);
    expect(canReachBySea(w, usa, irq, 4)).toBe(true);
    expect(assessWar(w, usa, irq).blocker).not.toBe('reach');
    setShips(w, usa, 0);
    expect(assessWar(w, usa, irq).blocker).toBe('reach');
  });

  it('carries the coalition of 2003 to Iraq', () => {
    const w = createWorld(508);
    w.player = -1;
    const irq = w.index.IRQ;
    const landed = { USA: 0, GBR: 0 };
    let fell = false;
    runDays(w, 1170);
    for (let i = 0; i < 130 && !fell; i++) {
      runDays(w, 1);
      fell = w.treeState.flags.includes('iraqRegimeFallen');
      for (const id of ['USA', 'GBR'] as const) {
        landed[id] = Math.max(landed[id], expeditionDivisions(w, w.index[id], irq).filter((d) => d.moveSeaZoneId === null).length);
      }
    }
    expect(landed.USA).toBeGreaterThanOrEqual(6);
    expect(landed.GBR).toBeGreaterThanOrEqual(2);
  }, 60000);
});

describe('E5 — answers to the interface', () => {
  const surprised = () => {
    const w = createWorld(509);
    w.player = w.index.SAU;
    const shown = createDiffTracker().snapshot(w, w.index.YEM).selectedDetail!.surpriseWarTension!;
    const before = w.worldTension;
    enqueueCommand(w, { type: 'declareWar', country: w.player, target: w.index.YEM, allowSurprise: true });
    runDays(w, 1);
    return { w, shown, rose: w.worldTension - before };
  };

  it('shows exactly what a surprise war adds to world tension', () => {
    const { w, shown, rose } = surprised();
    expect(w.wars).toHaveLength(1);
    expect(Math.abs(rose - shown)).toBeLessThan(0.1);
  });

  it('never doubles a war when a save is loaded', () => {
    const { w } = surprised();
    runDays(w, 30);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    const ids = (x: WorldState) => createDiffTracker().snapshot(x, x.player).wars.map((war) => war.id);
    expect(ids(loaded)).toEqual(ids(w));
    expect(new Set(ids(loaded)).size).toBe(ids(loaded).length);
  });
});
