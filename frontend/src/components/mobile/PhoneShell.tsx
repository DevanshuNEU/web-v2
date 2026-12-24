'use client';

/**
 * PhoneShell - root component for the iOS-style devOS sibling.
 *
 * Renders inside a 100dvh viewport with the active wallpaper as backdrop.
 * Layer stack (bottom → top):
 *   1. Wallpaper (PhoneWallpaper: the phone crop of the themeStore wallpaper)
 *   2. HomeScreen - always mounted so swipes feel instant
 *   3. AppView    - animates over the home screen when an app is open
 *   4. LockScreen - only after an explicit lock; a visit never starts locked
 *
 * The home screen is server-rendered (components/os/DesktopHome.tsx), so a
 * visitor lands on the identity widget with Resume and Email from the HTML,
 * before any script runs. Nothing here may render differently on the server
 * and on the first client render.
 */

import { lazy, Suspense, useEffect } from 'react';
import { AnimatePresence, LazyMotion } from 'framer-motion';
import { useMobileStore, isPhoneHistoryState, syncPhoneHistory } from '@/store/mobileStore';
import { pageSettled } from '@/hooks/useHydrated';
import HomeScreen from './HomeScreen';
import AppView from './AppView';
import AssistantSheet from './AssistantSheet';
import PhoneWallpaper from './PhoneWallpaper';
import type { AppType } from '../../../../shared/types';

// The shell animates with the light `m` component; LazyMotion fetches the
// animation features once the page has settled, not in the first download.
const loadMotionFeatures = () =>
  pageSettled().then(() => import('@/lib/motionFeatures')).then((mod) => mod.default);

// Only an explicit lock shows it, so it stays out of the first download.
const LockScreen = lazy(() => import('./LockScreen'));

export default function PhoneShell() {
  const locked = useMobileStore((s) => s.locked);
  const openApp = useMobileStore((s) => s.openApp);
  const appOpen = useMobileStore((s) => s.openAppType !== null);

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
    <LazyMotion features={loadMotionFeatures}>
      <div
        // The theme's dark class sits on <html> (lib/themeBoot.ts, ThemeProvider).
        className="fixed inset-0 overflow-hidden overscroll-none bg-bg"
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

        <Suspense fallback={null}>
          <AnimatePresence>{locked && <LockScreen />}</AnimatePresence>
        </Suspense>
      </div>
    </LazyMotion>
  );
}
