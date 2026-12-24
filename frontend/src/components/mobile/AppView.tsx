'use client';

/**
 * AppView - fullscreen wrapper that mounts a single app component with
 * `variant='mobile'`. Handles entrance/exit transition and pull-down-to-close.
 *
 * Only one app is mounted at a time (mobileStore.openAppType). Chrome is one
 * 44px nav bar (plus the safe-area inset): Back on the left when the app has
 * drilled in, the current title in the middle, Ask and Done on the right. It
 * replaces the old fake status bar plus a separate Done row (88px before any
 * content, 132px in drill-in apps). Apps built on MobilePushView hand their
 * title and Back up through AppChromeContext instead of drawing a second bar.
 *
 * The bar is also the pull-down grabber, so the dismiss gesture never fights
 * the app's own scrolling.
 *
 * Immersive (mobileStore.immersive, set only by the platformer in landscape):
 * the bar is not rendered, so the app gets the whole screen and draws its own
 * small way out. The store drops the flag when the app closes or changes.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChevronLeft, MessageSquare } from 'lucide-react';
import { appRegistry, getAppLabel } from '@/lib/appRegistry';
import { getMobileApp } from '@/lib/mobileAppRegistry';
import { useMobileStore } from '@/store/mobileStore';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { usePullToDismiss } from '@/hooks/usePullToDismiss';
import { useHaptics } from '@/hooks/useHaptics';
import { useIsMono } from '@/hooks/usePalette';
import { INSTANT, tween } from '@/lib/motion';
import { motionReady } from '@/lib/motionLoader';
import { focusContainer } from '@/lib/windowFocus';
import ErrorBoundary from '@/components/util/ErrorBoundary';
import AppLoader from '@/components/os/AppLoader';
import { AppChromeContext, type AppChrome, type AppNavState } from './ui/AppChromeContext';
import type { AppType } from '../../../../shared/types';

interface AppComponentProps {
  variant?: 'desktop' | 'mobile';
}

/**
 * Move focus into an app when it opens and back to the icon that opened it
 * when it closes. The icon is read from a store subscription, which runs
 * inside the tap: by the time an effect runs, the home screen is inert and has
 * already lost focus.
 */
function useAppFocus(openAppType: AppType | null) {
  const launcher = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  useEffect(
    () =>
      useMobileStore.subscribe((state, previous) => {
        if (!state.openAppType || previous.openAppType) return;
        const el = document.activeElement;
        launcher.current = el instanceof HTMLElement && el !== document.body ? el : null;
      }),
    []
  );

  useEffect(() => {
    if (openAppType) {
      wasOpen.current = true;
      const view = document.querySelector<HTMLElement>(`[data-app-view="${openAppType}"]`);
      if (view && !view.contains(document.activeElement)) focusContainer(view);
    } else if (wasOpen.current) {
      wasOpen.current = false;
      if (launcher.current?.isConnected) {
        launcher.current.focus({ preventScroll: true });
      } else if (launcher.current?.matches('[data-ask-pill]')) {
        // The Ask AI pill unmounts while an app is open. This is its replacement.
        document.querySelector<HTMLElement>('[data-ask-pill]')?.focus({ preventScroll: true });
      } else if (launcher.current) {
        // A search result is gone once it has opened its app. Go back to the
        // page it was on, not the field: that would bring up the keyboard.
        const library = document.querySelector<HTMLElement>('[data-app-library]');
        if (library) focusContainer(library);
      }
      launcher.current = null;
    }
  }, [openAppType]);
}

export default function AppView() {
  const openAppType = useMobileStore((s) => s.openAppType);
  useAppFocus(openAppType);
  const closeApp = useMobileStore((s) => s.closeApp);
  const immersive = useMobileStore((s) => s.immersive);
  const openAssistant = useAssistantUiStore((s) => s.openAssistant);
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const mono = useIsMono();

  // Navigation handed up by the app's MobilePushView, if it has one.
  const [pushNav, setPushNav] = useState<AppNavState | null>(null);
  const chrome = useMemo<AppChrome>(() => ({ setNav: setPushNav }), []);

  const close = useCallback(() => {
    haptics('light');
    closeApp();
  }, [haptics, closeApp]);

  const { offsetY, handlers } = usePullToDismiss({
    onDismiss: () => {
      haptics('medium');
      closeApp();
    },
  });
  // While a finger holds the bar the view tracks it 1:1; the tween only runs
  // once it lets go (snap home) or the app opens and closes.
  const [dragging, setDragging] = useState(false);

  // Capture the pointer so the drag keeps tracking when the finger leaves the
  // bar; touch-none on the bar stops the browser claiming it as a scroll.
  const onBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    handlers.onPointerDown(e);
  };
  const onBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(false);
    handlers.onPointerUp(e);
  };
  const onBarPointerCancel = () => {
    setDragging(false);
    handlers.onPointerCancel();
  };

  const ink = mono ? 'text-text' : 'text-accent';
  const title = openAppType ? pushNav?.title ?? getMobileApp(openAppType).label : '';

  const motionOn = motionReady();

  return (
    <AnimatePresence>
      {openAppType && (
        <m.div
          key={openAppType}
          data-app-view={openAppType}
          tabIndex={-1}
          role="region"
          aria-label={getMobileApp(openAppType).label}
          // Slides up from below on the slow token and back down on the base
          // one, the same axis the pull-to-close gesture uses. Reduced motion
          // cross-fades in place instead.
          // Before the animation features have loaded (lib/motionLoader.ts) the
          // app starts in place and closes at once, so it is never stuck off screen.
          initial={!motionOn ? false : reduced ? { opacity: 0 } : { y: '100%' }}
          animate={{ opacity: 1, y: offsetY }}
          exit={!motionOn
            ? undefined
            : reduced
              ? { opacity: 0, transition: tween.fast }
              : { y: '100%', transition: tween.base }}
          transition={
            reduced
              ? { opacity: tween.fast, y: INSTANT }
              : dragging
                ? { y: INSTANT }
                : tween.slow
          }
          className="absolute inset-0 z-30 flex flex-col bg-bg text-text overflow-hidden"
        >
          {!immersive && (
            <div
              {...handlers}
              onPointerDown={onBarPointerDown}
              onPointerUp={onBarPointerUp}
              onPointerCancel={onBarPointerCancel}
              // The window color in both themes; the accent Done reads 6.5:1 on
              // it in light mode and 9.9:1 in dark.
              className="relative flex-shrink-0 bg-bg pt-safe border-b border-border/60 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              {/* Grabber: says "pull me down" without taking a row of its own. */}
              <div
                aria-hidden
                className="absolute left-1/2 -translate-x-1/2 w-9 h-1 rounded-full bg-text-secondary/30"
                style={{ top: 'calc(env(safe-area-inset-top) + 4px)' }}
              />
              {/* Side columns grow to their content and share what is left
                  equally, so the title stays centred until it has to truncate. */}
              <nav
                aria-label={`${title} navigation`}
                className="grid h-11 grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center px-1"
              >
                <div className="flex items-center justify-start">
                  {pushNav?.onBack && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={pushNav.onBack}
                      aria-label={pushNav.backLabel ? `Back to ${pushNav.backLabel}` : 'Back'}
                      className={`touch-target flex items-center pr-2 text-body active:opacity-50 transition-opacity ${ink}`}
                    >
                      <ChevronLeft size={26} strokeWidth={2.2} aria-hidden />
                      {pushNav.backLabel && (
                        <span className="max-w-[96px] truncate leading-none">{pushNav.backLabel}</span>
                      )}
                    </button>
                  )}
                </div>

                <div className="min-w-0 px-1 text-center">
                  {/* Not a heading: the app body owns its own h1. */}
                  <span className="block truncate text-body font-semibold text-text">{title}</span>
                </div>

                <div className="flex items-center justify-end">
                  {pushNav?.rightAction}
                  {openAppType !== 'dev-ai' && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        haptics('light');
                        openAssistant();
                      }}
                      aria-label="Ask AI about Devanshu"
                      className="touch-target grid place-items-center text-text-secondary active:opacity-50 transition-opacity"
                    >
                      <MessageSquare size={20} strokeWidth={2} aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={close}
                    className={`touch-target flex items-center justify-center px-3 text-body font-semibold active:opacity-50 transition-opacity ${ink}`}
                  >
                    Done
                  </button>
                </div>
              </nav>
            </div>
          )}

          {/* App body */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <AppChromeContext.Provider value={chrome}>
              <Suspense
                fallback={<AppLoader />}
              >
                <ErrorBoundary key={openAppType} label={getAppLabel(openAppType).title}>
                  <MobileAppHost appType={openAppType} />
                </ErrorBoundary>
              </Suspense>
            </AppChromeContext.Provider>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

function MobileAppHost({ appType }: { appType: AppType }) {
  const reg = appRegistry[appType];
  const Component = reg.component as React.LazyExoticComponent<
    React.ComponentType<AppComponentProps>
  >;
  return <Component variant="mobile" />;
}
