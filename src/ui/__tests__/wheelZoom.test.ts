import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bindWheelZoom } from '../wheelZoom';

describe('decision tree wheel zoom', () => {
  it('binds a non-passive listener, so preventDefault is allowed', () => {
    let handler: ((e: unknown) => void) | undefined;
    let options: unknown;
    const element = {
      addEventListener: (_: string, fn: (e: unknown) => void, opts: unknown) => {
        handler = fn;
        options = opts;
      },
      removeEventListener: () => {
        handler = undefined;
      },
    } as unknown as HTMLElement;
    const steps: number[] = [];
    let prevented = 0;
    const off = bindWheelZoom(element, (d) => steps.push(d));
    expect(options).toEqual({ passive: false });
    handler?.({ deltaY: -50, preventDefault: () => prevented++ });
    handler?.({ deltaY: 50, preventDefault: () => prevented++ });
    expect(steps).toEqual([0.1, -0.1]);
    expect(prevented).toBe(2);
    off();
    expect(handler).toBeUndefined();
  });

  it('is used instead of the passive React onWheel', () => {
    const code = readFileSync(new URL('../FocusTreeModal.tsx', import.meta.url), 'utf8');
    expect(code).not.toContain('onWheel');
    expect(code).toContain('bindWheelZoom(canvas');
  });
});
