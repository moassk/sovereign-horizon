import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  assignAirMission,
  createWorld,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getAirSuperiority,
  getAssignedAirTotals,
  hashWorld,
  importWorldState,
  recallAirMission,
  runDays,
} from '../index';

describe('P3.1 — Air wings mission assignment & recall', () => {
  it('enforces mission-specific aircraft types in assignAirMission', () => {
    const w = createWorld(20260501);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    // Air superiority must deploy fighters only, never CAS bombers even if non-zero raw CAS is passed
    const sup = assignAirMission(w, sau, 'SAU_eastern', 'airSuperiority', 25, 15);
    expect(sup).not.toBeNull();
    expect(sup!.fighters).toBeGreaterThan(0);
    expect(sup!.casBombers).toBe(0);

    // CAS must deploy CAS bombers only, never fighters even if non-zero raw fighters is passed
    const cas = assignAirMission(w, sau, 'SAU_north_border', 'cas', 20, 12);
    expect(cas).not.toBeNull();
    expect(cas!.casBombers).toBeGreaterThan(0);
    expect(cas!.fighters).toBe(0);

    // Passing only wrong aircraft type for a mission must fail cleanly
    const wrongType = assignAirMission(w, sau, 'arabian_gulf', 'airSuperiority', 0, 20);
    expect(wrongType).toBeNull();
    expect(w.lastCommandError?.code).toBe('AIR_ASSIGN_NO_CAPACITY');
  });

  it('recalls an active air wing, clears air superiority, and frees capacity for reassignment', () => {
    const w = createWorld(20260502);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    enqueueCommand(w, {
      type: 'assignAirMission',
      country: sau,
      targetZoneId: 'arabian_gulf',
      mission: 'airSuperiority',
      fighters: 30,
      casBombers: 0,
    });
    flushCommands(w);

    expect(w.airAssignments.length).toBe(1);
    const assignedId = w.airAssignments[0].id;
    expect(getAirSuperiority(w, sau, 'arabian_gulf')).toBe(1);
    expect(getAssignedAirTotals(w, sau).fighters).toBeGreaterThan(0);

    // Another country cannot recall SAU's air wing
    expect(recallAirMission(w, irq, assignedId)).toBe(false);
    expect(w.airAssignments.length).toBe(1);

    // Confirmed recall command removes the wing and restores availability
    enqueueCommand(w, {
      type: 'recallAirMission',
      country: sau,
      assignmentId: assignedId,
    });
    flushCommands(w);

    expect(w.airAssignments.length).toBe(0);
    expect(getAirSuperiority(w, sau, 'arabian_gulf')).toBe(0);
    expect(getAssignedAirTotals(w, sau).total).toBe(0);

    // Recalling again returns false and records command error
    expect(recallAirMission(w, sau, assignedId)).toBe(false);
    expect(w.lastCommandError?.code).toBe('AIR_RECALL_NOT_FOUND');

    // Re-assigning after recall works cleanly
    const reassigned = assignAirMission(w, sau, 'red_sea', 'airSuperiority', 20, 0);
    expect(reassigned).not.toBeNull();
    expect(reassigned!.targetZoneId).toBe('red_sea');
  });

  it('remains deterministic and save/load identical across assign and recall', () => {
    const w1 = createWorld(20260503);
    const w2 = createWorld(20260503);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w1.player = sau;
    w2.player = sau;

    for (const w of [w1, w2]) {
      enqueueCommand(w, {
        type: 'assignAirMission',
        country: sau,
        targetZoneId: 'SAU_eastern',
        mission: 'airSuperiority',
        fighters: 20,
        casBombers: 0,
      });
      flushCommands(w);
      runDays(w, 5);
      enqueueCommand(w, {
        type: 'recallAirMission',
        country: sau,
        assignmentId: w.airAssignments[0].id,
      });
      flushCommands(w);
      runDays(w, 5);
    }

    expect(hashWorld(w1)).toBe(hashWorld(w2));

    const restored = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w1))));
    expect(hashWorld(restored)).toBe(hashWorld(w1));
    runDays(w1, 30);
    runDays(restored, 30);
    expect(hashWorld(restored)).toBe(hashWorld(w1));
  });
});
