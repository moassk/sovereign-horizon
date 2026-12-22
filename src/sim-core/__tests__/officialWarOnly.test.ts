import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { startWar } from '../actions';
import { enqueueCommand, flushCommands } from '../engine';
import { getCountryStrategicZones, moveDivision } from '../theater';
import { createWorld } from '../world';

describe('P1.7 attacks only during an official war', () => {
  it('refuses a hostile border crossing in peace (relations < -40) with a rejection reason', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    // Make relations deeply hostile without declaring official war
    w.relations[sau * w.n + irq] = -85;
    w.relations[irq * w.n + sau] = -85;

    const sauZones = getCountryStrategicZones(sau);
    const irqZones = getCountryStrategicZones(irq);
    const sauBorder = sauZones.find((z) =>
      z.landNeighbors.some((nb) => irqZones.some((iz) => iz.id === nb)),
    );
    expect(sauBorder).toBeDefined();
    const irqNeighborId = sauBorder!.landNeighbors.find((nb) =>
      irqZones.some((iz) => iz.id === nb),
    )!;

    const div = w.divisions[sau][0];
    expect(div).toBeDefined();
    div.zoneId = sauBorder!.id;

    // Direct moveDivision call must fail with NO_OFFICIAL_WAR and Arabic reason
    const res = moveDivision(w, sau, div.id, irqNeighborId, false);
    expect(res.ok).toBe(false);
    expect(res.code).toBe('NO_OFFICIAL_WAR');
    expect(res.reasonAr).toBeTruthy();

    // Command path must also record the rejection in lastCommandError
    w.lastCommandError = null;
    enqueueCommand(w, {
      type: 'moveDivision',
      country: sau,
      divisionId: div.id,
      targetZoneId: irqNeighborId,
    });
    flushCommands(w);
    const errAfter = w.lastCommandError as { code: string; countryIndex: number; messageAr: string } | null;
    expect(errAfter).not.toBeNull();
    expect(errAfter?.code).toBe('NO_OFFICIAL_WAR');
    expect(errAfter?.countryIndex).toBe(sau);
    expect(errAfter?.messageAr).toBeTruthy();

    // Once official war is declared, the border attack is allowed
    const war = startWar(w, sau, irq);
    expect(war).not.toBeNull();
    const warRes = moveDivision(w, sau, div.id, irqNeighborId, false);
    expect(warRes.ok).toBe(true);
  });
});
