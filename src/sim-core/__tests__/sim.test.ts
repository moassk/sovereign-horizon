import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import worldAtlas from 'world-atlas/countries-110m.json';
import { COUNTRIES, COUNTRY_INDEX_BY_ID, getCountryProfile, MAP_FEATURE_LINKS, REGIONS } from '../../data';
import {
  createDiffTracker,
  createWorld,
  dayToDate,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  hashWorld,
  importWorldState,
  isAllied,
  hasSanctions,
  runDays,
  stepDay,
  SYNC_FIELDS,
  validateWorld,
} from '../index';

const TEN_YEARS_DAYS = 3650;

const EXPECTED_TIER1 = [
  'SAU',
  'USA',
  'CHN',
  'RUS',
  'TUR',
  'EGY',
  'IRN',
  'DEU',
  'FRA',
  'GBR',
  'IND',
  'JPN',
  'BRA',
  'ISR',
  'ARE',
].sort();

function walkSimSource(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === '__tests__') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkSimSource(full));
    else if (full.endsWith('.ts') || full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

describe('M1 Headless Sim-Core — Year 2000 Verification, Gameplay & Boundaries', () => {
  it('runs a 10-year (3,650-day) simulation with byte-identical determinism for fixed seed', () => {
    const a = createWorld(20000101);
    const b = createWorld(20000101);
    const c = createWorld(20000999);
    a.player = -1;
    b.player = -1;
    c.player = -1;

    runDays(a, TEN_YEARS_DAYS);
    runDays(b, TEN_YEARS_DAYS);
    runDays(c, TEN_YEARS_DAYS);

    expect(a.day).toBe(TEN_YEARS_DAYS);
    expect(a.dailyTicks).toBe(TEN_YEARS_DAYS);
    expect(a.weeklyTicks).toBe(Math.floor(TEN_YEARS_DAYS / 7));
    expect(a.monthlyTicks).toBeGreaterThanOrEqual(119);
    expect(dayToDate(0)).toEqual({ year: 2000, month: 0, day: 1 });

    expect(hashWorld(a)).toBe(hashWorld(b));
    expect(Buffer.from(a.gdpBillions.buffer)).toEqual(Buffer.from(b.gdpBillions.buffer));
    expect(Buffer.from(a.debtToGdp.buffer)).toEqual(Buffer.from(b.debtToGdp.buffer));
    expect(Buffer.from(a.inflation.buffer)).toEqual(Buffer.from(b.inflation.buffer));
    expect(Buffer.from(a.stability.buffer)).toEqual(Buffer.from(b.stability.buffer));
    expect(Buffer.from(a.forces.buffer)).toEqual(Buffer.from(b.forces.buffer));
    expect(hashWorld(a)).not.toBe(hashWorld(c));
  });

  it('maintains strict numerical stability across all countries over 10 years (3,650 days)', () => {
    const w = createWorld(20000101);
    w.player = -1;
    runDays(w, TEN_YEARS_DAYS);

    const invalid = validateWorld(w);
    expect(invalid).toEqual([]);
    expect(w.events.length).toBeGreaterThan(25);
    expect(w.events.some((e) => e.causeId !== null)).toBe(true);
  });

  it('verifies Year-2000 Saudi Arabia baseline, historical profile, and generic fallback profiles', () => {
    const w = createWorld(20000101);
    const sauIdx = COUNTRY_INDEX_BY_ID['SAU'];
    expect(sauIdx).toBeDefined();
    expect(w.gdpBillions[sauIdx]).toBe(189);
    expect(w.debtToGdp[sauIdx]).toBe(87);
    expect(w.inflation[sauIdx]).toBe(0.5);
    expect(w.stability[sauIdx]).toBe(76);
    expect(w.energyBalance[sauIdx]).toBe(95);

    const sauProfile = getCountryProfile('SAU');
    expect(sauProfile.politicalLeaders.length).toBe(5);
    expect(sauProfile.militaryCommanders.length).toBe(4);
    expect(sauProfile.focusTree.length).toBe(18);

    // Every other country receives a playable smart fallback profile
    for (const c of COUNTRIES) {
      const p = getCountryProfile(c.countryId);
      expect(p.politicalLeaders.length).toBeGreaterThanOrEqual(3);
      expect(p.militaryCommanders.length).toBeGreaterThanOrEqual(3);
      expect(p.focusTree.length).toBeGreaterThanOrEqual(12);
    }
  });

  it('executes focus tree, policy levers, recruitment, diplomacy, and war combat state transitions', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    w.player = sau;

    // 1. Policy adjustment
    enqueueCommand(w, {
      type: 'setPolicy',
      country: sau,
      taxLevel: 24,
      milSpendPct: 10.5,
      infraInvestment: 3.5,
      debtRepayment: 2.0,
    });
    flushCommands(w);
    expect(w.taxLevel[sau]).toBe(24);
    expect(w.milSpendPct[sau]).toBe(10.5);
    expect(w.infraInvestment[sau]).toBe(3.5);
    expect(w.debtRepayment[sau]).toBe(2.0);

    // 2. Focus selection & completion + CausalEvent
    enqueueCommand(w, { type: 'startFocus', country: sau, focusId: 'sau_hist_opec_discipline' });
    flushCommands(w);
    expect(w.activeFocus[sau]?.focusId).toBe('sau_hist_opec_discipline');
    runDays(w, 60);
    expect(w.activeFocus[sau]).toBeNull();
    expect(w.completedFocuses[sau]).toContain('sau_hist_opec_discipline');
    expect(w.events.some((e) => e.kind === 'focus_completed' && e.countryIndex === sau)).toBe(true);

    // 3. Diplomacy: improve relations -> alliance with EGY, sanctions on IRQ
    enqueueCommand(w, { type: 'improveRelations', country: sau, target: egy });
    enqueueCommand(w, { type: 'formAlliance', country: sau, target: egy });
    enqueueCommand(w, { type: 'imposeSanctions', country: sau, target: irq });
    flushCommands(w);
    expect(isAllied(w, sau, egy)).toBe(true);
    expect(hasSanctions(w, sau, irq)).toBe(true);

    // 4. Military: assign commander, recruit force package, stockpile ammo, declare war & run daily combat
    const armorBefore = w.forces[sau * 6 + 1];
    const missilesBefore = w.missiles[sau];
    enqueueCommand(w, { type: 'assignCommander', country: sau, commanderId: 'sau_cmd_khalid_bin_sultan' });
    enqueueCommand(w, { type: 'recruitForce', country: sau, packageIndex: 1, amount: 3 });
    enqueueCommand(w, { type: 'stockpileAmmo', country: sau, kind: 'missiles' });
    enqueueCommand(w, { type: 'declareWar', country: sau, target: irq });
    flushCommands(w);

    expect(w.activeCommander[sau]).toBe('sau_cmd_khalid_bin_sultan');
    expect(w.forces[sau * 6 + 1]).toBeCloseTo(armorBefore + 3, 4);
    expect(w.missiles[sau]).toBeGreaterThan(missilesBefore);
    expect(w.wars.some((war) => war.attacker === sau && war.defender === irq)).toBe(true);

    const missilesAtWarStart = w.missiles[sau];
    runDays(w, 15);
    expect(w.missiles[sau]).toBeLessThan(missilesAtWarStart);
    expect(validateWorld(w)).toEqual([]);
  });

  it('preserves byte-identical determinism across Save/Load JSON serialization round-trip', () => {
    const live = createWorld(20000555);
    runDays(live, 120);

    const serialized = JSON.parse(JSON.stringify(exportWorldState(live)));
    const restored = importWorldState(serialized);

    runDays(live, 180);
    runDays(restored, 180);

    expect(hashWorld(restored)).toBe(hashWorld(live));
  });

  it('produces compact sparse deltas that faithfully reconstruct synced fields', () => {
    const w = createWorld(424242);
    const tracker = createDiffTracker(1e-6);
    const snap = tracker.snapshot(w, 0);

    stepDay(w);
    const d1 = tracker.collect(w, 0);
    expect(d1.fields.map((f) => f.field)).toEqual(['politicalPower']);

    const mirror = snap.fields;
    for (let d = 0; d < 60; d++) {
      stepDay(w);
      const delta = tracker.collect(w, 0);
      for (const fd of delta.fields) {
        const dst = mirror[fd.field];
        for (let k = 0; k < fd.idx.length; k++) dst[fd.idx[k]] = fd.val[k];
      }
    }

    for (const f of SYNC_FIELDS) {
      for (let i = 0; i < w.n; i++) {
        expect(Math.abs(mirror[f][i] - w[f][i])).toBeLessThan(1e-3 * Math.max(1, Math.abs(w[f][i])));
      }
    }
  });

  it('enforces pure sim-core architectural boundaries (zero UI/DOM imports and zero Math.random)', () => {
    const simDir = resolve(process.cwd(), 'src/sim-core');
    const files = walkSimSource(simDir);
    expect(files.length).toBeGreaterThanOrEqual(15);

    const forbiddenImports = /\bfrom\s+['"](react|react-dom|maplibre-gl|zustand|@deck\.gl|pixi\.js)/;
    const forbiddenGlobals = /\b(window|document|localStorage|sessionStorage|HTMLElement)\b/;

    for (const file of files) {
      const raw = readFileSync(file, 'utf8');
      const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(codeOnly, `Forbidden import in ${file}`).not.toMatch(forbiddenImports);
      expect(codeOnly, `Forbidden DOM global in ${file}`).not.toMatch(forbiddenGlobals);
      expect(codeOnly, `Math.random forbidden in ${file}`).not.toContain('Math.random(');
    }
  });

  it('matches exact Tier-1 (15), Tier-2 (40), hierarchical IDs, and world-atlas coverage', () => {
    const t1Ids = COUNTRIES.filter((c) => c.aiTier === 1)
      .map((c) => c.countryId)
      .sort();
    const t2Count = COUNTRIES.filter((c) => c.aiTier === 2).length;
    const t3Count = COUNTRIES.filter((c) => c.aiTier === 3).length;

    expect(t1Ids).toEqual(EXPECTED_TIER1);
    expect(t2Count).toBe(40);
    expect(t3Count).toBeGreaterThan(100);

    for (const r of REGIONS) {
      expect(r.id.startsWith(`${r.countryId}.`)).toBe(true);
      expect(r.provinces.length).toBeGreaterThan(0);
      for (const p of r.provinces) {
        expect(p.id.startsWith(`${r.id}.`)).toBe(true);
      }
    }

    const mapped = new Set(MAP_FEATURE_LINKS.map((l) => l.featureKey));
    const geoms = (
      worldAtlas as { objects: { countries: { geometries: Array<{ id?: string; properties: { name: string } }> } } }
    ).objects.countries.geometries;
    const unmapped = geoms
      .map((g) => g.id ?? `name:${g.properties.name}`)
      .filter((k) => !mapped.has(k));
    expect(unmapped).toEqual([]);
  });
});
