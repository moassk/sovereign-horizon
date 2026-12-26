/** The map of N3.5: thirteen Saudi provinces, finer tiles around them, each zone one piece of land. */
import { describe, expect, it } from 'vitest';
import { getLandTiles, getSeaTiles, getZoneTiles } from '../../data/tiles';
import { getCountryStrategicZones, getStrategicZoneById } from '../theater';
import { createWorld } from '../index';

const count = (id: string) => getLandTiles().filter((t) => t.id.startsWith(`${id}_`)).length;

describe('the thirteen provinces', () => {
  it('have their real names, and each is cut into tiles', () => {
    const w = createWorld(1);
    const zones = getCountryStrategicZones(w.index.SAU);
    expect(zones.map((z) => z.nameAr.replace(/^(المنطقة|منطقة) /, '')).sort()).toEqual(
      ['الرياض', 'الشرقية', 'مكة المكرمة', 'تبوك', 'الحدود الشمالية', 'عسير', 'المدينة المنورة', 'القصيم', 'حائل', 'الجوف', 'جازان', 'نجران', 'الباحة'].sort(),
    );
    for (const z of zones) expect(getZoneTiles(z.id).length, z.id).toBeGreaterThanOrEqual(2);
  });

  it('touch their real neighbours', () => {
    const near = (id: string) => new Set(getZoneTiles(id).flatMap((t) => t.neighbors.map((n) => n.split('.')[0])));
    expect(near('SAU_jazan').has('YEM_capital')).toBe(true);
    expect([...near('SAU_najran')].some((z) => z.startsWith('YEM_'))).toBe(true);
    expect(near('SAU_north_border').has('IRQ_anbar') || near('SAU_north_border').has('IRQ_basra')).toBe(true);
    expect([...near('SAU_qassim')].every((z) => z.startsWith('SAU_'))).toBe(true);
    expect([...near('SAU_eastern')].filter((z) => ['KWT', 'QAT', 'ARE', 'OMN'].includes(z.slice(0, 3))).length).toBeGreaterThanOrEqual(3);
  });
});

describe('finer tiles', () => {
  it('has more of them where the player fights', () => {
    const before = { SAU: 40, YEM: 10, IRQ: 14, SYR: 4, JOR: 2, IRN: 34, OMN: 7, EGY: 22 };
    for (const [id, n] of Object.entries(before)) expect(count(id), id).toBeGreaterThan(n * 1.5);
    expect(getSeaTiles().filter((t) => /^(red_sea|arabian_gulf|bab_el_mandeb|strait_of_hormuz)/.test(t.id)).length).toBeGreaterThan(16);
  });

  it('keeps every zone of these nations in one piece', () => {
    for (const id of ['SAU', 'YEM', 'IRQ', 'SYR', 'JOR', 'IRN', 'OMN', 'EGY']) {
      for (const zone of new Set(getLandTiles().filter((t) => t.id.startsWith(`${id}_`)).map((t) => t.zoneId))) {
        const mine = new Map(getZoneTiles(zone).map((t) => [t.id, t]));
        const seen = new Set([zone]);
        const open = [zone];
        while (open.length > 0) for (const n of mine.get(open.pop()!)!.neighbors) if (mine.has(n) && !seen.has(n)) seen.add(n), open.push(n);
        expect(seen.size, zone).toBe(mine.size);
      }
    }
  });

  it('puts the city of each zone inside its own tile', () => {
    for (const t of getLandTiles()) {
      if (!t.main || !t.polygon) continue;
      const z = getStrategicZoneById(t.zoneId)!;
      expect(Math.hypot(t.center[0] - z.lng, t.center[1] - z.lat), t.id).toBeLessThan(0.35);
    }
  });
});
