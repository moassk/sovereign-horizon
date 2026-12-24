import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

describe('bundled fonts', () => {
  it('declares Amiri and IBM Plex Mono from local files that exist', () => {
    expect(css).toContain("font-family: 'Amiri'");
    expect(css).toContain("font-family: 'IBM Plex Mono'");
    const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThanOrEqual(7);
    for (const u of urls) expect(existsSync(resolve(process.cwd(), 'src', u))).toBe(true);
  });

  it('never points at a remote font', () => {
    expect(css).not.toMatch(/https?:\/\/|fonts\.googleapis|fonts\.gstatic/);
  });
});
