'use client';

/**
 * How much of an element an on-screen keyboard is covering. iOS lays the
 * keyboard over the page and may pan it, so the visible part is measured from
 * the visual viewport. No inset while no keyboard is up.
 */

import { useEffect, useState, type RefObject } from 'react';

export interface Inset {
  top: number;
  bottom: number;
  /** Height of the page that can be seen, keyboard and all. 0 until measured. */
  seen: number;
}

const NONE: Inset = { top: 0, bottom: 0, seen: 0 };

/** A keyboard is taller than this; browser toolbars sliding away are not. */
const KEYBOARD_MIN = 120;

export function useKeyboardInset(ref: RefObject<HTMLElement | null>): Inset {
  const [inset, setInset] = useState<Inset>(NONE);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () => {
      const el = ref.current;
      const layout = document.documentElement.clientHeight;
      const open = viewport.scale < 1.05 && layout - viewport.height > KEYBOARD_MIN;
      let next = { ...NONE, seen: Math.round(Math.min(viewport.height, layout || viewport.height)) };
      if (open && el) {
        const rect = el.getBoundingClientRect();
        next = {
          seen: next.seen,
          top: Math.max(0, Math.round(viewport.offsetTop - rect.top)),
          bottom: Math.max(0, Math.round(rect.bottom - (viewport.offsetTop + viewport.height))),
        };
      }
      setInset(was => (was.seen === next.seen && was.top === next.top && was.bottom === next.bottom ? was : next));
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, [ref]);

  return inset;
}
