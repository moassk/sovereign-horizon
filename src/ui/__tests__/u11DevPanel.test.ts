import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEV_UI_AR } from '../../i18n/ar';
import { DEV_SCENARIO_IDS } from '../../sim-core';
import { DevPanel, formatDevBugReport } from '../panels/DevPanel';

describe('U11 — Developer Panel', () => {
  it('renders all developer sections and every ready scenario button', () => {
    const html = renderToStaticMarkup(createElement(DevPanel));
    for (const title of Object.values(DEV_UI_AR.sections)) {
      expect(html).toContain(title);
    }
    expect(html).toContain(DEV_UI_AR.copyBugReport);
    for (const id of DEV_SCENARIO_IDS) {
      expect(html).toContain(DEV_UI_AR.scenarios[id]);
    }
  });

  it('formats a structured Arabic bug report as plain text', () => {
    const report = formatDevBugReport({
      day: 42,
      playerCountry: 0,
      selectedCountry: 1,
      warsCount: 2,
      devUsed: true,
      lastError: 'سبب تجريبي',
    });
    expect(report).toContain('اليوم: 42');
    expect(report).toContain('الحروب النشطة: 2');
    expect(report).toContain('وضع المطور مستخدم: نعم');
    expect(report).toContain('سبب تجريبي');
  });
});
