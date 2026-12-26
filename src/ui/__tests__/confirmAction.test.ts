import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data/countries';
import { bindConfirmEscape, ConfirmDialogView } from '../components/ConfirmDialog';
import { deterrenceSignalAction, surpriseWarAction } from '../confirmActions';
import { ESCAPE_PRIORITY, KeyboardManager } from '../keyboard';

const sau = COUNTRY_INDEX_BY_ID['SAU'];
const isr = COUNTRY_INDEX_BY_ID['ISR'];

describe('confirmation before a surprise war or a deterrence signal', () => {
  it('names the target and carries the command to send on confirm', () => {
    const war = surpriseWarAction(sau, isr);
    expect(war.title).toContain('إسرائيل');
    expect(war.command).toEqual({ type: 'declareWar', country: sau, target: isr, allowSurprise: true });

    const signal = deterrenceSignalAction(sau, isr);
    expect(signal.title).toContain('إسرائيل');
    expect(signal.command).toEqual({ type: 'signalDeterrence', country: sau, target: isr });
  });

  it('shows an Arabic RTL alert dialog with cancel first', () => {
    const { title, body, confirmLabel } = surpriseWarAction(sau, isr);
    const html = renderToStaticMarkup(
      createElement(ConfirmDialogView, { title, body, confirmLabel, onConfirm: () => {}, onCancel: () => {} }),
    );
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('dir="rtl"');
    expect(html.indexOf('إلغاء')).toBeLessThan(html.indexOf(confirmLabel));
  });

  it('cancels on Escape before anything underneath', () => {
    const manager = new KeyboardManager();
    const log: string[] = [];
    manager.register('Escape', () => (log.push('modal'), true), ESCAPE_PRIORITY.WIDE_MODAL + 5);
    const off = bindConfirmEscape(() => log.push('cancel'), manager);
    manager.handleKeyDown({ key: 'Escape' });
    off();
    manager.handleKeyDown({ key: 'Escape' });
    expect(log).toEqual(['cancel', 'modal']);
  });

  it('uses the exact tension of the engine', () => {
    expect(surpriseWarAction(sau, isr, undefined, 16.2).body).toContain('+16.2');
    expect(surpriseWarAction(sau, isr).body).toContain('+18');
  });

  it('lists likely war joiners in the surprise war confirmation body, including overlord', () => {
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const war = surpriseWarAction(sau, isr, [
      { country: usa, reason: 'guarantee', reasonAr: 'أعطتها ضمانًا دفاعيًا', certain: true },
      { country: irq, reason: 'overlord', reasonAr: '', certain: true },
    ]);
    expect(war.body).toContain('الدول التي قد تدخل الحرب ضدك');
    expect(war.body).toContain('أعطتها ضمانًا دفاعيًا');
    expect(war.body).toContain('دولة تابعة تدافع عن الدولة المهيمنة');
    expect(war.body).toContain('مؤكد');
  });

  it('is the only way the panels send those two commands', () => {
    for (const file of ['../DiplomacyTab.tsx', '../MilitaryTab.tsx']) {
      const code = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(code, file).not.toMatch(/allowSurprise: true|type: 'signalDeterrence'/);
      expect(code, file).toContain('<ConfirmDialog');
    }
  });
});
