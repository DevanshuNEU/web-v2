'use client';

/**
 * PhoneShell - root component for the iOS-style devOS sibling.
 *
 * Renders inside a 100dvh viewport with the active wallpaper as backdrop.
 * Layer stack (bottom → top):
 *   1. Wallpaper (PhoneWallpaper: the phone crop of the themeStore wallpaper)
 *   2. HomeScreen - always mounted so swipes feel instant
 *   3. AppView    - animates over the home screen when an app is open
 *   4. LockScreen - overlays everything until unlocked
 *
 * On the very first visit (the same flag as the desktop, lib/firstVisit.ts), the lock
 * screen unlocks automatically into About Me after the dramatic moment.
 */

import { useEffect, useLayoutEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useMobileStore, isPhoneHistoryState, syncPhoneHistory } from '@/store/mobileStore';
import { useTheme } from '@/store/themeStore';
import { whenAppReady } from '@/lib/appRegistry';
import { isFirstVisit, markVisited } from '@/lib/firstVisit';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { usePhoneDeepLinks } from '@/hooks/useDeepLinkSync';
import LockScreen from './LockScreen';
import HomeScreen from './HomeScreen';
import AppView from './AppView';
import AssistantSheet from './AssistantSheet';
import PhoneWallpaper from './PhoneWallpaper';
import type { AppType } from '../../../../shared/types';

export default function PhoneShell() {
  const locked = useMobileStore((s) => s.locked);
  const openApp = useMobileStore((s) => s.openApp);
  const appOpen = useMobileStore((s) => s.openAppType !== null);
  const syncLockWithSession = useMobileStore((s) => s.syncLockWithSession);
  const { mode } = useTheme();
  // First, so a deep link opens its app before the first-visit check runs.
  usePhoneDeepLinks();

  // The store's initial lock is read once at module load. If this tab booted
  // on the desktop and was then resized to mobile, skip the lock screen.
  // Layout effect so the stale lock screen never paints.
  useLayoutEffect(() => {
    syncLockWithSession();
  }, [syncLockWithSession]);

  // First-visit auto-open About Me, mirroring components/os/DesktopHome.tsx
  useEffect(() => {
    if (locked) return;
    if (!isFirstVisit()) return;
    let cancelled = false;
    void whenAppReady('about-me', 150, 3000).then(() => {
      if (cancelled) return;
      markVisited();
      // Leave the visitor alone if they already started something.
      const busy =
        useMobileStore.getState().openAppType !== null ||
        useAssistantUiStore.getState().open ||
        // A typed search counts even after focus moves on to its results.
        document.activeElement instanceof HTMLInputElement ||
        !!document.querySelector<HTMLInputElement>('[data-app-library] input')?.value;
      if (!busy) openApp('about-me');
    });
    return () => { cancelled = true; };
  }, [locked, openApp]);

  // System back (Android gesture/button, browser back, Safari's edge swipe)
  // steps back one level instead of leaving the page. Landing on one of our
  // entries means a drill-in was popped (MobilePushView handles that), so the
  // app stays open; landing anywhere else closes it. Pairs with the
  // history.pushState calls in mobileStore and MobilePushView.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPop = (e: PopStateEvent) => {
      syncPhoneHistory(e.state);
      if (isPhoneHistoryState(e.state)) return;
      const { openAppType, closeAppFromPopstate } = useMobileStore.getState();
      if (openAppType) closeAppFromPopstate();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleOpen = (appType: AppType) => openApp(appType);

  return (
    <div
      className={`fixed inset-0 overflow-hidden overscroll-none bg-bg ${mode === 'dark' ? 'dark' : ''}`}
      style={{ height: '100dvh' }}
    >
      {/* Wallpaper layer: the phone crop of the active wallpaper. No scrim:
          labels on it carry the on-wall ink and its halo instead. */}
      <PhoneWallpaper />

      {/* Covered by the lock screen or an app, the home screen is out of reach
          for Tab and screen readers too. */}
      <HomeScreen onOpenApp={handleOpen} inert={locked || appOpen} />

      <AppView />

      {/* Floating assistant - FAB + bottom sheet (self-hides while locked) */}
      <AssistantSheet />

      <AnimatePresence>{locked && <LockScreen />}</AnimatePresence>
    </div>
  );
}
