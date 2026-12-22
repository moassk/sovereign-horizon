import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { enqueueCommand, flushCommands, runDays } from '../engine';
import {
  assignFrontline,
  getBorderingCountries,
  getCountryStrategicZones,
  getZoneOwner,
  moveDivision,
} from '../theater';
import { createWorld } from '../world';

describe('P3.4 Draw a front before war (peacetime defensive frontlines)', () => {
  it('lists all land-bordering countries for peacetime frontline selection', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const are = COUNTRY_INDEX_BY_ID['ARE'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];

    const neighbors = getBorderingCountries(sau);
    expect(neighbors).toContain(irq);
    expect(neighbors).toContain(are);
    expect(neighbors).not.toContain(sau);
    expect(neighbors).not.toContain(usa);
  });

  it('allows setting a defensive frontline on any bordering country in peace without crossing', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    expect(w.wars.length).toBe(0);
    const gen = w.generals[sau][0];
    expect(gen).toBeDefined();
    expect(gen.assignedDivisionIds.length).toBeGreaterThan(0);

    const sauZones = getCountryStrategicZones(sau);
    const irqZoneIds = new Set(getCountryStrategicZones(irq).map((z) => z.id));
    const expectedBorderZoneIds = new Set(
      sauZones.filter((z) => z.landNeighbors.some((nb) => irqZoneIds.has(nb))).map((z) => z.id),
    );
    expect(expectedBorderZoneIds.size).toBeGreaterThan(0);

    // Assign frontline in peacetime via command pipeline
    enqueueCommand(w, {
      type: 'assignFrontline',
      country: sau,
      targetCountry: irq,
      generalId: gen.id,
    });
    flushCommands(w);

    const assignedDivs = w.divisions[sau].filter((d) => gen.assignedDivisionIds.includes(d.id));
    expect(assignedDivs.length).toBeGreaterThan(0);

    for (const d of assignedDivs) {
      const destZone = d.targetZoneId ?? d.zoneId;
      // Defensive posture: destination is strictly a friendly border zone owned by SAU
      expect(expectedBorderZoneIds.has(destZone)).toBe(true);
      expect(getZoneOwner(w, destZone)).toBe(sau);
      expect(irqZoneIds.has(destZone)).toBe(false);
    }

    // Advance 30 days: divisions arrive on SAU border zones and never cross into IRQ or trigger war
    runDays(w, 30);
    for (const d of assignedDivs) {
      expect(expectedBorderZoneIds.has(d.zoneId)).toBe(true);
      expect(getZoneOwner(w, d.zoneId)).toBe(sau);
      expect(d.targetZoneId).toBeNull();
    }

    // Attempting to cross into IRQ in peacetime is still blocked
    const sampleDiv = assignedDivs[0];
    const irqNeighborId = sauZones
      .find((z) => z.id === sampleDiv.zoneId)!
      .landNeighbors.find((nb) => irqZoneIds.has(nb))!;
    const crossRes = moveDivision(w, sau, sampleDiv.id, irqNeighborId, false);
    expect(crossRes.ok).toBe(false);
    expect(crossRes.code).toBe('NO_OFFICIAL_WAR');
  });

  it('rejects a peacetime frontline against a non-bordering country', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    w.player = sau;
    w.lastCommandError = null;

    const moved = assignFrontline(w, sau, usa);
    expect(moved).toBe(0);
    const err = w.lastCommandError as { code: string; messageAr: string } | null;
    expect(err?.code).toBe('NO_BORDER_FOR_PEACE_FRONT');
  });
});
