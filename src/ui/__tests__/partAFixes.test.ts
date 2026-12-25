import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ECON_CYCLE_SHORT_AR, U7_AR } from '../../i18n/ar';

describe('Night Order 3 — PART A review fixes', () => {
  it('never exposes session codes such as E7 in player-facing coming-soon strings', () => {
    expect(U7_AR.govComingSoon).toBe('قريبًا');
    expect(U7_AR.loansComingSoon).toBe('قريبًا');
    expect(U7_AR.govComingSoon).not.toMatch(/\bE\d+\b/i);
    expect(U7_AR.loansComingSoon).not.toMatch(/\bE\d+\b/i);
  });

  it('names the stable economic cycle distinctly from domestic stability', () => {
    expect(ECON_CYCLE_SHORT_AR.STABLE).not.toBe('استقرار');
    expect(ECON_CYCLE_SHORT_AR.STABLE).not.toBe('الاستقرار');
  });

  it('keeps src/ui/store.ts under 1000 lines', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/ui/store.ts'), 'utf8');
    expect(src.split(/\r?\n/).length).toBeLessThan(1000);
  });
});
