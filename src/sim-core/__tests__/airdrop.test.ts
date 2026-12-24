import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  AIRDROP_MAX_RANGE_KM,
  AIRDROP_MIN_ORG_RATIO,
  AIRDROP_MIN_TRANSPORT_PLANES,
  EQUIPMENT_INDEX,
  EQUIPMENT_TYPE_COUNT,
  assignAirMission,
  createWorld,
  enqueueCommand,
  evaluateAirdropConditions,
  exportWorldState,
  flushCommands,
  getCountryStrategicZones,
  getStrategicZoneById,
  hashWorld,
  importWorldState,
  isParatrooperDivision,
  moveDivision,
  queueDivisionTraining,
  runDays,
  startWar,
} from '../index';

describe('P3.3 — Paratrooper airdrop conditions (air superiority, range, organization, transport)', () => {
  function setupParatrooperWorld(seed: number) {
    const w = createWorld(seed);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    w.player = sau;
    startWar(w, sau, irq, [], 0.8);
    startWar(w, sau, usa, [], 0.8);

    const order = queueDivisionTraining(w, sau, 'specops_bn', 'فرقة المظليين الأولى');
    expect(order).not.toBeNull();
    w.divisions[irq] = []; // a passive opponent: the airdrop is what is under test
    w.divisions[usa] = [];
    runDays(w, order!.totalDays);
    const paraDiv = w.divisions[sau].find((d) => d.nameAr === 'فرقة المظليين الأولى')!;
    expect(paraDiv).toBeDefined();
    expect(isParatrooperDivision(paraDiv, w.divisionTemplates[sau])).toBe(true);
    return { w, sau, irq, usa, paraDiv };
  }

  it('refuses airdrop with explicit reason when air superiority, range, organization, or planes are not met', () => {
    const { w, sau, usa, paraDiv } = setupParatrooperWorld(20260520);
    paraDiv.zoneId = 'SAU_riyadh';

    // 1. Non-paratrooper division refused
    const regularDiv = w.divisions[sau].find((d) => !isParatrooperDivision(d, w.divisionTemplates[sau]))!;
    const noPara = moveDivision(w, sau, regularDiv.id, 'IRQ_baghdad', true);
    expect(noPara.ok).toBe(false);
    expect(noPara.code).toBe('AIRDROP_NO_PARATROOPERS');
    expect(noPara.reasonAr).toBeTruthy();

    // 2. Insufficient transport planes refused
    const origPlanes = w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.transportPlanes];
    w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.transportPlanes] =
      AIRDROP_MIN_TRANSPORT_PLANES - 1;
    const noPlanes = moveDivision(w, sau, paraDiv.id, 'IRQ_baghdad', true);
    expect(noPlanes.ok).toBe(false);
    expect(noPlanes.code).toBe('AIRDROP_NO_TRANSPORT_PLANES');
    expect(noPlanes.reasonAr).toBeTruthy();
    w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.transportPlanes] = Math.max(
      origPlanes,
      12,
    );

    // 3. No local air superiority refused
    const noAir = moveDivision(w, sau, paraDiv.id, 'IRQ_baghdad', true);
    expect(noAir.ok).toBe(false);
    expect(noAir.code).toBe('AIRDROP_NO_AIR_SUPERIORITY');
    expect(noAir.reasonAr).toBeTruthy();

    // 4. Out of range (> 1500 km) refused even with air superiority
    const usaZoneId = getCountryStrategicZones(usa)[0].id;
    assignAirMission(w, sau, usaZoneId, 'airSuperiority', 40, 0);
    const outOfRange = moveDivision(w, sau, paraDiv.id, usaZoneId, true);
    expect(outOfRange.ok).toBe(false);
    expect(outOfRange.code).toBe('AIRDROP_OUT_OF_RANGE');
    expect(outOfRange.reasonAr).toContain(String(AIRDROP_MAX_RANGE_KM));

    // 5. Low organization (< 50%) refused even with air superiority and within range
    assignAirMission(w, sau, 'IRQ_baghdad', 'airSuperiority', 40, 0);
    const origOrg = paraDiv.organization;
    paraDiv.organization = paraDiv.stats.organization * (AIRDROP_MIN_ORG_RATIO - 0.15);
    const lowOrg = moveDivision(w, sau, paraDiv.id, 'IRQ_baghdad', true);
    expect(lowOrg.ok).toBe(false);
    expect(lowOrg.code).toBe('AIRDROP_LOW_ORGANIZATION');
    expect(lowOrg.reasonAr).toBeTruthy();

    // 6. When organization is restored and all conditions are met -> airdrop executes!
    paraDiv.organization = origOrg;
    const report = evaluateAirdropConditions({
      hasParatroopers: true,
      transportPlanes: w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.transportPlanes],
      airSuperiority: 1,
      fromZone: getStrategicZoneById('SAU_riyadh')!,
      toZone: getStrategicZoneById('IRQ_baghdad')!,
      organization: paraDiv.organization,
      maxOrganization: paraDiv.stats.organization,
    });
    expect(report.ok).toBe(true);
    expect(report.airSuperiorityMet).toBe(true);
    expect(report.rangeMet).toBe(true);
    expect(report.organizationMet).toBe(true);
    expect(report.transportPlanesMet).toBe(true);

    const okDrop = moveDivision(w, sau, paraDiv.id, 'IRQ_baghdad', true);
    expect(okDrop.ok).toBe(true);
    expect(okDrop.code).toBe('AIRDROP_LAUNCHED');
    expect(w.stats.airdropsExecuted).toBe(1);
  });

  it('executes confirmed airdrop command deterministically and survives save/load', () => {
    const run = () => {
      const { w, sau, paraDiv } = setupParatrooperWorld(20260521);
      paraDiv.zoneId = 'SAU_riyadh';
      enqueueCommand(w, {
        type: 'assignAirMission',
        country: sau,
        targetZoneId: 'IRQ_baghdad',
        mission: 'airSuperiority',
        fighters: 35,
        casBombers: 0,
      });
      enqueueCommand(w, {
        type: 'moveDivision',
        country: sau,
        divisionId: paraDiv.id,
        targetZoneId: 'IRQ_baghdad',
        airdrop: true,
      });
      flushCommands(w);
      runDays(w, 5);
      return w;
    };

    const w1 = run();
    const w2 = run();
    expect(w1.stats.airdropsExecuted).toBe(1);
    expect(hashWorld(w1)).toBe(hashWorld(w2));

    const restored = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w1))));
    expect(hashWorld(restored)).toBe(hashWorld(w1));
    runDays(w1, 20);
    runDays(restored, 20);
    expect(hashWorld(restored)).toBe(hashWorld(w1));
  });
});
