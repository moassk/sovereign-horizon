import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { calculateTankStats, tankProductionMul } from '../industry';
import { createWorld } from '../index';
import { canListCustomTankForExport, executeCustomTankExportSale, listCustomTankForExport } from '../tradeInfluence';
import type { TankDesignConfig } from '../../data';
import { addRelation } from '../util';

const PLAIN = { hull: 'standard', turret: 'western', cannon: '120mm', armor: 'none' } as const;

function exporter(parts: Partial<TankDesignConfig>) {
  const w = createWorld(20261224);
  const tur = COUNTRY_INDEX_BY_ID['TUR'];
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  w.industryLevel[tur] = 3;
  const design = { nameAr: 'دبابة', ...PLAIN, ...parts } as TankDesignConfig;
  w.customTank[tur] = design;
  w.customTankStats[tur] = calculateTankStats(design, false);
  return { w, tur, sau };
}

describe('3G.2 — national tank', () => {
  it('makes a cheaper design faster to produce', () => {
    const cheap = calculateTankStats({ nameAr: 'a', ...PLAIN, hull: 'light' } as TankDesignConfig, false);
    const dear = calculateTankStats({ nameAr: 'b', ...PLAIN, hull: 'heavy' } as TankDesignConfig, false);
    expect(tankProductionMul(cheap)).toBeGreaterThan(tankProductionMul(dear));
    expect(tankProductionMul(null)).toBe(1);
  });

  it('pays the exporter in cash', () => {
    const { w, tur, sau } = exporter({});
    addRelation(w, tur, sau, 100);
    const listing = listCustomTankForExport(w, tur, 3)!;
    const before = w.treasury[tur];
    expect(executeCustomTankExportSale(w, sau, listing)).not.toBeNull();
    expect(w.treasury[tur]).toBeGreaterThan(before);
  });

  it('refuses sanctioned parts with a reason', () => {
    const { w, tur } = exporter({ armor: 'aps_radar' });
    expect(canListCustomTankForExport(w, tur).ok).toBe(true);
    for (let o = 0; o < w.n; o++) if (w.aiTier[o] === 1 && o !== tur) w.sanctions[o * w.n + tur] = 1;
    const refused = canListCustomTankForExport(w, tur);
    expect(refused.ok).toBe(false);
    expect(refused.reasonAr).toContain('منظومة الحماية النشطة');
  });
});
