import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  addEquipment,
  computeDivisionStats,
  createWorld,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getEquipmentCount,
  getSaveDivisionTemplateQuote,
  getSpecialForcesStatus,
  hashWorld,
  importWorldState,
  runDays,
  saveDivisionTemplate,
  type DivisionTemplate,
} from '../index';

describe('P1.9 — Division designer template immutability & save validation', () => {
  it('editing a used template affects only divisions created afterwards and cannot convert existing divisions for free', () => {
    const w = createWorld(20260901);
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    w.player = usa;

    const existingInf = w.divisions[usa].filter((d) => d.templateId === 'infantry_div');
    expect(existingInf.length).toBeGreaterThan(0);

    const beforeSnapshots = existingInf.map((d) => ({
      id: d.id,
      softAttack: d.stats.softAttack,
      hardAttack: d.stats.hardAttack,
      armorCost: d.stats.equipmentCost.armor,
      totalBattalions: d.stats.totalBattalions,
    }));

    const upgradedInfantry: DivisionTemplate = {
      id: 'infantry_div',
      nameAr: 'فرقة مشاة مدرعة ثقيلة',
      battalions: ['armor', 'armor', 'armor', 'armor', 'armor', 'artillery', 'artillery', 'infantry', 'infantry'],
      supportCompanies: ['radio', 'engineer', 'logistics', 'medical'],
    };

    const saved = saveDivisionTemplate(w, usa, upgradedInfantry);
    expect(saved).not.toBeNull();

    // Existing divisions MUST retain their original stats (no free conversion)
    for (let i = 0; i < existingInf.length; i++) {
      const div = existingInf[i];
      const snap = beforeSnapshots[i];
      expect(div.stats.softAttack).toBe(snap.softAttack);
      expect(div.stats.hardAttack).toBe(snap.hardAttack);
      expect(div.stats.equipmentCost.armor).toBe(snap.armorCost);
      expect(div.stats.totalBattalions).toBe(snap.totalBattalions);
    }

    // Divisions created afterwards use the edited template stats
    const divCountBefore = w.divisions[usa].length;
    enqueueCommand(w, { type: 'queueDivisionTraining', country: usa, templateId: 'infantry_div' });
    flushCommands(w);
    expect(w.divisionTrainingQueue[usa].length).toBe(1);

    const days = w.divisionTrainingQueue[usa][0].totalDays;
    runDays(w, days);
    expect(w.divisions[usa].length).toBe(divCountBefore + 1);

    const deployed = w.divisions[usa][w.divisions[usa].length - 1];
    const expectedNewStats = computeDivisionStats(saved!, w.customTankStats[usa], w.industryLevel[usa]);
    expect(deployed.stats.hardAttack).toBe(expectedNewStats.hardAttack);
    expect(deployed.stats.equipmentCost.armor).toBe(expectedNewStats.equipmentCost.armor);
    expect(deployed.stats.hardAttack).toBeGreaterThan(beforeSnapshots[0].hardAttack);
  });

  it('rejects saving a template that exceeds the 6% Special Forces cap with a clear reason', () => {
    const w = createWorld(20260902);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    const sf = getSpecialForcesStatus(w, sau);
    expect(sf.cap).toBeGreaterThanOrEqual(2);

    const overCapBattalions = Array.from({ length: Math.min(9, sf.cap + 1) }, () => 'paratrooper' as const);
    const overCapTpl: DivisionTemplate = {
      id: 'sf_over_cap',
      nameAr: 'فرقة مظليين فوق السقف',
      battalions: overCapBattalions,
      supportCompanies: ['radio'],
    };

    const countBefore = w.divisionTemplates[sau].length;
    const quote = getSaveDivisionTemplateQuote(w, sau, overCapTpl);
    expect(quote.canSave).toBe(false);
    expect(quote.code).toBe('TEMPLATE_SF_CAP_EXCEEDED');
    expect(quote.reasonAr).toBeTruthy();

    const saved = saveDivisionTemplate(w, sau, overCapTpl);
    expect(saved).toBeNull();
    expect(w.divisionTemplates[sau].length).toBe(countBefore);
    expect(w.lastCommandError?.code).toBe('TEMPLATE_SF_CAP_EXCEEDED');
    expect(w.lastCommandError?.countryIndex).toBe(sau);
    expect(w.lastCommandError?.messageAr).toBeTruthy();
  });

  it('rejects saving a template when manpower or equipment requirements are not met', () => {
    const w = createWorld(20260903);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    const heavyTpl: DivisionTemplate = {
      id: 'new_heavy_tpl',
      nameAr: 'فرقة ثقيلة جديدة',
      battalions: ['armor', 'armor', 'armor', 'infantry', 'artillery'],
      supportCompanies: ['radio'],
    };

    // Insufficient manpower
    const origManpower = w.manpowerPool[sau];
    w.manpowerPool[sau] = 500;
    expect(saveDivisionTemplate(w, sau, heavyTpl)).toBeNull();
    expect(w.lastCommandError?.code).toBe('TEMPLATE_INSUFFICIENT_MANPOWER');
    expect(w.divisionTemplates[sau].some((t) => t.id === 'new_heavy_tpl')).toBe(false);

    // Restore manpower, deplete armor stockpile
    w.manpowerPool[sau] = origManpower;
    const armorCount = getEquipmentCount(w, sau, 'armor');
    addEquipment(w, sau, 'armor', -armorCount);
    expect(saveDivisionTemplate(w, sau, heavyTpl)).toBeNull();
    expect(w.lastCommandError?.code).toBe('TEMPLATE_INSUFFICIENT_EQUIPMENT');
    expect(w.divisionTemplates[sau].some((t) => t.id === 'new_heavy_tpl')).toBe(false);

    // Restore armor -> save succeeds as a new template
    addEquipment(w, sau, 'armor', 300);
    const saved = saveDivisionTemplate(w, sau, heavyTpl);
    expect(saved).not.toBeNull();
    expect(w.divisionTemplates[sau].some((t) => t.id === 'new_heavy_tpl')).toBe(true);
  });

  it('preserves determinism and save/load parity across template edits', () => {
    const runScenario = (seed: number) => {
      const w = createWorld(seed);
      const usa = COUNTRY_INDEX_BY_ID['USA'];
      w.player = usa;
      enqueueCommand(w, {
        type: 'saveDivisionTemplate',
        country: usa,
        template: {
          id: 'custom_tpl_1',
          nameAr: 'فرقة مشاة معززة',
          battalions: ['infantry', 'infantry', 'infantry', 'artillery'],
          supportCompanies: ['radio'],
        },
      });
      enqueueCommand(w, { type: 'queueDivisionTraining', country: usa, templateId: 'custom_tpl_1' });
      flushCommands(w);
      runDays(w, 60);
      return w;
    };

    const a = runScenario(20260904);
    const b = runScenario(20260904);
    expect(hashWorld(a)).toBe(hashWorld(b));

    const restored = importWorldState(JSON.parse(JSON.stringify(exportWorldState(a))));
    runDays(a, 365 * 5);
    runDays(restored, 365 * 5);
    expect(hashWorld(restored)).toBe(hashWorld(a));
  });
});
