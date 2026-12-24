/**
 * Central motion tokens for the OS shell.
 *
 * One curve (`ease.out`), three durations (`dur`) and the tweens built from
 * them. CSS mirrors them as --ease-out and --dur-* in globals.css, and
 * Tailwind as `ease-out` and `duration-fast/base/slow`. Nothing in the shell
 * overshoots: the springs below are all critically damped.
 *
 * Components read `useReducedMotion()` from framer-motion directly and swap to
 * `INSTANT` (or skip the effect entirely, e.g. canvas rAF loops) when the user
 * has "Reduce Motion" enabled at the OS level.
 */

import type { Transition, Variants } from 'framer-motion';

/**
 * Spring presets. Every one is critically damped or a touch over (damping at
 * or above 2 * sqrt(stiffness * mass)), so nothing in the shell overshoots or
 * wobbles. The shell itself prefers `tween`; these stay for physical inputs
 * (dock magnification follows the pointer) and for older importers.
 */
export const spring = {
  /** Window open / position / focus motion. */
  window: { type: 'spring', damping: 22, stiffness: 120, mass: 0.8 },
  /** Window layout (resize / maximize) motion. */
  windowLayout: { type: 'spring', damping: 24, stiffness: 140, mass: 0.9 },
  /** Dock magnification smoothing: follows the pointer, settles in ~200 ms. */
  dock: { damping: 25, stiffness: 300, mass: 0.5 },
  /** Genie minimize / restore toward the dock icon. */
  genie: { type: 'spring', damping: 28, stiffness: 210, mass: 0.9 },
  /** Magnetic hover pull + settle on flat buttons. */
  magnetic: { type: 'spring', damping: 18, stiffness: 260, mass: 0.3 },
  /** Shared pointer-parallax depth drift (calm, slow drift). */
  parallax: { damping: 30, stiffness: 350, mass: 0.5 },
  /** Assistant orb / panel entrance, phone sheets. */
  bubble: { type: 'spring', damping: 26, stiffness: 240, mass: 0.7 },
} satisfies Record<string, Transition>;

/**
 * The one easing curve: fast out, long settle, no overshoot. Mirrored in
 * globals.css as --ease-out and in Tailwind as the default `ease` and
 * `ease-out` classes, so CSS and framer-motion move the same way.
 */
export const ease = {
  out: [0.25, 1, 0.5, 1],
  /** @deprecated Same curve as `out`; kept so older imports keep working. */
  stripe: [0.25, 1, 0.5, 1],
} as const;

/**
 * The three durations, in seconds (framer-motion's unit). Mirrored in
 * globals.css as --dur-fast, --dur-base and --dur-slow, and in Tailwind as
 * `duration-fast`, `duration-base` and `duration-slow`.
 *
 * - fast: micro feedback (hover, press, a close).
 * - base: components (a window opening, a menu, Spotlight).
 * - slow: spatial moves (minimize to the dock, phone screens sliding).
 */
export const dur = {
  fast: 0.15,
  base: 0.28,
  slow: 0.42,
} as const;

/** Ready-made tweens on the one curve. Prefer these over springs in the shell. */
export const tween = {
  fast: { type: 'tween', duration: dur.fast, ease: ease.out },
  base: { type: 'tween', duration: dur.base, ease: ease.out },
  slow: { type: 'tween', duration: dur.slow, ease: ease.out },
} satisfies Record<string, Transition>;

/**
 * Release physics for a dragged sheet or pushed screen snapping home: a
 * slightly overdamped spring (damping above 2 * sqrt(stiffness)), so it keeps
 * the finger's velocity and settles without bouncing. Pass as `dragTransition`.
 */
export const dragSettle = { bounceStiffness: 300, bounceDamping: 36 } as const;

/** Collapses any animation to no perceptible motion (reduced-motion path). */
export const INSTANT: Transition = { duration: 0 };

/** Pick a transition based on the reduced-motion flag. */
export function withReduced(t: Transition, reduced: boolean | null): Transition {
  return reduced ? INSTANT : t;
}

// ---------------------------------------------------------------------------
// Premium-restrained interaction tokens (Linear/Kowalski register).
// All consumers gate on useReducedMotion() AND a fine pointer.
// ---------------------------------------------------------------------------

/** Max px a magnetic element translates toward the cursor. Deliberately small. */
export const MAGNETIC_MAX = 6;
/** Fraction of the pointer offset applied to a magnetic element. */
export const MAGNETIC_PULL = 0.3;

/** Base px drift of the deepest parallax layer (wallpaper). */
export const PARALLAX_BASE = 20;
/**
 * Parallax depth factors. Lower = closer to the viewer = drifts LESS, giving
 * a subtle sense of 3D depth on pointer move. Wallpaper drifts most.
 */
export const PARALLAX_DEPTH = {
  wallpaper: 1.0,
  mid: 0.35,
  foreground: 0.12,
} as const;

/**
 * Shared staggered-reveal variants. The container orchestrates; each item
 * fades/rises in. Pass the reduced-motion flag so both collapse to instant.
 */
export const reveal = {
  container: (reduced: boolean | null): Variants => ({
    hidden: {},
    show: {
      transition: reduced
        ? { staggerChildren: 0 }
        : { staggerChildren: 0.04, delayChildren: 0.04 },
    },
  }),
  item: (reduced: boolean | null): Variants =>
    reduced
      ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
      : {
          // Full `transform` strings (not framer's y/scale shorthands) so the
          // shell-wide mount reveal composites on the GPU and stays smooth even
          // when the window is mid-mount and the main thread is busy.
          hidden: { opacity: 0, transform: 'translateY(8px) scale(0.97)' },
          show: {
            opacity: 1,
            transform: 'translateY(0px) scale(1)',
            transition: tween.base,
          },
        },
};
