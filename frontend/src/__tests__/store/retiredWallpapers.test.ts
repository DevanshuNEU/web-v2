// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useThemeStore } from '@/store/themeStore';
import { wallpapers } from '@/data/wallpapers';
import { THEME_BOOT_SCRIPT } from '@/lib/themeBoot';

/**
 * The old wallpapers are archived. A browser that still has one saved, or any
 * id the site does not know, gets Zakim: before first paint (lib/themeBoot.ts)
 * and in the store.
 */

const KEY = 'portfolio-os-theme';

/** Every retired id that was ever saved, plus one that never existed. */
const RETIRED = [
  'dark-mountain', 'dark-abstract', 'dark-minimalist',
  'dark-signal-grid', 'dark-particles', 'dark-starfield', 'dark-aurora',
  'light-desert', 'light-abstract', 'light-mountains', 'light-gradient', 'light-particles',
  'gradient-mesh-light', 'gradient-mesh-dark', 'gradient-flow-light',
  'dark-matter', 'midnight-city', 'ocean-light', 'purple-dream', 'sunset-light',
  'no-such-wallpaper',
];

const MODES = ['dark', 'light'] as const;
type Mode = (typeof MODES)[number];
const other = (mode: Mode): Mode => (mode === 'dark' ? 'light' : 'dark');

/** A saved wallpaper object as the old store wrote it. */
const old = (id: string, theme: Mode) => ({
  id, name: id, type: 'static', theme,
  imageUrl: `/wallpapers/${id}.webp`, thumbnail: `/wallpapers/${id}.webp`,
});

const realMatchMedia = window.matchMedia;
function systemIs(mode: Mode) {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('light') && mode === 'light',
    media: q, addEventListener() {}, removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

/** What the boot script preloads for the saved blob, without its sky phase. */
function preloaded(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: width < 768 ? 844 : 900 });
  document.head.querySelectorAll('link[rel="preload"]').forEach((l) => l.remove());
  new Function(THEME_BOOT_SCRIPT)();
  return document.head
    .querySelector('link[rel="preload"][as="image"]')
    ?.getAttribute('href')
    ?.replace(/-(dawn|day|dusk|night)\.webp$/, '.webp');
}

async function load(state: object, version = 3) {
  localStorage.setItem(KEY, JSON.stringify({ state, version }));
  await useThemeStore.persist.rehydrate();
}

const shown = () => useThemeStore.getState().wallpaper?.id;

beforeEach(() => {
  localStorage.clear();
  systemIs('dark');
  useThemeStore.setState({ mode: 'dark', followSystem: true, wallpaper: null, wallpaperByMode: {} });
});
afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe.each(RETIRED)('a saved %s', (id) => {
  it.each(MODES)('is Zakim in %s and stays Zakim across theme switches', async (mode) => {
    const state = {
      mode, followSystem: false,
      wallpaper: old(id, mode),
      wallpaperByMode: { dark: old(id, 'dark'), light: old(id, 'light') },
    };
    localStorage.setItem(KEY, JSON.stringify({ state, version: 3 }));
    expect(preloaded(1440)).toBe(`/wallpapers/zakim-${mode}-desktop.webp`);
    expect(preloaded(390)).toBe(`/wallpapers/zakim-${mode}-phone.webp`);

    await load(state);
    expect(shown()).toBe(`zakim-${mode}`);
    useThemeStore.getState().toggleMode();
    expect(shown()).toBe(`zakim-${other(mode)}`);
    useThemeStore.getState().toggleMode();
    expect(shown()).toBe(`zakim-${mode}`);
  });

  it.each(MODES)('is Zakim when the system setting is %s', async (mode) => {
    systemIs(mode);
    const state = { mode: other(mode), followSystem: true, wallpaper: old(id, other(mode)) };
    localStorage.setItem(KEY, JSON.stringify({ state, version: 3 }));
    expect(preloaded(1440)).toBe(`/wallpapers/zakim-${mode}-desktop.webp`);
    await load(state);
    expect(shown()).toBe(`zakim-${mode}`);
    useThemeStore.getState().applySystemMode(other(mode));
    expect(shown()).toBe(`zakim-${other(mode)}`);
  });
});

describe('saved choices', () => {
  const byId = (id: string) => wallpapers.find((w) => w.id === id)!;

  it('leaves no retired id in storage after loading', async () => {
    await load({
      mode: 'light', followSystem: false,
      wallpaper: old('light-particles', 'light'),
      wallpaperByMode: { light: old('light-particles', 'light'), dark: old('dark-aurora', 'dark') },
    });
    const saved = localStorage.getItem(KEY)!;
    expect(saved).not.toMatch(/particles|aurora/);
    expect(JSON.parse(saved).state.wallpaper.id).toBe('zakim-light');
  });

  it.each(['disc', 'threads'])('keeps a picked %s through theme and system changes', async (design) => {
    await load({ mode: 'dark', followSystem: true, wallpaper: byId(`${design}-dark`), wallpaperByMode: { dark: byId(`${design}-dark`) } });
    const s = useThemeStore.getState();
    s.applySystemMode('light');
    expect(shown()).toBe(`${design}-light`);
    s.applySystemMode('dark');
    expect(shown()).toBe(`${design}-dark`);
    s.toggleMode();
    expect(shown()).toBe(`${design}-light`);
  });

  it('keeps a different pick for each theme, on load too', async () => {
    systemIs('light');
    const state = {
      mode: 'dark', followSystem: true,
      wallpaper: byId('disc-dark'),
      wallpaperByMode: { dark: byId('disc-dark'), light: byId('threads-light') },
    };
    localStorage.setItem(KEY, JSON.stringify({ state, version: 3 }));
    expect(preloaded(1440)).toBe('/wallpapers/threads-light-desktop.webp');
    await load(state);
    expect(shown()).toBe('threads-light');
    useThemeStore.getState().toggleMode();
    expect(shown()).toBe('disc-dark');
  });

  it('carries a pick into the other theme on load, in the boot script and the store', async () => {
    systemIs('light');
    const state = { mode: 'dark', followSystem: true, wallpaper: byId('disc-dark'), wallpaperByMode: { dark: byId('disc-dark') } };
    localStorage.setItem(KEY, JSON.stringify({ state, version: 3 }));
    expect(preloaded(390)).toBe('/wallpapers/disc-light-phone.webp');
    await load(state);
    expect(shown()).toBe('disc-light');
  });

  it('keeps a pick saved without the per-theme map once the other theme gets its own', async () => {
    await load({ mode: 'dark', followSystem: false, wallpaper: byId('disc-dark') });
    const s = useThemeStore.getState();
    s.toggleMode();
    s.setWallpaper(byId('threads-light'));
    s.toggleMode();
    expect(shown()).toBe('disc-dark');
  });

  it('does not count the saved Zakim default as a pick', async () => {
    await load({ mode: 'dark', followSystem: false, wallpaper: byId('zakim-dark'), wallpaperByMode: {} });
    const s = useThemeStore.getState();
    s.toggleMode();
    s.setWallpaper(byId('disc-light'));
    s.toggleMode();
    expect(shown()).toBe('disc-dark');
  });

  it('reads the files from the catalog, never from storage', async () => {
    const stale = { ...byId('disc-dark'), imageUrl: '/wallpapers/gone.png' };
    await load({ mode: 'dark', followSystem: false, wallpaper: stale });
    expect(useThemeStore.getState().wallpaper).toEqual(byId('disc-dark'));
  });
});
