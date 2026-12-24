import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { bindWideModalEscape, WideModal } from '../components/WideModal';
import { ESCAPE_PRIORITY, KeyboardManager } from '../keyboard';

const demo = (open: boolean) =>
  renderToStaticMarkup(
    createElement(WideModal, { open, title: 'عرض تجريبي', onClose: () => {}, children: 'محتوى' }),
  );

describe('wide modal', () => {
  it('renders a demo usage: RTL dialog, Amiri title, close button', () => {
    const html = demo(true);
    expect(html).toContain('dir="rtl"');
    expect(html).toMatch(/<h2[^>]*font-editorial[^>]*>عرض تجريبي<\/h2>/);
    expect(html).toContain('aria-label="إغلاق"');
    expect(html).toContain('محتوى');
    expect(demo(false)).toBe('');
  });

  it('closes on Escape through the manager, newest modal first, after confirm dialogs', () => {
    const manager = new KeyboardManager();
    const log: string[] = [];
    let confirm = false;
    manager.register('Escape', () => (confirm ? (log.push('confirm'), true) : false), ESCAPE_PRIORITY.CONFIRM_DIALOG);
    manager.register('Escape', () => (log.push('popover'), true), ESCAPE_PRIORITY.WIDE_MODAL);
    const offA = bindWideModalEscape(() => log.push('a'), manager);
    const offB = bindWideModalEscape(() => log.push('b'), manager);
    const escape = () => manager.handleKeyDown({ key: 'Escape' });

    confirm = true;
    escape();
    confirm = false;
    escape();
    offB();
    escape();
    offA();
    escape();
    expect(log).toEqual(['confirm', 'b', 'a', 'popover']);
  });
});
