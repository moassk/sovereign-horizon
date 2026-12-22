import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data/countries';
import {
  CASUS_BELLI_DEFS,
  UNPAID_LOANS_DEBT_THRESHOLD,
  BREACHED_INVESTMENT_REL_THRESHOLD,
  createWorld,
  declareWarWithCasusBelli,
  getCasusBelliQuote,
  getReadyCasusBelli,
  isUnSanctionedPariah,
  runDays,
  startCasusBelliJustification,
} from '../index';

describe('P2.10 — Justification time and new casus belli (Arabic reasons)', () => {
  it('uses reasonable tiered justification durations (60 / 90 / 120 / 150 days)', () => {
    expect(CASUS_BELLI_DEFS.defensiveCoalition.durationDays).toBe(60);
    expect(CASUS_BELLI_DEFS.unPariah.durationDays).toBe(60);
    expect(CASUS_BELLI_DEFS.unpaidLoans.durationDays).toBe(90);
    expect(CASUS_BELLI_DEFS.breachedInvestments.durationDays).toBe(90);
    expect(CASUS_BELLI_DEFS.borderDispute.durationDays).toBe(90);
    expect(CASUS_BELLI_DEFS.resourceClaim.durationDays).toBe(120);
    expect(CASUS_BELLI_DEFS.regimeChange.durationDays).toBe(150);

    // Every Casus Belli has Arabic name and description
    for (const def of Object.values(CASUS_BELLI_DEFS)) {
      expect(def.nameAr).toMatch(/[\u0600-\u06FF]/);
      expect(def.descAr).toMatch(/[\u0600-\u06FF]/);
    }
  });

  it('supports unPariah casus belli only when target is under active UNSC sanctions and shows Arabic reason', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20263001);
    w.player = sau;
    w.politicalPower[sau] = 150;

    // Ensure target starts without active UNSC sanctions -> blocked with Arabic reason
    w.unscActiveMeasures = w.unscActiveMeasures.filter((m) => m.targetIndex !== irq);
    expect(isUnSanctionedPariah(w, irq)).toBe(false);
    const denied = getCasusBelliQuote(w, sau, irq, 'unPariah');
    expect(denied.canStart).toBe(false);
    expect(denied.reasonAr).toMatch(/منبوذة|مجلس الأمن/);

    // Activate UNSC punitive sanctions on IRQ
    w.unscActiveMeasures.push({
      resolutionId: w.nextResolutionId++,
      targetIndex: irq,
      type: 'ARMS_EMBARGO_SANCTIONS',
      startedDay: w.day,
      expiresDay: w.day + 365,
    });
    expect(isUnSanctionedPariah(w, irq)).toBe(true);

    const allowed = getCasusBelliQuote(w, sau, irq, 'unPariah');
    expect(allowed.canStart).toBe(true);
    const cb = startCasusBelliJustification(w, sau, irq, 'unPariah');
    expect(cb).not.toBeNull();
    runDays(w, CASUS_BELLI_DEFS.unPariah.durationDays);

    const ready = getReadyCasusBelli(w, sau, irq);
    expect(ready?.type).toBe('unPariah');
    const warRes = declareWarWithCasusBelli(w, sau, irq, { allowSurprise: false });
    expect(warRes.ok).toBe(true);
    expect(warRes.isSurprise).toBe(false);
    expect(warRes.war?.casusBelliType).toBe('unPariah');
  });

  it('supports unpaidLoans casus belli when target defaults on owed obligations and shows Arabic reason', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20263002);
    w.player = sau;
    w.politicalPower[sau] = 150;

    // No obligation -> blocked with Arabic reason
    const denied = getCasusBelliQuote(w, sau, irq, 'unpaidLoans');
    expect(denied.canStart).toBe(false);
    expect(denied.reasonAr).toMatch(/قروض|تعويضات/);

    // Active war reparation owed to SAU, but debtor not in fiscal default -> still blocked
    w.warReparations.push({
      id: w.nextTreatyId++,
      payerIndex: irq,
      receiverIndex: sau,
      treasurySharePct: 0.12,
      resourceSharePct: 0.15,
      startedDay: w.day,
      expiresDay: w.day + 365,
      active: true,
    });
    w.debtToGdp[irq] = 50;
    w.treasury[irq] = 20;
    expect(getCasusBelliQuote(w, sau, irq, 'unpaidLoans').canStart).toBe(false);

    // Debtor enters default (debtToGdp >= threshold) -> allowed
    w.debtToGdp[irq] = UNPAID_LOANS_DEBT_THRESHOLD;
    const allowed = getCasusBelliQuote(w, sau, irq, 'unpaidLoans');
    expect(allowed.canStart).toBe(true);

    const cb = startCasusBelliJustification(w, sau, irq, 'unpaidLoans');
    expect(cb).not.toBeNull();
    runDays(w, CASUS_BELLI_DEFS.unpaidLoans.durationDays);

    const ready = getReadyCasusBelli(w, sau, irq);
    expect(ready?.type).toBe('unpaidLoans');
    const warRes = declareWarWithCasusBelli(w, sau, irq, { allowSurprise: false });
    expect(warRes.ok).toBe(true);
    expect(warRes.war?.casusBelliType).toBe('unpaidLoans');
  });

  it('supports breachedInvestments casus belli when target sanctions or turns hostile against investor and shows Arabic reason', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20263003);
    w.player = sau;
    w.politicalPower[sau] = 150;

    // No investment -> blocked with Arabic reason
    const denied = getCasusBelliQuote(w, sau, irq, 'breachedInvestments');
    expect(denied.canStart).toBe(false);
    expect(denied.reasonAr).toMatch(/استثمارات/);

    // Add active foreign investment in IRQ while relations are calm -> still blocked
    w.foreignInvestments.push({
      id: w.nextInvestmentId++,
      investorIndex: sau,
      targetIndex: irq,
      projectType: 'power_infra',
      startedDay: w.day,
      costDebtPct: 1.8,
      monthlyReturnPct: 0.28,
      influenceGain: 6,
    });
    w.relations[sau * w.n + irq] = 10;
    w.relations[irq * w.n + sau] = 10;
    expect(getCasusBelliQuote(w, sau, irq, 'breachedInvestments').canStart).toBe(false);

    // Target breaches investment via hostile relations (<= threshold) -> allowed
    w.relations[sau * w.n + irq] = BREACHED_INVESTMENT_REL_THRESHOLD;
    w.relations[irq * w.n + sau] = BREACHED_INVESTMENT_REL_THRESHOLD;
    const allowed = getCasusBelliQuote(w, sau, irq, 'breachedInvestments');
    expect(allowed.canStart).toBe(true);

    const cb = startCasusBelliJustification(w, sau, irq, 'breachedInvestments');
    expect(cb).not.toBeNull();
    runDays(w, CASUS_BELLI_DEFS.breachedInvestments.durationDays);

    const ready = getReadyCasusBelli(w, sau, irq);
    expect(ready?.type).toBe('breachedInvestments');
    const warRes = declareWarWithCasusBelli(w, sau, irq, { allowSurprise: false });
    expect(warRes.ok).toBe(true);
    expect(warRes.war?.casusBelliType).toBe('breachedInvestments');
  });
});
