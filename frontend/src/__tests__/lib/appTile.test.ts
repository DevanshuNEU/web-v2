import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { appRegistry } from '@/lib/appRegistry';
import { COLOR_GLYPH, COLOR_TILE } from '@/lib/appTile';

/**
 * One tile, one ink, one accent. The tile colors are CSS variables in
 * globals.css (:root for light, .dark for dark), so the contrast checks read
 * them from the stylesheet the app actually ships.
 */

const css = readFileSync(join(__dirname, '../../app/globals.css'), 'utf8');

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf('}', start));
}

function rgbVar(body: string, name: string): [number, number, number] {
  const m = body.match(new RegExp(`${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+);`));
  expect(m, name).not.toBeNull();
  return [Number(m![1]), Number(m![2]), Number(m![3])];
}

function luminance(rgb: [number, number, number]): number {
  const ch = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const THEMES = { light: block(':root'), dark: block('.dark') };

describe('app tile', () => {
  it('gives every app a glyph', () => {
    for (const [app, reg] of Object.entries(appRegistry)) {
      expect(reg.glyph, app).toBeTruthy();
    }
  });

  it('draws one tile from the theme tokens, with no per-app color', () => {
    expect(COLOR_TILE.background).toBe('linear-gradient(180deg, rgb(var(--tile-top)) 0%, rgb(var(--tile-bottom)) 100%)');
    expect(COLOR_GLYPH).toEqual({ front: 'rgb(var(--tile-glyph))', back: 'rgb(var(--color-accent-fill))' });
    expect(COLOR_TILE.boxShadow).not.toMatch(/50,\s*50,\s*93/);
  });

  for (const [theme, body] of Object.entries(THEMES)) {
    describe(`${theme} theme`, () => {
      const top = rgbVar(body, '--tile-top');
      const bottom = rgbVar(body, '--tile-bottom');

      it('keeps the glyph outline at 3:1 or better on both tile stops', () => {
        const glyph = rgbVar(body, '--tile-glyph');
        expect(contrast(glyph, top)).toBeGreaterThanOrEqual(3);
        expect(contrast(glyph, bottom)).toBeGreaterThanOrEqual(3);
      });

      it('keeps the accent back layer at 3:1 or better on both tile stops', () => {
        const back = rgbVar(body, '--color-accent-fill');
        expect(contrast(back, top)).toBeGreaterThanOrEqual(3);
        expect(contrast(back, bottom)).toBeGreaterThanOrEqual(3);
      });
    });
  }
});
