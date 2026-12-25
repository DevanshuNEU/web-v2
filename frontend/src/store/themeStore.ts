import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ZAKIM_WALLPAPERS, wallpapers } from "@/data/wallpapers";

export { ZAKIM_WALLPAPERS };

export interface Wallpaper {
  id: string;
  name: string;
  theme: "light" | "dark";
  thumbnail: string;
  imageUrl: string;
  /** The phone-shaped crop, used by the phone shell. */
  phoneImageUrl: string;
}

export type Palette = "mono" | "color";

interface ThemeStore {
  // State
  /** The theme on screen. Follows the system setting while followSystem is on. */
  mode: "light" | "dark";
  /** True until the visitor picks a theme by hand; then their pick persists. */
  followSystem: boolean;
  palette: Palette;
  accentColor: string;
  wallpaper: Wallpaper | null;
  /** The wallpaper last picked for each theme, restored when the theme switches back. */
  wallpaperByMode: Partial<Record<"light" | "dark", Wallpaper>>;
  wallpaperTint: string | null;

  // Actions
  /** Manual theme switch: turns followSystem off. */
  toggleMode: () => void;
  /** Manual theme pick: turns followSystem off. */
  setMode: (mode: "light" | "dark") => void;
  /** Turn following the system setting on or off. On applies it at once. */
  setFollowSystem: (follow: boolean) => void;
  /** The system setting changed (ThemeProvider). Ignored unless followSystem. */
  applySystemMode: (mode: "light" | "dark") => void;
  setPalette: (palette: Palette) => void;
  setAccent: (color: string) => void;
  setWallpaper: (wallpaper: Wallpaper) => void;
  setWallpaperTint: (color: string) => void;
}

/** Lamp amber from the Zakim wallpaper: the default accent of the color palette. */
export const AMBER = "#FFB964";
/** Amber as text and rings on light surfaces (6.5:1 on the light window). */
export const AMBER_LIGHT_TEXT = "#8A4A08";
/** Amber as a fill on light surfaces, with dark ink on it. */
export const AMBER_LIGHT_FILL = "#FFB14F";
/** The previous default accent. A saved blurple default migrates to amber. */
export const BLURPLE = "#635BFF";

// Preset accent colors. Amber first: it is the default.
export const ACCENT_COLORS = {
  amber: AMBER,
  blue: "#007AFF",
  indigo: "#5E5CE6",
  purple: "#AF52DE",
  pink: "#FF2D55",
  green: "#34C759",
  teal: "#5AC8FA",
  red: "#FF3B30",
};

/** The visitor's system theme, or dark when it cannot be read (server, old browsers). */
export function systemMode(): "light" | "dark" {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function defaultWallpaperFor(mode: "light" | "dark"): Wallpaper {
  return ZAKIM_WALLPAPERS[mode];
}

/**
 * Persisted theme migration. Before version 1, mono was the default, so a
 * stored "mono" says nothing about what the visitor wanted. Everyone saved
 * before then moves to the color palette and the blurple accent once; every
 * other saved choice (mode, tint) is kept. Saved wallpapers are not handled
 * here: restoreWallpapers reads them on every load, whatever the version.
 */
export function migrateTheme(persisted: unknown, version: number): unknown {
  let state = (persisted ?? {}) as Record<string, unknown>;
  if (version < 1) {
    state = { ...state, palette: "color", accentColor: BLURPLE };
  }
  if (version < 3) {
    // Version 3: amber replaces blurple as the default accent, and the theme
    // follows the system setting. A saved blurple was the old default, so it
    // moves to amber; any other accent was a pick and stays. Only light was a
    // deliberate theme choice (dark was the default), so only light visitors
    // keep a fixed theme.
    const accent = typeof state.accentColor === "string" ? state.accentColor.toUpperCase() : "";
    state = {
      ...state,
      accentColor: !accent || accent === BLURPLE ? AMBER : state.accentColor,
      followSystem: state.mode !== "light",
    };
  }
  return state;
}

type ModeState = Pick<ThemeStore, "mode" | "wallpaper" | "wallpaperByMode">;

/**
 * The wallpaper for a theme: the one on screen if it belongs to that theme,
 * else the visitor's pick for the theme, else the same picture as the one on
 * screen in this theme's version (a picked Pressed disc stays Pressed disc),
 * else Zakim.
 */
function wallpaperFor(
  mode: "light" | "dark",
  picks: ModeState["wallpaperByMode"],
  onScreen: Wallpaper | null | undefined
): Wallpaper {
  if (onScreen?.theme === mode) return onScreen;
  return (
    picks[mode] ??
    wallpapers.find((w) => w.theme === mode && w.name === onScreen?.name) ??
    defaultWallpaperFor(mode)
  );
}

/** Switch theme, keeping the wallpaper the visitor picked. */
function switchMode(state: ModeState, mode: "light" | "dark"): ModeState {
  return {
    mode,
    wallpaperByMode: state.wallpaperByMode,
    wallpaper: wallpaperFor(mode, state.wallpaperByMode, state.wallpaper),
  };
}

/** The catalog's wallpaper for a saved value, by id. Retired or unknown: undefined. */
function fromCatalog(saved: unknown): Wallpaper | undefined {
  const id = (saved as { id?: unknown } | null | undefined)?.id;
  return wallpapers.find((w) => w.id === id);
}

/**
 * Read saved wallpapers against the catalog. Only the id is trusted, so a
 * retired file is never requested again. A theme whose saved pick is retired
 * or unknown gets Zakim.
 */
function restoreWallpapers(state: ModeState, mode: "light" | "dark"): ModeState {
  const picks: ModeState["wallpaperByMode"] = {};
  for (const theme of ["light", "dark"] as const) {
    const saved = state.wallpaperByMode?.[theme];
    if (!saved) continue;
    const found = fromCatalog(saved);
    picks[theme] = found?.theme === theme ? found : defaultWallpaperFor(theme);
  }
  const onScreen = fromCatalog(state.wallpaper);
  // A pick saved without the per-theme map stays its theme's pick. Zakim is
  // the default, so it says nothing; a carried version always has a map.
  if (onScreen && onScreen !== defaultWallpaperFor(onScreen.theme) && !Object.keys(picks).length) {
    picks[onScreen.theme] = onScreen;
  }
  return { mode, wallpaperByMode: picks, wallpaper: wallpaperFor(mode, picks, onScreen) };
}

const FIRST_MODE = systemMode();

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      // Initial state: the system theme, until the visitor picks one.
      mode: FIRST_MODE,
      followSystem: true,
      // Color is the default; Mono (black and white) is opt-in.
      palette: "color",
      accentColor: AMBER,
      wallpaper: defaultWallpaperFor(FIRST_MODE),
      wallpaperByMode: {},
      wallpaperTint: null,

      // Actions
      toggleMode: () => get().setMode(get().mode === "light" ? "dark" : "light"),

      setMode: (mode) => set((state) => ({ ...switchMode(state, mode), followSystem: false })),

      setFollowSystem: (follow) =>
        set((state) => {
          if (!follow) return { followSystem: false };
          const mode = systemMode();
          return mode === state.mode
            ? { followSystem: true }
            : { ...switchMode(state, mode), followSystem: true };
        }),

      applySystemMode: (mode) =>
        set((state) =>
          state.followSystem && state.mode !== mode ? switchMode(state, mode) : {}
        ),

      setPalette: (palette) => set({ palette }),

      setAccent: (color) => set({ accentColor: color }),

      setWallpaper: (wallpaper) =>
        set((state) => ({
          wallpaper,
          wallpaperByMode: { ...state.wallpaperByMode, [wallpaper.theme]: wallpaper },
        })),

      setWallpaperTint: (color) => set({ wallpaperTint: color }),
    }),
    {
      name: "portfolio-os-theme", // localStorage key
      // Version 1 made color the default, version 3 made amber and the system
      // theme the defaults (see migrateTheme). Version 4 retired the old
      // wallpapers; merge replaces them and the bump writes that back.
      version: 4,
      migrate: migrateTheme,
      // A visitor who follows the system gets today's system theme on load,
      // whatever was saved last time, so nothing flips after hydration.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<ThemeStore>) };
        const followSystem = merged.followSystem !== false;
        const mode = followSystem ? systemMode() : merged.mode;
        return { ...merged, ...restoreWallpapers(merged, mode), followSystem };
      },
    }
  )
);

// Hook for easier access
export const useTheme = () => {
  const store = useThemeStore();
  return {
    mode: store.mode,
    followSystem: store.followSystem,
    palette: store.palette,
    accentColor: store.accentColor,
    wallpaper: store.wallpaper,
    wallpaperTint: store.wallpaperTint,
    toggleMode: store.toggleMode,
    setMode: store.setMode,
    setFollowSystem: store.setFollowSystem,
    setPalette: store.setPalette,
    setAccent: store.setAccent,
    setWallpaper: store.setWallpaper,
    setWallpaperTint: store.setWallpaperTint,
  };
};
