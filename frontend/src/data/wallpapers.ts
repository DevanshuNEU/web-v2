import type { Wallpaper } from '@/store/themeStore';
import type { DayPhase } from '@/lib/livingDesktop';

/**
 * The three signature wallpapers, drawn in code for the Zakim pass and baked
 * to WebP: 2880x1800 for the desktop and a 1170x2532 crop for phones (the
 * phone shell reads phoneImageUrl). Thumbnails are 640x400 stills in
 * public/wallpapers/previews, so Preferences never pulls the full files.
 *
 * These are the only wallpapers. The older photos and live canvases are
 * archived in git history; lib/themeBoot.ts and themeStore move anyone who
 * saved one to Zakim.
 */
function signature(
  key: 'zakim' | 'disc' | 'threads',
  name: string,
  theme: 'light' | 'dark'
): Wallpaper {
  return {
    id: `${key}-${theme}`,
    name,
    theme,
    imageUrl: `/wallpapers/${key}-${theme}-desktop.webp`,
    phoneImageUrl: `/wallpapers/${key}-${theme}-phone.webp`,
    thumbnail: `/wallpapers/previews/${key}-${theme}.webp`,
  };
}

/** Zakim Bridge at dusk (dark) and in early morning (light): the default wallpaper. */
export const ZAKIM_WALLPAPERS: Record<'light' | 'dark', Wallpaper> = {
  dark: signature('zakim', 'Zakim', 'dark'),
  light: signature('zakim', 'Zakim', 'light'),
};

/**
 * The flat colors under each signature wallpaper, top, middle and bottom,
 * sampled from the baked files. Painted while the image decodes so the first
 * frame already has the picture's tones instead of a flash of the window
 * color.
 */
export const WALLPAPER_BASE: Record<string, { desktop: string; phone: string }> = {
  'zakim-dark': { desktop: 'linear-gradient(#161f22, #4e4944 50%, #9c6940)', phone: 'linear-gradient(#0e1a1d, #373a3d 50%, #986c47)' },
  'zakim-light': { desktop: 'linear-gradient(#b9c6cb, #c9bfb1 50%, #ddbb98)', phone: 'linear-gradient(#bbcad1, #ceccc5 50%, #c9ac8d)' },
  'disc-dark': { desktop: 'linear-gradient(#131416, #192724 50%, #0c100e)', phone: 'linear-gradient(#131215, #1f322d 50%, #3a2d20)' },
  'disc-light': { desktop: 'linear-gradient(#d6d8d7, #cad7d3 50%, #a9adac)', phone: 'linear-gradient(#ececec, #c6d8d3 50%, #d5ccc0)' },
  'threads-dark': { desktop: 'linear-gradient(#0e1716, #292a2b 50%, #141919)', phone: 'linear-gradient(#1a2220, #1f2323 50%, #261f23)' },
  'threads-light': { desktop: 'linear-gradient(#dee4e0, #c9c7c7 50%, #d0d7d3)', phone: 'linear-gradient(#d3dbd6, #d2d4d2 50%, #d1c8ca)' },
};

/** Every wallpaper on the site, in the order Preferences shows them. */
export const wallpapers: Wallpaper[] = [
  ZAKIM_WALLPAPERS.dark,
  ZAKIM_WALLPAPERS.light,
  signature('disc', 'Pressed disc', 'dark'),
  signature('disc', 'Pressed disc', 'light'),
  signature('threads', '665 queries', 'dark'),
  signature('threads', '665 queries', 'light'),
];

export function getWallpapersForTheme(theme: 'light' | 'dark'): Wallpaper[] {
  return wallpapers.filter(w => w.theme === theme);
}

/** A CSS background for a wallpaper thumbnail. */
export function wallpaperSwatch(wallpaper: Wallpaper | null | undefined): string {
  return wallpaper ? `url(${wallpaper.thumbnail}) center/cover` : 'rgb(var(--color-surface))';
}

/** The image the phone shell paints: the phone crop. */
export function phoneWallpaperUrl(wallpaper: Wallpaper | null | undefined): string | null {
  return wallpaper?.phoneImageUrl ?? null;
}

/**
 * Zakim's desktop picture follows Boston's sky: one baked file per theme and
 * phase, zakim-{theme}-desktop-{phase}.webp (scripts/wallpaper/bake.py). The
 * phase-less zakim-{theme}-desktop.webp stays as the static fallback; it is
 * the same picture as dusk (dark) and dawn (light). The phone keeps its one
 * crop.
 */
const ZAKIM_DESKTOP_URL = /^\/wallpapers\/zakim-(dark|light)-desktop\.webp$/;

/**
 * The file to paint for a wallpaper URL in a given Boston phase: the phase's
 * file for a Zakim desktop URL, the URL unchanged for anything else or when
 * the phase is unknown. Mirrors the URL choice in lib/themeBoot.ts, so the
 * preloaded file is the one React paints.
 */
export function zakimPhaseUrl(url: string | undefined, phase: DayPhase | null): string | undefined {
  if (!url || !phase || !ZAKIM_DESKTOP_URL.test(url)) return url;
  return url.replace(/\.webp$/, `-${phase}.webp`);
}

/** Top, middle and bottom tones of each Zakim phase file, sampled from the bakes. */
export const ZAKIM_PHASE_BASE: Record<'dark' | 'light', Record<DayPhase, string>> = {
  dark: {
    dawn: 'linear-gradient(#10181f, #42434a 50%, #896963)',
    day: 'linear-gradient(#161f23, #3c4448 50%, #596166)',
    dusk: WALLPAPER_BASE['zakim-dark'].desktop,
    night: 'linear-gradient(#090d10, #312f2c 50%, #654430)',
  },
  light: {
    dawn: WALLPAPER_BASE['zakim-light'].desktop,
    day: 'linear-gradient(#adc5d1, #bfcbce 50%, #d8dbd5)',
    dusk: 'linear-gradient(#abb4c4, #c5afa8 50%, #dca17c)',
    night: 'linear-gradient(#a1b3c4, #adb2b6 50%, #c4b7ab)',
  },
};

/** True for the two Zakim wallpapers, the only ones with a sky clock. */
export function isZakimWallpaper(wallpaper: Pick<Wallpaper, 'id'> | null | undefined): boolean {
  return wallpaper?.id === ZAKIM_WALLPAPERS.dark.id || wallpaper?.id === ZAKIM_WALLPAPERS.light.id;
}

/**
 * The flat color painted under a wallpaper while its image decodes. Pass the
 * Boston phase to get the tones of Zakim's phase file on the desktop.
 */
export function wallpaperBase(
  wallpaper: Wallpaper | null | undefined,
  shape: 'desktop' | 'phone',
  phase: DayPhase | null = null
): string | undefined {
  if (!wallpaper) return undefined;
  if (phase && shape === 'desktop' && isZakimWallpaper(wallpaper)) {
    return ZAKIM_PHASE_BASE[wallpaper.theme === 'light' ? 'light' : 'dark'][phase];
  }
  return WALLPAPER_BASE[wallpaper.id]?.[shape];
}
