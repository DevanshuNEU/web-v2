// @vitest-environment jsdom

import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * The color palette with the amber accent is the default. Visitors saved
 * before version 1 move to color once; a saved blurple (the old default)
 * moves to amber at version 3. Choices made after that stick.
 */

const KEY = 'portfolio-os-theme';

async function freshStore() {
  vi.resetModules();
  return import('@/store/themeStore');
}

beforeEach(() => {
  localStorage.clear();
});

describe('migrateTheme', () => {
  it('points saved PNG wallpapers at the WebP files (version 1 to 2)', async () => {
    const { migrateTheme } = await freshStore();
    const png = { id: 'light-desert', imageUrl: '/wallpapers/light-dessert.png', thumbnail: '/wallpapers/light-dessert.png' };
    const live = { id: 'dark-aurora', thumbnail: 'linear-gradient(#000,#111)' };
    const out = migrateTheme({ palette: 'mono', mode: 'light', wallpaper: png, wallpaperByMode: { light: png, dark: live } }, 1) as Record<string, never>;
    const webp = { id: 'light-desert', imageUrl: '/wallpapers/light-dessert.webp', thumbnail: '/wallpapers/light-dessert.webp' };
    expect(out).toMatchObject({ palette: 'mono', wallpaper: webp, wallpaperByMode: { light: webp, dark: live } });
  });


  it('moves a pre-v1 mono visitor to color with amber, keeping mode and wallpaper', async () => {
    const { migrateTheme, AMBER } = await freshStore();
    const wallpaper = { id: 'dark-mountain', name: 'M', type: 'static', theme: 'dark' };
    const out = migrateTheme({ palette: 'mono', accentColor: '#FF9500', mode: 'light', wallpaper }, 0) as Record<string, unknown>;
    expect(out.palette).toBe('color');
    expect(out.accentColor).toBe(AMBER);
    expect(out.mode).toBe('light');
    expect(out.wallpaper).toEqual(wallpaper);
  });

  it('resets the accent of a pre-v1 color visitor to the default', async () => {
    const { migrateTheme, AMBER } = await freshStore();
    const out = migrateTheme({ palette: 'color', accentColor: '#007AFF' }, 0) as Record<string, unknown>;
    expect(out.palette).toBe('color');
    expect(out.accentColor).toBe(AMBER);
  });

  it('moves a saved blurple default to amber and keeps a picked accent (version 2 to 3)', async () => {
    const { migrateTheme, AMBER } = await freshStore();
    expect((migrateTheme({ accentColor: '#635bff' }, 2) as Record<string, unknown>).accentColor).toBe(AMBER);
    expect((migrateTheme({ accentColor: '#FF9500' }, 2) as Record<string, unknown>).accentColor).toBe('#FF9500');
  });

  it('replaces the old default wallpapers with Zakim and keeps picked ones (version 2 to 3)', async () => {
    const { migrateTheme } = await freshStore();
    const grid = { id: 'dark-signal-grid', theme: 'dark' };
    const vista = { id: 'light-mountains', theme: 'light' };
    const out = migrateTheme({ mode: 'dark', wallpaper: grid, wallpaperByMode: { dark: grid, light: vista } }, 2) as Record<string, never>;
    expect((out.wallpaper as { id: string }).id).toBe('zakim-dark');
    expect(out.wallpaperByMode).toEqual({});

    const aurora = { id: 'dark-aurora', theme: 'dark' };
    const kept = migrateTheme({ mode: 'dark', wallpaper: aurora, wallpaperByMode: { dark: aurora } }, 2) as Record<string, never>;
    expect(kept.wallpaper).toEqual(aurora);
    expect(kept.wallpaperByMode).toEqual({ dark: aurora });
  });

  it('keeps a light visitor on light and lets everyone else follow the system (version 2 to 3)', async () => {
    const { migrateTheme } = await freshStore();
    expect((migrateTheme({ mode: 'light' }, 2) as Record<string, unknown>).followSystem).toBe(false);
    expect((migrateTheme({ mode: 'dark' }, 2) as Record<string, unknown>).followSystem).toBe(true);
  });
});

describe('themeStore defaults and persistence', () => {
  it('defaults to the color palette, the amber accent, Zakim and the system theme', async () => {
    const { useThemeStore } = await freshStore();
    const s = useThemeStore.getState();
    expect(s.palette).toBe('color');
    expect(s.accentColor).toBe('#FFB964');
    expect(s.followSystem).toBe(true);
    expect(s.wallpaper?.id).toBe(`zakim-${s.mode}`);
  });

  it('migrates a stored pre-v1 mono blob on load', async () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { palette: 'mono', accentColor: '#FF9500', mode: 'dark' }, version: 0 }));
    const { useThemeStore } = await freshStore();
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().palette).toBe('color');
    expect(useThemeStore.getState().accentColor).toBe('#FFB964');
  });

  it('keeps a Mono choice made after the migration across reloads', async () => {
    const first = await freshStore();
    first.useThemeStore.getState().setPalette('mono');
    const saved = JSON.parse(localStorage.getItem(KEY)!);
    expect(saved.version).toBe(3);
    expect(saved.state.palette).toBe('mono');

    const second = await freshStore();
    await second.useThemeStore.persist.rehydrate();
    expect(second.useThemeStore.getState().palette).toBe('mono');
  });

  it('offers amber as the first accent preset', async () => {
    const { ACCENT_COLORS } = await freshStore();
    expect(Object.keys(ACCENT_COLORS)[0]).toBe('amber');
    expect(ACCENT_COLORS.amber).toBe('#FFB964');
  });
});
