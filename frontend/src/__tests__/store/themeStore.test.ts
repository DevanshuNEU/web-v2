import { describe, it, expect, beforeEach } from 'vitest';
import { useThemeStore, defaultWallpaperFor } from '@/store/themeStore';
import { wallpapers } from '@/data/wallpapers';

/**
 * Switching theme must not throw away the wallpaper the visitor picked.
 * Each theme remembers its own pick; a theme with no pick shows its default.
 */

const byId = (id: string) => wallpapers.find((w) => w.id === id)!;

beforeEach(() => {
  useThemeStore.setState({
    mode: 'dark',
    wallpaper: defaultWallpaperFor('dark'),
    wallpaperByMode: {},
  });
});

describe('themeStore wallpaper memory', () => {
  it('keeps the chosen dark wallpaper across a Light and back to Dark round trip', () => {
    const { setWallpaper, setMode } = useThemeStore.getState();
    setWallpaper(byId('disc-dark'));
    setMode('light');
    expect(useThemeStore.getState().wallpaper?.id).toBe('disc-light');
    setMode('dark');
    expect(useThemeStore.getState().wallpaper?.id).toBe('disc-dark');
  });

  it('remembers a pick per theme', () => {
    const s = useThemeStore.getState();
    s.setWallpaper(byId('disc-dark'));
    s.setMode('light');
    s.setWallpaper(byId('threads-light'));
    s.setMode('dark');
    expect(useThemeStore.getState().wallpaper?.id).toBe('disc-dark');
    s.setMode('light');
    expect(useThemeStore.getState().wallpaper?.id).toBe('threads-light');
  });

  it('toggleMode goes through the same memory', () => {
    const s = useThemeStore.getState();
    s.setWallpaper(byId('threads-dark'));
    s.toggleMode();
    expect(useThemeStore.getState().mode).toBe('light');
    s.toggleMode();
    expect(useThemeStore.getState().wallpaper?.id).toBe('threads-dark');
  });

  it('keeps a pick saved before wallpaperByMode existed', () => {
    // An older persisted state: a chosen wallpaper, no per-mode map.
    useThemeStore.setState({ mode: 'dark', wallpaper: byId('disc-dark'), wallpaperByMode: {} });
    const s = useThemeStore.getState();
    s.setMode('light');
    s.setMode('dark');
    expect(useThemeStore.getState().wallpaper?.id).toBe('disc-dark');
  });
});

describe('themeStore system theme', () => {
  beforeEach(() => {
    useThemeStore.setState({ mode: 'dark', followSystem: true, wallpaper: defaultWallpaperFor('dark'), wallpaperByMode: {} });
  });

  it('follows the system while the visitor has not picked a theme', () => {
    useThemeStore.getState().applySystemMode('light');
    expect(useThemeStore.getState().mode).toBe('light');
    expect(useThemeStore.getState().wallpaper?.id).toBe('zakim-light');
  });

  it('stops following once the visitor picks a theme by hand', () => {
    const s = useThemeStore.getState();
    s.setMode('dark');
    expect(useThemeStore.getState().followSystem).toBe(false);
    s.applySystemMode('light');
    expect(useThemeStore.getState().mode).toBe('dark');
  });

  it('toggleMode is a manual pick too', () => {
    useThemeStore.getState().toggleMode();
    expect(useThemeStore.getState().followSystem).toBe(false);
  });
});
