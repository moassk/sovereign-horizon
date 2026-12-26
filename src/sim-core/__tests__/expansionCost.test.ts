import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data/countries';
import {
  createWorld,
  exportWorldState,
  getCountryStrategicZones,
  getExpansionCostProfile,
  getExpansionDeterrenceScore,
  hashWorld,
  importWorldState,
  nuclearDeterrenceScore,
  runDays,
  setWorldTension,
  weeklyOccupationTick,
} from '../index';

describe('P2.5 — Convex expansion cost (large neighbor costs more per zone than small neighbor)', () => {
  it('increases garrison need, resistance and lost stability per zone for a large neighbor vs a small neighbor', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const kwt = COUNTRY_INDEX_BY_ID['KWT'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];

    const kwtZones = getCountryStrategicZones(kwt);
    const irqZones = getCountryStrategicZones(irq);
    expect(kwtZones.length).toBeLessThan(irqZones.length);
    expect(kwtZones.length).toBeGreaterThanOrEqual(1);
    expect(irqZones.length).toBeGreaterThanOrEqual(4);

    // Scenario A: SAU occupies small neighbor (KWT)
    const wSmall = createWorld(20262501);
    wSmall.player = sau;
    wSmall.treasury[sau] = 500;
    setWorldTension(wSmall, 10);
    for (const z of kwtZones) {
      wSmall.zoneControl[z.id] = sau;
    }

    // Scenario B: SAU occupies large neighbor (IRQ)
    const wLarge = createWorld(20262501);
    wLarge.player = sau;
    wLarge.treasury[sau] = 500;
    setWorldTension(wLarge, 10);
    for (const z of irqZones) {
      wLarge.zoneControl[z.id] = sau;
    }

    const smallProfile = getExpansionCostProfile(wSmall, sau);
    const largeProfile = getExpansionCostProfile(wLarge, sau);

    expect(largeProfile.occupiedZonesCount).toBe(irqZones.length);
    expect(smallProfile.occupiedZonesCount).toBe(kwtZones.length);

    // 1. Per-zone profile costs strictly higher for large neighbor
    expect(largeProfile.overextensionMultiplier).toBeGreaterThan(smallProfile.overextensionMultiplier);
    expect(largeProfile.garrisonNeedPerZone).toBeGreaterThan(smallProfile.garrisonNeedPerZone);
    // Holding land costs calm at home, no money and no world tension (N3.3, decided by the user).
    expect(largeProfile.weeklyStabilityCost / largeProfile.occupiedZonesCount).toBeGreaterThan(smallProfile.weeklyStabilityCost / smallProfile.occupiedZonesCount);
    expect([largeProfile.totalWeeklyAdminCostB, largeProfile.totalWeeklyWorldTension]).toEqual([0, 0]);
    expect(largeProfile.weeklyResistancePressurePerZone).toBeGreaterThan(smallProfile.weeklyResistancePressurePerZone);

    // 2. Run 4 weekly occupation ticks + 1 monthly deterrence tick and verify actual per-zone costs
    const calm = [wSmall, wLarge].map((w) => w.stability[sau]);
    const [money, tension] = [wLarge.treasury[sau], wLarge.worldTension];
    for (let wk = 0; wk < 4; wk++) {
      weeklyOccupationTick(wSmall);
      weeklyOccupationTick(wLarge);
      wSmall.weeklyTicks++;
      wLarge.weeklyTicks++;
    }
    const lost = [wSmall, wLarge].map((w, i) => calm[i] - w.stability[sau]);
    expect(lost[1] / largeProfile.occupiedZonesCount).toBeGreaterThan(lost[0] / smallProfile.occupiedZonesCount);
    expect(wLarge.treasury[sau]).toBe(money);
    expect(wLarge.worldTension).toBe(tension);

    const avgRes = (w: typeof wSmall, zoneIds: string[]) =>
      zoneIds.reduce((sum, id) => sum + (w.zoneOccupation[id]?.resistance ?? 0), 0) / zoneIds.length;
    const smallResPerZone = avgRes(wSmall, kwtZones.map((z) => z.id));
    const largeResPerZone = avgRes(wLarge, irqZones.map((z) => z.id));
    expect(largeResPerZone).toBeGreaterThan(smallResPerZone);
  });

  it('raises deterrence score against large neighbors and already-overextended occupiers', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const kwt = COUNTRY_INDEX_BY_ID['KWT'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20262502);

    // Large neighbor has higher expansion deterrence than small neighbor
    expect(getExpansionDeterrenceScore(w, sau, irq)).toBeGreaterThan(getExpansionDeterrenceScore(w, sau, kwt));

    // Once SAU already occupies multiple foreign zones, deterrence against further expansion rises sharply
    const detBefore = nuclearDeterrenceScore(w, sau, irq);
    for (const z of getCountryStrategicZones(kwt)) {
      w.zoneControl[z.id] = sau;
    }
    w.zoneControl['IRQ_basra'] = sau;
    w.zoneControl['IRQ_anbar'] = sau;
    const detAfter = nuclearDeterrenceScore(w, sau, irq);
    expect(detAfter).toBeGreaterThan(detBefore);
  });

  it('preserves determinism and 5-year save/load equivalence under active occupation costs', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const wA = createWorld(20262599);
    const wB = createWorld(20262599);
    wA.player = -1;
    wB.player = -1;
    wA.zoneControl['IRQ_basra'] = sau;
    wA.zoneControl['IRQ_anbar'] = sau;
    wB.zoneControl['IRQ_basra'] = sau;
    wB.zoneControl['IRQ_anbar'] = sau;

    runDays(wA, 1885);

    runDays(wB, 60);
    const saved = exportWorldState(wB);
    const restored = importWorldState(saved);
    runDays(restored, 1825);

    expect(hashWorld(restored)).toBe(hashWorld(wA));
  });
});
