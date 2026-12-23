'use client';

/**
 * WindowManager
 *
 * Renders all open windows and manages their lifecycle.
 * Reads app components from the centralized appRegistry.
 */

import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useOSStore } from '@/store/osStore';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { appRegistry, getAppLabel } from '@/lib/appRegistry';
import ErrorBoundary from '@/components/util/ErrorBoundary';
import { useWindowFocus } from '@/lib/windowFocus';
import { playSound } from '@/hooks/useSoundEffects';
import Window from './Window';
import AppLoader from './AppLoader';
import type { AppType } from '../../../../shared/types';

/**
 * The app inside a window. Memoized on appType alone, so the window chrome
 * re-rendering on every drag or resize commit does not re-render the app.
 */
const AppBody = React.memo(function AppBody({ appType }: { appType: AppType }) {
  const registration = appRegistry[appType];
  if (!registration) return null;
  const AppComponent = registration.component;
  return (
    <Suspense fallback={<AppLoader />}>
      <ErrorBoundary key={appType} label={getAppLabel(appType).title}>
        <AppComponent />
      </ErrorBoundary>
    </Suspense>
  );
});

export default function WindowManager() {
  const windows = useOSStore(state => state.windows);
  const activeWindowId = useOSStore(state => state.activeWindowId);

  // Track which apps we've seen to detect opens/closes
  const previousWindowIds = useRef<Set<string>>(new Set());

  const visibleWindows = useMemo(
    () => windows.filter(w => w.isOpen && !w.isMinimized),
    [windows]
  );

  useWindowFocus(visibleWindows.map(w => w.id), activeWindowId);

  // Stable serialized key for open window IDs to avoid effect re-firing
  const openWindowKey = useMemo(() => {
    const openWindows = windows.filter(w => w.isOpen);
    return openWindows.map(w => w.id).join(',');
  }, [windows]);

  const allOpenWindows = useMemo(
    () => windows.filter(w => w.isOpen),
    [windows]
  );

  // Track app opens and closes.
  // Uses getState() instead of selectors to avoid useSyncExternalStore
  // subscriptions that cause infinite re-render loops in React 19 when
  // the analytics store is updated during the commit phase.
  // Defer analytics tracking out of React's commit phase using setTimeout
  // to prevent useSyncExternalStore tearing detection from causing infinite loops
  useEffect(() => {
    const currentIds = new Set(allOpenWindows.map(w => w.id));
    const previousIds = previousWindowIds.current;

    const newWindows = allOpenWindows.filter(w => !previousIds.has(w.id));
    const closedIds = [...previousIds].filter(id => !currentIds.has(id));

    previousWindowIds.current = currentIds;

    if (newWindows.length === 0 && closedIds.length === 0) return;

    // Defer store updates to avoid triggering useSyncExternalStore during commit
    const timer = setTimeout(() => {
      const { trackAppOpen, trackAppClose } = useAnalyticsStore.getState();
      newWindows.forEach(w => {
        trackAppOpen(w.appType);
        playSound('windowOpen');
      });
      closedIds.forEach(id => {
        const appType = id.split('-').slice(0, -1).join('-') as AppType;
        trackAppClose(appType);
        playSound('windowClose');
      });
    }, 0);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openWindowKey]);

  return (
    // initial={false}: windows restored from the saved layout appear in place
    // instead of flying in again on every load. Windows opened later animate.
    <AnimatePresence mode="popLayout" initial={false}>
      {visibleWindows.map((window) => {
        const registration = appRegistry[window.appType];
        if (!registration) return null;

        return (
          <Window key={window.id} window={window}>
            <AppBody appType={window.appType} />
          </Window>
        );
      })}
    </AnimatePresence>
  );
}
