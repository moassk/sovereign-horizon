import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { U9_AR } from '../../i18n/ar';
import { VictoryModal } from '../VictoryModal';
import { CeasefireOfferCard } from '../WarsDrawer';

describe('E2B & E11 UI wiring', () => {
  it('renders ceasefire offers with accept/refuse buttons and refusal costs', () => {
    const html = renderToStaticMarkup(
      createElement(CeasefireOfferCard, {
        offer: {
          warId: 12,
          playerIndex: 137,
          opponentIndex: 71,
          offeredDay: 1830,
          refusalStabilityCost: 15,
          refusalTensionCost: 12,
          reason: 'max_duration',
        },
        onAccept: () => {},
        onRefuse: () => {},
      }),
    );
    expect(html).toContain(U9_AR.ceasefireOfferTitle);
    expect(html).toContain(U9_AR.ceasefireAccept);
    expect(html).toContain(U9_AR.ceasefireRefuse);
    expect(html).toContain('كلفة الرفض');
  });

  it('never renders military_collapse campaign-end modal (E2B subject state continues campaign)', () => {
    const html = renderToStaticMarkup(createElement(VictoryModal));
    expect(html).toBe('');
  });
});
