'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Pause when the player looks away: the tab is hidden, or focus leaves the
 * game (another devOS window, a title bar click, Tab out). Give the game's
 * root tabIndex={-1} so a click inside it keeps focus inside. `pause` should
 * do nothing while nothing is running.
 */
export function useAutoPause(rootRef: RefObject<HTMLElement | null>, pause: () => void) {
  const latest = useRef(pause);
  latest.current = pause;
  useEffect(() => {
    const root = rootRef.current;
    const hidden = () => { if (document.hidden) latest.current(); };
    const left = (e: FocusEvent) => {
      if (!root?.contains(e.relatedTarget as Node | null)) latest.current();
    };
    document.addEventListener('visibilitychange', hidden);
    root?.addEventListener('focusout', left);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      root?.removeEventListener('focusout', left);
    };
  }, [rootRef]);
}
