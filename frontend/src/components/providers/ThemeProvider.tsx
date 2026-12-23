'use client';

import { useEffect } from 'react';
import { useTheme, useThemeStore } from '@/store/themeStore';
import { applyAccent, hexToRgb, resolveAccent, triple } from '@/lib/accent';

/** Graphite wallpaper tint per theme, used in mono. */
const MONO_TINT = { light: '23 34 42', dark: '243 238 228' } as const;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { mode, palette, accentColor, wallpaperTint } = useTheme();

  // Follow the system theme while the visitor has not picked one. The store
  // ignores the change once they have (applySystemMode checks followSystem).
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () =>
      useThemeStore.getState().applySystemMode(query.matches ? 'light' : 'dark');
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');

    // Expose the palette for CSS-level branching ([data-palette="mono"]).
    root.dataset.palette = palette;

    // Amber comes from globals.css per theme; mono and custom accents are
    // written inline (lib/accent.ts).
    applyAccent(root, resolveAccent(mode, palette, accentColor));

    // Wallpaper tint: graphite in mono, the wallpaper's own tint in color.
    if (palette === 'mono') {
      root.style.setProperty('--wallpaper-tint', MONO_TINT[mode]);
    } else if (wallpaperTint) {
      const rgb = hexToRgb(wallpaperTint);
      if (rgb) root.style.setProperty('--wallpaper-tint', triple(rgb));
    }
  }, [mode, palette, accentColor, wallpaperTint]);

  return <>{children}</>;
}
