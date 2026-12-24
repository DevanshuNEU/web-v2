import { ZAKIM_WALLPAPERS, type Wallpaper } from '@/store/themeStore';
import type { DayPhase } from '@/lib/livingDesktop';

/**
 * The three signature wallpapers, drawn in code for the Zakim pass and baked
 * to WebP: 2880x1800 for the desktop and a 1170x2532 crop for phones (the
 * phone shell reads phoneImageUrl). Thumbnails are 640x400 stills in
 * public/wallpapers/previews, so Preferences never pulls the full files.
 */
function signature(
  key: 'disc' | 'threads',
  name: string,
  theme: 'light' | 'dark'
): Wallpaper {
  return {
    id: `${key}-${theme}`,
    name,
    type: 'static',
    theme,
    imageUrl: `/wallpapers/${key}-${theme}-desktop.webp`,
    phoneImageUrl: `/wallpapers/${key}-${theme}-phone.webp`,
    thumbnail: `/wallpapers/previews/${key}-${theme}.webp`,
  };
}

/** Zakim with a small thumbnail; the store's copy keeps the full file as its own. */
function zakim(theme: 'light' | 'dark'): Wallpaper {
  return { ...ZAKIM_WALLPAPERS[theme], thumbnail: `/wallpapers/previews/zakim-${theme}.webp` };
}

/** Signature ids, in the order Preferences shows them. */
export const SIGNATURE_IDS = [
  'zakim-dark',
  'zakim-light',
  'disc-dark',
  'disc-light',
  'threads-dark',
  'threads-light',
] as const;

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

export const wallpapers: Wallpaper[] = [
  // -------------------------------------------------------------------------
  // Signature: Zakim (the default in both themes), Pressed disc, 665 queries
  // -------------------------------------------------------------------------
  zakim('dark'),
  zakim('light'),
  signature('disc', 'Pressed disc', 'dark'),
  signature('disc', 'Pressed disc', 'light'),
  signature('threads', '665 queries', 'dark'),
  signature('threads', '665 queries', 'light'),

  // -------------------------------------------------------------------------
  // DARK, static
  // -------------------------------------------------------------------------
  {
    id: 'dark-mountain',
    name: 'Mountain night',
    type: 'static',
    theme: 'dark',
    imageUrl: '/wallpapers/dark-mountainNight.webp',
    thumbnail: '/wallpapers/dark-mountainNight.webp',
  },
  {
    id: 'dark-abstract',
    name: 'Dark abstract',
    type: 'static',
    theme: 'dark',
    imageUrl: '/wallpapers/dark-abstract.webp',
    thumbnail: '/wallpapers/dark-abstract.webp',
  },
  {
    id: 'dark-minimalist',
    name: 'Dark minimalist',
    type: 'static',
    theme: 'dark',
    imageUrl: '/wallpapers/dark-minimilist.webp',
    thumbnail: '/wallpapers/dark-minimilist.webp',
  },

  // -------------------------------------------------------------------------
  // DARK, animated. previewUrl is a real still of the running wallpaper
  // (public/wallpapers/previews), used for the Preferences thumbnail only.
  // -------------------------------------------------------------------------
  {
    id: 'dark-signal-grid',
    name: 'Signal grid',
    type: 'animated',
    theme: 'dark',
    thumbnail: 'linear-gradient(135deg,#07091a 0%,#1a0a2e 50%,#0a1a1f 100%)',
    previewUrl: '/wallpapers/previews/dark-signal-grid.jpg',
    animatedConfig: { colors: ['#f97316', '#06b6d4', '#8b5cf6'], speed: 1, pattern: 'grid' },
  },
  {
    id: 'dark-particles',
    name: 'Neural network',
    type: 'animated',
    theme: 'dark',
    thumbnail: 'linear-gradient(135deg,#0a0a1a 0%,#1a1a3a 50%,#0a1a2a 100%)',
    previewUrl: '/wallpapers/previews/dark-particles.jpg',
    animatedConfig: { colors: ['#4facfe', '#00f2fe'], speed: 1, pattern: 'particles' },
  },
  {
    id: 'dark-starfield',
    name: 'Deep space',
    type: 'animated',
    theme: 'dark',
    thumbnail: 'radial-gradient(circle at center,#1a1a3a 0%,#04040f 100%)',
    previewUrl: '/wallpapers/previews/dark-starfield.jpg',
    animatedConfig: { colors: ['#ffffff', '#aaaaff'], speed: 2.5, pattern: 'starfield' },
  },
  {
    id: 'dark-aurora',
    name: 'Aurora',
    type: 'animated',
    theme: 'dark',
    thumbnail: 'linear-gradient(135deg,#0d1b2a 0%,#1b2838 30%,#0d2b1a 70%,#1a0d2b 100%)',
    previewUrl: '/wallpapers/previews/dark-aurora.jpg',
    animatedConfig: { colors: ['#00d4aa', '#7b2ff7', '#0080ff'], speed: 8, pattern: 'mesh' },
  },

  // -------------------------------------------------------------------------
  // LIGHT, static
  // -------------------------------------------------------------------------
  {
    id: 'light-desert',
    name: 'Desert dunes',
    type: 'static',
    theme: 'light',
    imageUrl: '/wallpapers/light-dessert.webp',
    thumbnail: '/wallpapers/light-dessert.webp',
  },
  {
    id: 'light-abstract',
    name: 'Light abstract',
    type: 'static',
    theme: 'light',
    imageUrl: '/wallpapers/light-abstract.webp',
    thumbnail: '/wallpapers/light-abstract.webp',
  },
  {
    id: 'light-mountains',
    name: 'Mountain vista',
    type: 'static',
    theme: 'light',
    imageUrl: '/wallpapers/light-mountainVista.webp',
    thumbnail: '/wallpapers/light-mountainVista.webp',
  },

  // -------------------------------------------------------------------------
  // LIGHT, animated
  // -------------------------------------------------------------------------
  {
    id: 'light-gradient',
    name: 'Pastel dream',
    type: 'animated',
    theme: 'light',
    thumbnail: 'linear-gradient(135deg,#ffecd2 0%,#fcb69f 30%,#a1c4fd 70%,#c2e9fb 100%)',
    previewUrl: '/wallpapers/previews/light-gradient.jpg',
    animatedConfig: { colors: ['#fcb69f', '#a1c4fd', '#ffecd2', '#c2e9fb'], speed: 5, pattern: 'mesh' },
  },
  {
    id: 'light-particles',
    name: 'Floating dots',
    type: 'animated',
    theme: 'light',
    thumbnail: 'linear-gradient(135deg,#f8f9fa 0%,#e9ecef 100%)',
    previewUrl: '/wallpapers/previews/light-particles.jpg',
    animatedConfig: { colors: ['#007AFF'], speed: 1, pattern: 'particles' },
  },
];

export function getWallpapersForTheme(theme: 'light' | 'dark'): Wallpaper[] {
  return wallpapers.filter(w => w.theme === theme);
}

const SIGNATURE = new Set<string>(SIGNATURE_IDS);

export function isSignatureWallpaper(wallpaper: Pick<Wallpaper, 'id'> | null | undefined): boolean {
  return !!wallpaper && SIGNATURE.has(wallpaper.id);
}

/** Preferences: the three signature wallpapers first, everything else under "More". */
export function groupWallpapersForTheme(theme: 'light' | 'dark'): {
  signature: Wallpaper[];
  more: Wallpaper[];
} {
  const all = getWallpapersForTheme(theme);
  return {
    signature: all.filter(isSignatureWallpaper),
    more: all.filter(w => !isSignatureWallpaper(w)),
  };
}

/**
 * The still to show for a wallpaper in a thumbnail: its small preview file
 * when it has one, else the photo itself. Null for gradient-only wallpapers.
 */
export function wallpaperStill(wallpaper: Wallpaper | null | undefined): string | null {
  if (!wallpaper) return null;
  if (wallpaper.thumbnail?.startsWith('/')) return wallpaper.thumbnail;
  return wallpaper.previewUrl ?? wallpaper.imageUrl ?? null;
}

/** A CSS background for a wallpaper thumbnail: the still, or its gradient. */
export function wallpaperSwatch(wallpaper: Wallpaper | null | undefined): string {
  const still = wallpaperStill(wallpaper);
  if (still) return `url(${still}) center/cover`;
  if (wallpaper?.thumbnail) return wallpaper.thumbnail;
  if (wallpaper?.gradientConfig) {
    const { angle, colors } = wallpaper.gradientConfig;
    return `linear-gradient(${angle}deg, ${colors.join(',')})`;
  }
  if (wallpaper?.animatedConfig) {
    return `linear-gradient(135deg, ${wallpaper.animatedConfig.colors.join(', ')})`;
  }
  return 'rgb(var(--color-surface))';
}

/**
 * The image the phone shell paints: the phone crop when the wallpaper has
 * one, else the desktop file (center-cropped by the caller).
 */
export function phoneWallpaperUrl(wallpaper: Wallpaper | null | undefined): string | null {
  return wallpaper?.phoneImageUrl ?? wallpaper?.imageUrl ?? null;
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

/** The wallpaper a theme shows until the visitor picks one (matches themeStore). */
const DEFAULT_ID = { dark: ZAKIM_WALLPAPERS.dark.id, light: ZAKIM_WALLPAPERS.light.id } as const;

export function getDefaultWallpaper(theme: 'light' | 'dark'): Wallpaper {
  return wallpapers.find(w => w.id === DEFAULT_ID[theme]) ?? getWallpapersForTheme(theme)[0];
}
