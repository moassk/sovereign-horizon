import { describe, expect, it } from 'vitest';
import { COUNTRIES, COUNTRY_BY_ID } from '../../data';
import {
  createWorld,
  exportWorldState,
  hashWorld,
  importWorldState,
  INTERNAL_COLLAPSE_DAYS,
  runDays,
  stepDay,
} from '../index';

describe('P2.2 — Inflation epidemic & deterministic collapse fixes', () => {
  it('starts with 10 or fewer nations above 12% inflation and fixes AGO/BLR/ECU/IRQ outliers', () => {
    const above12 = COUNTRIES.filter((c) => c.inflation > 12);
    expect(above12.length).toBeLessThanOrEqual(10);

    expect(COUNTRY_BY_ID['AGO'].inflation).toBeLessThanOrEqual(20);
    expect(COUNTRY_BY_ID['BLR'].inflation).toBeLessThanOrEqual(20);
    expect(COUNTRY_BY_ID['ECU'].inflation).toBeLessThanOrEqual(12);
    expect(COUNTRY_BY_ID['IRQ'].debtToGdp).toBeLessThanOrEqual(120);
    expect(COUNTRY_BY_ID['IRQ'].inflation).toBeLessThanOrEqual(15);
  });

  it('keeps nations above 12% inflation <= 10 at Year 5 and Year 10 without collapsing AGO/BLR/ECU/IRQ', () => {
    const w = createWorld(20000000);
    w.player = -1;
    const watched = ['AGO', 'BLR', 'ECU', 'IRQ'].map((id) => w.index[id]);
    const streaks = new Map<number, number>(watched.map((idx) => [idx, 0]));
    const collapsed = new Set<number>();

    let y5Above12 = -1;
    for (let d = 0; d < 3650; d++) {
      stepDay(w);
      for (const idx of watched) {
        if (w.stability[idx] < 10) {
          const next = (streaks.get(idx) ?? 0) + 1;
          streaks.set(idx, next);
          if (next >= INTERNAL_COLLAPSE_DAYS) collapsed.add(idx);
        } else {
          streaks.set(idx, 0);
        }
      }
      if (w.day === 1825) {
        let count = 0;
        for (let c = 0; c < w.n; c++) if (w.inflation[c] > 12) count++;
        y5Above12 = count;
      }
    }

    let y10Above12 = 0;
    for (let c = 0; c < w.n; c++) if (w.inflation[c] > 12) y10Above12++;

    expect(y5Above12).toBeLessThanOrEqual(10);
    expect(y10Above12).toBeLessThanOrEqual(10);
    expect(collapsed.size).toBe(0);
  });

  it('preserves determinism and 5-year save/load hash identity after inflation tuning', () => {
    const straight = createWorld(20000222);
    straight.player = -1;
    runDays(straight, 365);

    const savedJson = JSON.stringify(exportWorldState(straight));
    const loaded = importWorldState(JSON.parse(savedJson));

    runDays(straight, 1825);
    runDays(loaded, 1825);

    expect(hashWorld(loaded)).toBe(hashWorld(straight));
  });
});
