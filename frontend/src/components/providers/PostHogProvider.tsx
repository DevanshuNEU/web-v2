'use client';

import { useEffect } from 'react';
import { startPostHog } from '@/store/analyticsStore';

/** Longest wait for an idle moment before PostHog loads anyway. */
const IDLE_TIMEOUT_MS = 4000;

/**
 * Starts PostHog once the page has loaded and the main thread is idle, so
 * posthog-js (a dynamic import in startPostHog) never competes with the first
 * frame. startPostHog (store/analyticsStore.ts) skips the download entirely
 * for a visitor who opted out on an earlier visit, and is the same path the
 * opt-in toggle uses, so the choice is honored in one place. Events captured
 * before then are queued there and sent once PostHog is up.
 *
 * Nothing reads PostHog from React context (capturePostHog goes through the
 * store), so this renders nothing and needs no provider around the app.
 */
export function PostHogLoader() {
  useEffect(() => {
    let idleHandle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const whenIdle = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(() => void startPostHog(), { timeout: IDLE_TIMEOUT_MS });
      } else {
        // Safari has no requestIdleCallback; a short delay after load does the same job.
        timer = setTimeout(() => void startPostHog(), 1500);
      }
    };

    if (document.readyState === 'complete') whenIdle();
    else window.addEventListener('load', whenIdle, { once: true });

    return () => {
      window.removeEventListener('load', whenIdle);
      if (idleHandle !== undefined) window.cancelIdleCallback(idleHandle);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, []);

  return null;
}
