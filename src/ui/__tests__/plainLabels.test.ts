import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAIN_LABEL_AR, TIER_LABEL_AR } from '../../i18n/ar';

const FILES = ['../ArmyBar.tsx', '../InspectorDrawer.tsx', '../../map/TacticalMapOverlay.tsx'];
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('army bar, side panel and map overlay', () => {
  it('show no text smaller than 11px', () => {
    for (const f of FILES) expect(source(f), f).not.toMatch(/text-\[(?:[1-9]|10)(?:\.\d+)?px\]/);
  });

  it('show Arabic names instead of codes', () => {
    for (const f of FILES) {
      const code = source(f).replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
      expect(code, f).not.toMatch(/\bT\{def|\bL\{|CAS[:} <)']|\?\? def\.regionId/);
    }
    expect(PLAIN_LABEL_AR.tierShort(1)).toBe('قوة عظمى');
    expect(Object.keys(TIER_LABEL_AR).map((t) => PLAIN_LABEL_AR.tierShort(Number(t))).join('')).not.toMatch(/[A-Za-z]/);
  });
});
