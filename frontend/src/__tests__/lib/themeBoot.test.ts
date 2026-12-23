// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { THEME_BOOT_SCRIPT } from '@/lib/themeBoot';

/**
 * The boot script runs before first paint. It must pick the same palette and
 * accent the store will settle on, so nothing flashes after hydration.
 */

const KEY = 'portfolio-os-theme';
const root = document.documentElement;

function boot(blob?: unknown) {
  if (blob !== undefined) localStorage.setItem(KEY, JSON.stringify(blob));
  new Function(THEME_BOOT_SCRIPT)();
}

beforeEach(() => {
  localStorage.clear();
  root.className = '';
  delete root.dataset.palette;
  root.removeAttribute('style');
});

describe('THEME_BOOT_SCRIPT', () => {
  it('paints dark and color for a first-time visitor', () => {
    boot();
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.dataset.palette).toBe('color');
  });

  it('paints color for a pre-v1 mono visitor (the store will migrate them)', () => {
    boot({ state: { palette: 'mono', mode: 'dark' }, version: 0 });
    expect(root.dataset.palette).toBe('color');
  });

  it('paints mono for a visitor who chose mono after the migration', () => {
    boot({ state: { palette: 'mono', mode: 'light' }, version: 1 });
    expect(root.dataset.palette).toBe('mono');
    expect(root.classList.contains('dark')).toBe(false);
  });

  it('applies a stored custom accent before paint', () => {
    boot({ state: { palette: 'color', accentColor: '#FF9500', mode: 'dark' }, version: 1 });
    expect(root.style.getPropertyValue('--color-accent')).toBe('255 149 0');
    expect(root.style.getPropertyValue('--primary')).toBe('255 149 0');
    expect(root.style.getPropertyValue('--ring')).toBe('255 149 0');
  });

  it('leaves the amber default, and a saved blurple default, to the stylesheet', () => {
    boot({ state: { palette: 'color', accentColor: '#FFB964', mode: 'dark' }, version: 3 });
    expect(root.style.getPropertyValue('--color-accent')).toBe('');
    root.removeAttribute('style');
    boot({ state: { palette: 'color', accentColor: '#635BFF', mode: 'dark' }, version: 2 });
    expect(root.style.getPropertyValue('--color-accent')).toBe('');
  });

  it('writes the fill and its ink for a custom accent', () => {
    boot({ state: { palette: 'color', accentColor: '#FF9500', followSystem: false, mode: 'dark' }, version: 3 });
    expect(root.style.getPropertyValue('--color-accent-fill')).toBe('255 149 0');
    expect(root.style.getPropertyValue('--color-on-accent')).toBe('42 26 6');
  });

  it('paints mono with graphite accent variables', () => {
    boot({ state: { palette: 'mono', followSystem: false, mode: 'light' }, version: 3 });
    expect(root.style.getPropertyValue('--color-accent')).toBe('23 34 42');
  });

  it('ignores a pre-v1 accent, since the store resets it to the default', () => {
    boot({ state: { palette: 'color', accentColor: '#FF9500' }, version: 0 });
    expect(root.style.getPropertyValue('--color-accent')).toBe('');
  });

  describe('theme', () => {
    const realMatchMedia = window.matchMedia;
    function systemIs(mode: 'light' | 'dark') {
      window.matchMedia = ((q: string) => ({
        matches: q.includes('light') ? mode === 'light' : mode === 'dark',
        media: q, addEventListener() {}, removeEventListener() {},
      })) as unknown as typeof window.matchMedia;
    }
    afterEach(() => { window.matchMedia = realMatchMedia; });

    it('follows a light system for a first-time visitor', () => {
      systemIs('light');
      boot();
      expect(root.classList.contains('dark')).toBe(false);
    });

    it('follows a dark system for a first-time visitor', () => {
      systemIs('dark');
      boot();
      expect(root.classList.contains('dark')).toBe(true);
    });

    it('keeps a manual pick over the system setting', () => {
      systemIs('light');
      boot({ state: { mode: 'dark', followSystem: false }, version: 3 });
      expect(root.classList.contains('dark')).toBe(true);
    });

    it('keeps a pre-v3 light visitor on light, and lets a pre-v3 dark visitor follow the system', () => {
      systemIs('dark');
      boot({ state: { mode: 'light' }, version: 2 });
      expect(root.classList.contains('dark')).toBe(false);
      root.className = '';
      systemIs('light');
      boot({ state: { mode: 'dark' }, version: 2 });
      expect(root.classList.contains('dark')).toBe(false);
    });
  });

  it('falls back to dark and color on a corrupt blob', () => {
    localStorage.setItem(KEY, '{not json');
    new Function(THEME_BOOT_SCRIPT)();
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.dataset.palette).toBe('color');
  });
});
