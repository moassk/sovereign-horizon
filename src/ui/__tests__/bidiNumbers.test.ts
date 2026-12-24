import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { formatPct } from '../../i18n/ar';
import { Bidi, isolateNumbers, LRI, PDI } from '../../i18n/numberFormat';

const ltr = (s: string) => `${LRI}${s}${PDI}`;

describe('signed numbers in Arabic text', () => {
  it('isolates +1.4% and -2.0% so the sign stays on the left', () => {
    expect(formatPct(1.4, true)).toBe(ltr('+1.4%'));
    expect(formatPct(-2, true)).toBe(ltr('-2.0%'));
    expect(isolateNumbers('النمو +1.4% والدين -2.0%')).toBe(`النمو ${ltr('+1.4%')} والدين ${ltr('-2.0%')}`);
  });

  it('covers money, thresholds and trailing signs', () => {
    expect(isolateNumbers('+$2.1B')).toBe(ltr('+$2.1B'));
    expect(isolateNumbers('(>40%)')).toBe(`(${ltr('>40%')})`);
    expect(isolateNumbers('1.4+%')).toContain(LRI);
  });

  it('keeps the dollar sign with its amount next to other numbers', () => {
    expect(isolateNumbers('ترقية · $2.8B · 35')).toBe(`ترقية · ${ltr('$2.8B')} · 35`);
  });

  it('leaves names, ranges, plain numbers and isolated text alone', () => {
    for (const text of ['F-16C', '2000-2040', 'القوة 100', '#12']) expect(isolateNumbers(text)).toBe(text);
    expect(isolateNumbers(isolateNumbers('+3%'))).toBe(ltr('+3%'));
  });

  it('joins split JSX pieces before isolating and keeps elements', () => {
    const html = renderToStaticMarkup(createElement(Bidi, null, '+', 5, '%', createElement('b', null, 'x')));
    expect(html).toBe(`${ltr('+5%')}<b>x</b>`);
  });
});
