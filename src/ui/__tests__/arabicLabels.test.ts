import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countryIdNameAr } from '../../i18n/ar';

const ROOT = new URL('../../', import.meta.url);
const sources = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'))
  .map((f) => ({ f, lines: readFileSync(new URL(f, ROOT), 'utf8').split('\n') }));

/** Lines of user-facing code (comments skipped) that match `pattern`. */
const offenders = (pattern: RegExp, only: RegExp = /./) =>
  sources
    .filter(({ f }) => only.test(f))
    .flatMap(({ f, lines }) =>
      lines.flatMap((l, i) =>
        !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l) && pattern.test(l) ? [`${f}:${i + 1}: ${l.trim()}`] : [],
      ),
    );

describe('no raw country codes or English labels on screen', () => {
  it('turns a country id into its Arabic name', () => {
    expect(countryIdNameAr('USA')).toBe('الولايات المتحدة');
  });

  it('has no English game labels inside Arabic text', () => {
    const label = /(?<![\w$])(L[0-3](?![\w{])|P5\b(?!_)|PP\b(?!_)|Lv\b)|\((Hull|Turret|Main Cannon|Armor Suite|CAS|PMC|SIGINT|Casus Belli|OPEC\+)\)/;
    const arabic = /[\u0600-\u06FF]/;
    expect(offenders(label).filter((l) => arabic.test(l))).toEqual([]);
  });

  it('never prints a tier number, level code or country id in a panel', () => {
    const raw =
      /\bT\{|\bL\{|\(T\{|\{(p5Id|cid|[\w.]*\.supplierId|[\w.]*\.p5Id|[\w.]*\.vetoedById|[\w.]*\.regionId|leverage\.dominantSupplierId)\}(?!["'])|\(\{(id|c\.countryId)\}\)|\{country\.countryId\}/;
    const shown = offenders(raw, /\.tsx$/).filter((l) => !/\b(key|countryId|portraitId|value)=\{/.test(l));
    expect(shown).toEqual([]);
  });
});
