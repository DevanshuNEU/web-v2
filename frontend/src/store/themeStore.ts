import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Wallpaper {
  id: string;
  name: string;
  type: "static" | "gradient" | "animated";
  theme: "light" | "dark" | "both";
  thumbnail?: string;
  /** A still of an animated wallpaper, used only for its Preferences thumbnail. */
  previewUrl?: string;
  imageUrl?: string;
  /** A phone-shaped crop of a static wallpaper, used by the phone shell. */
  phoneImageUrl?: string;
  gradientConfig?: {
    colors: string[];
    angle: number;
  };
  animatedConfig?: {
    colors: string[];
    speed: number;
    pattern: "mesh" | "radial" | "wave" | "particles" | "starfield" | "grid";
  };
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

// Default wallpapers
export const DEFAULT_WALLPAPERS: Wallpaper[] = [
  {
    id: "gradient-mesh-light",
    name: "Gradient Flow",
    type: "animated",
    theme: "light",
    animatedConfig: {
      colors: ["#667eea", "#764ba2", "#f093fb"],
      speed: 15,
      pattern: "mesh",
    },
  },
  {
    id: "gradient-mesh-dark",
    name: "Dark Matter",
    type: "animated",
    theme: "dark",
    animatedConfig: {
      colors: ["#0f2027", "#203a43", "#2c5364"],
      speed: 20,
      pattern: "mesh",
    },
  },
];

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

/** Zakim Bridge at dusk (dark) and in early morning (light): the default wallpaper. */
export const ZAKIM_WALLPAPERS: Record<"light" | "dark", Wallpaper> = {
  dark: {
    id: "zakim-dark",
    name: "Zakim",
    type: "static",
    theme: "dark",
    imageUrl: "/wallpapers/zakim-dark-desktop.webp",
    phoneImageUrl: "/wallpapers/zakim-dark-phone.webp",
    thumbnail: "/wallpapers/previews/zakim-dark.webp",
  },
  light: {
    id: "zakim-light",
    name: "Zakim",
    type: "static",
    theme: "light",
    imageUrl: "/wallpapers/zakim-light-desktop.webp",
    phoneImageUrl: "/wallpapers/zakim-light-phone.webp",
    thumbnail: "/wallpapers/previews/zakim-light.webp",
  },
};

/** The wallpaper each theme shows until the visitor picks one. */
const DEFAULT_WALLPAPER_BY_MODE: Record<"light" | "dark", Wallpaper> = ZAKIM_WALLPAPERS;

/** The defaults before Zakim. A saved copy of one of these was never a pick. */
const OLD_DEFAULT_WALLPAPER_IDS = new Set(["dark-signal-grid", "light-mountains"]);

/** The visitor's system theme, or dark when it cannot be read (server, old browsers). */
export function systemMode(): "light" | "dark" {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function defaultWallpaperFor(mode: "light" | "dark"): Wallpaper {
  return DEFAULT_WALLPAPER_BY_MODE[mode];
}

/**
 * Version 2 moved the photo wallpapers from PNG to WebP. The whole wallpaper
 * object is saved, URL included, so a saved pick has to point at the new file.
 */
function withWebpFiles(wallpaper: unknown): unknown {
  if (!wallpaper || typeof wallpaper !== "object") return wallpaper;
  const next = { ...(wallpaper as Record<string, unknown>) };
  for (const key of ["imageUrl", "thumbnail"]) {
    const url = next[key];
    if (typeof url === "string" && url.startsWith("/wallpapers/")) {
      next[key] = url.replace(/\.png$/, ".webp");
    }
  }
  return next;
}

/**
 * Persisted theme migration. Before version 1, mono was the default, so a
 * stored "mono" says nothing about what the visitor wanted. Everyone saved
 * before then moves to the color palette and the blurple accent once; every
 * other saved choice (mode, wallpaper, tint) is kept.
 */
export function migrateTheme(persisted: unknown, version: number): unknown {
  let state = (persisted ?? {}) as Record<string, unknown>;
  if (version < 1) {
    state = { ...state, palette: "color", accentColor: BLURPLE };
  }
  if (version < 2) {
    const byMode = (state.wallpaperByMode ?? {}) as Record<string, unknown>;
    state = {
      ...state,
      wallpaper: withWebpFiles(state.wallpaper),
      wallpaperByMode: Object.fromEntries(
        Object.entries(byMode).map(([mode, wallpaper]) => [mode, withWebpFiles(wallpaper)])
      ),
    };
  }
  if (version < 3) {
    // Version 3: Zakim and amber replace Signal Grid, Mountain Vista and
    // blurple as the defaults, and the theme follows the system setting.
    // A saved blurple was the old default, so it moves to amber; any other
    // accent was a pick and stays. Only light was a deliberate theme choice
    // (dark was the default), so only light visitors keep a fixed theme.
    const accent = typeof state.accentColor === "string" ? state.accentColor.toUpperCase() : "";
    const notOldDefault = (w: unknown) =>
      !(w && typeof w === "object" && OLD_DEFAULT_WALLPAPER_IDS.has(String((w as { id?: unknown }).id)));
    const byMode = (state.wallpaperByMode ?? {}) as Record<string, unknown>;
    const mode = state.mode === "light" ? "light" : "dark";
    state = {
      ...state,
      accentColor: !accent || accent === BLURPLE ? AMBER : state.accentColor,
      followSystem: state.mode !== "light",
      wallpaper: notOldDefault(state.wallpaper) ? state.wallpaper : DEFAULT_WALLPAPER_BY_MODE[mode],
      wallpaperByMode: Object.fromEntries(Object.entries(byMode).filter(([, w]) => notOldDefault(w))),
    };
  }
  return state;
}

type ModeState = Pick<ThemeStore, "mode" | "wallpaper" | "wallpaperByMode">;

/**
 * Switch theme and restore the wallpaper the visitor last picked for it,
 * falling back to the theme default only if they never picked one. The
 * outgoing wallpaper is remembered first, so a pick that predates
 * wallpaperByMode is kept too.
 */
function switchMode(state: ModeState, mode: "light" | "dark"): ModeState {
  const remembered = { ...state.wallpaperByMode };
  if (state.wallpaper && state.wallpaper.theme === state.mode) {
    remembered[state.mode] = state.wallpaper;
  }
  return {
    mode,
    wallpaperByMode: remembered,
    wallpaper: remembered[mode] ?? defaultWallpaperFor(mode),
  };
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
      wallpaper: DEFAULT_WALLPAPER_BY_MODE[FIRST_MODE],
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
          wallpaperByMode:
            wallpaper.theme === "light" || wallpaper.theme === "dark"
              ? { ...state.wallpaperByMode, [wallpaper.theme]: wallpaper }
              : state.wallpaperByMode,
        })),

      setWallpaperTint: (color) => set({ wallpaperTint: color }),
    }),
    {
      name: "portfolio-os-theme", // localStorage key
      // Version 1 made color the default, version 2 moved wallpapers to WebP,
      // version 3 made Zakim, amber and the system theme the defaults; see
      // migrateTheme.
      version: 3,
      migrate: migrateTheme,
      // A visitor who follows the system gets today's system theme on load,
      // whatever was saved last time, so nothing flips after hydration.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<ThemeStore>) };
        if (merged.followSystem === false) return merged;
        const mode = systemMode();
        return mode === merged.mode
          ? { ...merged, followSystem: true }
          : { ...merged, ...switchMode(merged, mode), followSystem: true };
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
