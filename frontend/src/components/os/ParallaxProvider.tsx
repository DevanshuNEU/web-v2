'use client';

/**
 * ParallaxProvider - one pointer source for the whole desktop's depth drift.
 *
 * Owns a SINGLE passive `pointermove` listener and exposes two normalized
 * MotionValues - nx, ny in roughly [-0.5, 0.5] (clientX/innerWidth - 0.5). Depth
 * consumers (wallpaper, desktop icons) read these via `useParallaxDepth(depth)`
 * and scale them by PARALLAX_BASE * depth, so adding a new parallax plane never
 * adds another global listener.
 *
 * Gating: under reduced motion OR a coarse/touch pointer the listener is never
 * attached, so nx/ny stay at 0 and every downstream spring rests at 0. Both the
 * provider and the consumer hook therefore no-op without any per-component
 * branching. `enabled` says whether drift can happen at all, so a layer can skip
 * its overscan (and any transform) when it cannot. Moves while the tab is
 * hidden are ignored, so nothing is scheduled for a page nobody sees.
 */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMotionValue, useReducedMotion, type MotionValue } from 'framer-motion';
import { isWindowGestureActive } from '@/lib/windowGesture';

interface ParallaxContextValue {
  /** Normalized pointer X offset from viewport center, ~[-0.5, 0.5]. */
  nx: MotionValue<number>;
  /** Normalized pointer Y offset from viewport center, ~[-0.5, 0.5]. */
  ny: MotionValue<number>;
  /** True when the pointer can drive the drift: a fine pointer and motion allowed. */
  enabled: boolean;
}

/** Whether this device has a hovering, precise pointer (a mouse or trackpad). */
function hasFinePointer(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(pointer: fine)').matches;
}

const ParallaxContext = createContext<ParallaxContextValue | null>(null);

export function ParallaxProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const nx = useMotionValue(0);
  const ny = useMotionValue(0);
  // Read on the first render (the desktop only mounts on the client), so a
  // layer that overscans for the drift has its final size from the first frame.
  const [enabled, setEnabled] = useState(() => !reduced && hasFinePointer());

  useEffect(() => {
    const on = !reduced && hasFinePointer();
    setEnabled(on);
    // No-op under reduced motion or coarse/touch pointers: sources rest at 0,
    // so every useParallaxDepth spring rests at 0.
    if (!on) {
      nx.set(0);
      ny.set(0);
      return;
    }

    const onMove = (e: PointerEvent) => {
      // Nothing runs for a hidden tab; hold the wallpaper still while a window
      // is being dragged or resized.
      if (document.hidden || isWindowGestureActive()) return;
      nx.set(e.clientX / window.innerWidth - 0.5);
      ny.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduced, nx, ny]);

  const value = useMemo(() => ({ nx, ny, enabled }), [nx, ny, enabled]);

  return <ParallaxContext.Provider value={value}>{children}</ParallaxContext.Provider>;
}

/** Read the shared normalized pointer MotionValues. Returns null outside a provider. */
export function useParallaxContext(): ParallaxContextValue | null {
  return useContext(ParallaxContext);
}

/** True when pointer parallax is live. False outside a provider. */
export function useParallaxEnabled(): boolean {
  return useContext(ParallaxContext)?.enabled ?? false;
}
