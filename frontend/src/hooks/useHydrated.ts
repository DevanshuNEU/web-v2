'use client';

import { useSyncExternalStore } from 'react';

const noop = () => () => {};

/**
 * False on the server and during hydration, true on every render after.
 *
 * The phone home screen is server-rendered, so its first client render must
 * match the server's HTML exactly. Anything that depends on the visitor's
 * saved state (their theme's wallpaper, for one) waits for this to turn true.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

/** The first frame has painted by this long after the load event. */
const SETTLE_MS = 100;

let settled = typeof document !== 'undefined' && document.readyState === 'complete';
const waiting = new Set<() => void>();
let armed = false;

function arm() {
  if (armed || settled || typeof window === 'undefined') return;
  armed = true;
  const settle = () =>
    setTimeout(() => {
      settled = true;
      waiting.forEach((notify) => notify());
    }, SETTLE_MS);
  // Hydration can finish after the load event, so it may already have fired.
  if (document.readyState === 'complete') settle();
  else window.addEventListener('load', settle, { once: true });
}

const onSettled = (notify: () => void) => {
  arm();
  waiting.add(notify);
  return () => void waiting.delete(notify);
};

/**
 * Resolves a moment after the window's load event (at once on a page that has
 * settled). For code that should download after the first frame, not beside it.
 */
export function pageSettled(): Promise<void> {
  return new Promise((resolve) => {
    if (settled) return resolve();
    const done = () => {
      waiting.delete(done);
      resolve();
    };
    waiting.add(done);
    arm();
  });
}

/**
 * False on the server and until a moment after the window's load event, true
 * after. For decoration that should not share a slow connection with the first
 * frame (the phone wallpaper).
 */
export function usePageLoaded(): boolean {
  return useSyncExternalStore(onSettled, () => settled, () => false);
}
