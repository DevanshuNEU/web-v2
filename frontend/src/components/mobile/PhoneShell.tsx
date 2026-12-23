'use client';

/**
 * PhoneShell — root component for the iOS-style devOS sibling.
 *
 * Renders inside a 100dvh viewport with the active wallpaper as backdrop.
 * Layer stack (bottom → top):
 *   1. Wallpaper (themeStore)
 *   2. HomeScreen — always mounted so swipes feel instant
 *   3. AppView    — animates over the home screen when an app is open
 *   4. LockScreen — overlays everything until unlocked
 *
 * On the very first visit (the same flag as the desktop, lib/firstVisit.ts), the lock
 * screen unlocks automatically into About Me after the dramatic moment.
 */

import { useEffect, useLayoutEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useMobileStore, isPhoneHistoryState, syncPhoneHistory } from '@/store/mobileStore';
import { useTheme } from '@/store/themeStore';
import { useIsMono } from '@/hooks/usePalette';
import { whenAppReady } from '@/lib/appRegistry';
import { isFirstVisit, markVisited } from '@/lib/firstVisit';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import LockScreen from './LockScreen';
import HomeScreen from './HomeScreen';
import AppView from './AppView';
import AssistantSheet from './AssistantSheet';
import { useWallpaperTone } from './useWallpaperTone';
import type { AppType } from '../../../../shared/types';

export default function PhoneShell() {
  const locked = useMobileStore((s) => s.locked);
  const openApp = useMobileStore((s) => s.openApp);
  const appOpen = useMobileStore((s) => s.openAppType !== null);
  const syncLockWithSession = useMobileStore((s) => s.syncLockWithSession);
  const { wallpaper, mode } = useTheme();
  const mono = useIsMono();
  const tone = useWallpaperTone();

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
      className={`fixed inset-0 overflow-hidden overscroll-none ${mode === 'dark' ? 'dark' : ''}`}
      style={{ height: '100dvh' }}
    >
      {/* Wallpaper layer — its own element so mono can grayscale it without
          touching the foreground UI. */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: wallpaperBackground(wallpaper),
          filter: mono ? 'grayscale(1)' : undefined,
        }}
      />

      {/* Subtle scrim so labels stay legible: darkens dark wallpapers under
          white labels, lightens light ones under dark labels. */}
      <div
        className={`absolute inset-0 pointer-events-none ${tone === 'light' ? 'bg-white/20' : 'bg-black/15'}`}
      />

      {/* Covered by the lock screen or an app, the home screen is out of reach
          for Tab and screen readers too. */}
      <HomeScreen onOpenApp={handleOpen} inert={locked || appOpen} />

      <AppView />

      {/* Floating assistant — FAB + bottom sheet (self-hides while locked) */}
      <AssistantSheet />

      <AnimatePresence>{locked && <LockScreen />}</AnimatePresence>
    </div>
  );
}

function wallpaperBackground(
  wp: ReturnType<typeof useTheme>['wallpaper']
): string {
  if (!wp) {
    return 'linear-gradient(135deg, #0d1117 0%, #0f1923 50%, #1a0f2e 100%)';
  }
  if (wp.imageUrl) return `url(${wp.imageUrl}) center/cover`;
  if (wp.thumbnail) return wp.thumbnail;
  if (wp.gradientConfig) {
    const { colors, angle } = wp.gradientConfig;
    return `linear-gradient(${angle}deg, ${colors.join(', ')})`;
  }
  if (wp.animatedConfig) {
    // Static fallback for animated wallpapers — phone shell doesn't paint
    // the animated canvas (perf budget).
    return `linear-gradient(135deg, ${wp.animatedConfig.colors.join(', ')})`;
  }
  return 'linear-gradient(135deg, #0d1117 0%, #0f1923 50%, #1a0f2e 100%)';
}
