// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { THEME_BOOT_SCRIPT } from '@/lib/themeBoot';
import { bostonPhase } from '@/lib/livingDesktop';
import { zakimPhaseUrl } from '@/data/wallpapers';
import { ZAKIM_WALLPAPERS } from '@/store/themeStore';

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
  delete root.dataset.fonts;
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

describe('THEME_BOOT_SCRIPT wallpaper preload', () => {
  const preload = () => document.head.querySelector<HTMLLinkElement>('link[rel="preload"][as="image"]')?.getAttribute('href');
  beforeEach(() => {
    document.head.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("preloads the Zakim desktop still for Boston's sky phase", () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-23T23:00:00Z')); // 18:00 in Boston
    boot();
    expect(preload()).toBe('/wallpapers/zakim-dark-desktop-dusk.webp');
  });

  it('picks the same file React paints, every hour of a DST day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    for (let h = 0; h < 25; h++) {
      const now = new Date(Date.UTC(2026, 2, 8, 0, 30) + h * 3600_000);
      vi.setSystemTime(now);
      document.head.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
      boot({ state: { mode: 'light', followSystem: false }, version: 3 });
      expect(preload()).toBe(zakimPhaseUrl(ZAKIM_WALLPAPERS.light.imageUrl, bostonPhase(now)));
    }
  });

  it('maps a saved Zakim pick to its phase file too', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-23T15:00:00Z')); // 10:00 in Boston
    boot({ state: { mode: 'dark', followSystem: false, wallpaper: ZAKIM_WALLPAPERS.dark }, version: 3 });
    expect(preload()).toBe('/wallpapers/zakim-dark-desktop-day.webp');
  });

  it('keeps the baked still when the time zone cannot be read', () => {
    const real = Intl.DateTimeFormat;
    (Intl as { DateTimeFormat: unknown }).DateTimeFormat = function () {
      throw new RangeError('no time zone data');
    };
    try {
      boot();
      expect(preload()).toBe('/wallpapers/zakim-dark-desktop.webp');
    } finally {
      Intl.DateTimeFormat = real;
    }
  });

  it('preloads the phone crop on a phone', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    boot();
    expect(preload()).toBe('/wallpapers/zakim-dark-phone.webp');
    expect(root.style.getPropertyValue('--boot-wallpaper')).toBe('url("/wallpapers/zakim-dark-phone.webp")');
  });

  it('leaves --boot-wallpaper unset on the desktop', () => {
    boot();
    expect(root.style.getPropertyValue('--boot-wallpaper')).toBe('');
  });

  it('preloads a picked still wallpaper, and nothing for a live one', () => {
    boot({ state: { mode: 'dark', followSystem: false, wallpaper: { id: 'dark-mountain', type: 'static', theme: 'dark', imageUrl: '/wallpapers/dark-mountainNight.webp' } }, version: 3 });
    expect(preload()).toBe('/wallpapers/dark-mountainNight.webp');
    document.head.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    boot({ state: { mode: 'dark', followSystem: false, wallpaper: { id: 'dark-aurora', type: 'animated', theme: 'dark' } }, version: 3 });
    expect(preload()).toBeUndefined();
  });
});

describe('THEME_BOOT_SCRIPT while the page is still loading', () => {
  const preload = () => document.head.querySelector<HTMLLinkElement>('link[rel="preload"][as="image"]');
  const setReadyState = (value: DocumentReadyState) =>
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => value });
  const size = (w: number, h: number) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
  };

  beforeEach(() => {
    vi.useFakeTimers();
    document.head.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
    setReadyState('loading');
  });
  afterEach(() => {
    vi.useRealTimers();
    setReadyState('complete');
  });

  it('holds the wallpaper and the web font back on a phone until after the load event', () => {
    size(390, 844);
    boot();
    expect(preload()).toBeNull();
    expect(root.style.getPropertyValue('--boot-wallpaper')).toBe('');
    expect(root.dataset.fonts).toBeUndefined();

    window.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(99);
    expect(preload()).toBeNull();
    expect(root.dataset.fonts).toBeUndefined();

    vi.advanceTimersByTime(1);
    expect(preload()?.getAttribute('href')).toBe('/wallpapers/zakim-dark-phone.webp');
    expect(root.style.getPropertyValue('--boot-wallpaper')).toBe('url("/wallpapers/zakim-dark-phone.webp")');
    expect(root.dataset.fonts).toBe('1');
  });

  it('does not hold anything back on a desktop', () => {
    size(1440, 900);
    boot();
    // The desktop file follows Boston's sky, so match any phase.
    expect(preload()?.getAttribute('href')).toMatch(/^\/wallpapers\/zakim-dark-desktop(-\w+)?\.webp$/);
    expect(root.dataset.fonts).toBe('1');
  });

  it('does not wait when the page has already loaded', () => {
    setReadyState('complete');
    size(390, 844);
    boot();
    expect(preload()?.getAttribute('href')).toBe('/wallpapers/zakim-dark-phone.webp');
    expect(root.dataset.fonts).toBe('1');
  });
});
