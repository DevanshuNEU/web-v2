/**
 * Accent resolution, shared by ThemeProvider and mirrored by the pre-paint
 * script in lib/themeBoot.ts.
 *
 * Three CSS variables carry the accent: --color-accent (text, rings, links),
 * --color-accent-fill (filled controls) and --color-on-accent (ink on a fill).
 * The amber default lives in globals.css, per theme, so it needs no inline
 * override. Mono and custom accents are set inline on <html>.
 */
import { AMBER, BLURPLE } from '@/store/themeStore';

export type Rgb = { r: number; g: number; b: number };

export function hexToRgb(hex: string): Rgb | null {
  let h = hex.replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export const triple = ({ r, g, b }: Rgb) => `${r} ${g} ${b}`;

function luminance({ r, g, b }: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

const DARK_INK: Rgb = { r: 42, g: 26, b: 6 }; // #2a1a06
const WHITE: Rgb = { r: 255, g: 255, b: 255 };

/** Near-black or white, whichever reads better on the given fill. */
export function inkOn(fill: Rgb): Rgb {
  const l = luminance(fill);
  const onDark = 1.05 / (l + 0.05);
  const onLight = (l + 0.05) / (luminance(DARK_INK) + 0.05);
  return onLight >= onDark ? DARK_INK : WHITE;
}

/** Graphite per theme: mono's accent is the text color. */
const MONO = {
  light: { accent: { r: 23, g: 34, b: 42 }, on: { r: 248, g: 250, b: 250 } },
  dark: { accent: { r: 243, g: 238, b: 228 }, on: { r: 23, g: 30, b: 33 } },
} as const;

export type AccentVars = { accent: string; fill: string; on: string } | null;

/** True for the accents the stylesheet already draws (amber, and a saved blurple default). */
export function isDefaultAccent(color: string): boolean {
  const c = color.toUpperCase();
  return c === AMBER || c === BLURPLE;
}

/**
 * The inline accent variables for a theme, or null when the stylesheet's
 * amber default applies and any inline override should be removed.
 */
export function resolveAccent(
  mode: 'light' | 'dark',
  palette: 'mono' | 'color',
  accentColor: string,
): AccentVars {
  if (palette === 'mono') {
    const m = MONO[mode];
    return { accent: triple(m.accent), fill: triple(m.accent), on: triple(m.on) };
  }
  if (isDefaultAccent(accentColor)) return null;
  const rgb = hexToRgb(accentColor);
  if (!rgb) return null;
  return { accent: triple(rgb), fill: triple(rgb), on: triple(inkOn(rgb)) };
}

const VARS = ['--color-accent', '--primary', '--ring', '--color-accent-fill', '--color-on-accent'] as const;

/** Write (or clear) the accent variables on an element, usually <html>. */
export function applyAccent(el: HTMLElement, vars: AccentVars): void {
  if (!vars) {
    for (const v of VARS) el.style.removeProperty(v);
    return;
  }
  el.style.setProperty('--color-accent', vars.accent);
  el.style.setProperty('--primary', vars.accent);
  el.style.setProperty('--ring', vars.accent);
  el.style.setProperty('--color-accent-fill', vars.fill);
  el.style.setProperty('--color-on-accent', vars.on);
}
