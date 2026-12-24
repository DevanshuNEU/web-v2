'use client';

import { useState, useEffect, useLayoutEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useOSStore } from '@/store/osStore';
import Desktop from '@/components/os/Desktop';
import WindowManager from '@/components/os/WindowManager';
import BootSequence from '@/components/os/BootSequence';
import NotificationCenter from '@/components/os/NotificationCenter';
import { DesktopWidgets } from '@/components/widgets/DesktopWidgets';
import PhoneShell from '@/components/mobile/PhoneShell';
import Spotlight from '@/components/os/Spotlight';
import AppSwitcher from '@/components/os/AppSwitcher';
import { hasBootedThisSession, markBootedThisSession } from '@/lib/bootSession';
import { currentPrefersPhoneShell } from '@/lib/shellChoice';
import { whenAppReady } from '@/lib/appRegistry';
import { isFirstVisit, markVisited } from '@/lib/firstVisit';
import { useLaunchpadStore } from '@/store/launchpadStore';
import { useSpotlightStore } from '@/store/spotlightStore';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { useMobileStore } from '@/store/mobileStore';
import { useDesktopDeepLinks, isDeepLinkVisit } from '@/hooks/useDeepLinkSync';

/**
 * localStorage key that marks whether the user has ever visited devOS.
 * Unlike sessionStorage (cleared on tab close), localStorage persists across
 * sessions so About Me only auto-opens on the absolute first visit.
 */

// Phone shell or desktop is decided by lib/shellChoice.ts: narrow windows,
// and touch-first devices with a short side under 500px (a phone held
// sideways), get the phone shell. The desktop sim relies on hover and drag
// interactions that don't work on touch.

export default function DesktopHome() {
  const isBooted   = useOSStore(state => state.isBooted);
  const setBooted  = useOSStore(state => state.setBooted);
  const openWindow = useOSStore(state => state.openWindow);

  // mounted guards against SSR/hydration mismatch — window is undefined on the server
  const [mounted,  setMounted]  = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    // Detect mobile on mount and on resize
    const check = () => setIsMobile(currentPrefersPhoneShell());
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);

    // A deep link came for one window: no intro, no lock screen, and no
    // first-visit About on top of it.
    if (isDeepLinkVisit()) {
      markVisited();
      useMobileStore.getState().unlock();
      setBooted();
    }

    // The boot plays once per browser (lib/bootSession.ts), not once per tab.
    if (hasBootedThisSession()) setBooted();

    // About Me opens by itself on a first visit, on both shells. Start its
    // download now, behind the boot intro or the lock screen.
    if (isFirstVisit()) void whenAppReady('about-me', 0, 0);

    setMounted(true);

    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, [setBooted]);

  // Re-check on a mobile-to-desktop switch: unlocking the phone shell marks
  // the session, and the desktop should not replay the boot after that.
  // Layout effect so BootSequence never paints for a frame.
  useLayoutEffect(() => {
    if (!isMobile && !isBooted && hasBootedThisSession()) setBooted();
  }, [isMobile, isBooted, setBooted]);

  useEffect(() => {
    if (!isBooted) return;
    markBootedThisSession();

    // Auto-open About Me on the very first visit ever.
    // The short delay lets the desktop finish mounting so the window entrance
    // feels smooth rather than appearing mid-animation, and waiting for the
    // app's code means the window opens filled in.
    // The phone shell opens its own. Rotating mid-wait cancels this one.
    if (isMobile || !isFirstVisit()) return;
    let cancelled = false;
    void whenAppReady('about-me', 700, 5000).then(() => {
      if (cancelled) return;
      markVisited();
      // On a slow connection the visitor may have started something already.
      const busy =
        useOSStore.getState().windows.length > 0 ||
        useLaunchpadStore.getState().isOpen ||
        useSpotlightStore.getState().isOpen ||
        useAssistantUiStore.getState().open;
      if (!busy) openWindow('about-me');
    });
    return () => { cancelled = true; };
  }, [isBooted, isMobile, openWindow]);

  // The URL follows the window in front, and Back and Forward move windows.
  useDesktopDeepLinks(mounted && !isMobile);

  // Avoid hydration mismatch — render nothing until client mounts
  if (!mounted) return null;

  // Mobile users get the iOS-style PhoneShell, a parallel devOS that mirrors
  // the macOS shell on phones.
  if (isMobile) return <PhoneShell />;

  return (
    <>
      {/* The intro dissolves over the desktop once it has mounted */}
      <AnimatePresence>{!isBooted && <BootSequence key="boot" />}</AnimatePresence>

      {isBooted && (
        <Desktop
          overlays={
            <>
              <NotificationCenter />
              {/* Spotlight search: Cmd+K, /, the menu bar button or the right-click menu */}
              <Spotlight />
              {/* App switcher: Option+Tab / Option+Shift+Tab cycles open windows */}
              <AppSwitcher />
            </>
          }
        >
          {/* Stage Manager is gone: it covered the desktop icons and repeated
              the dock's running-app dots. The dock and Option+Tab cover it. */}
          <WindowManager />
          <DesktopWidgets />
        </Desktop>
      )}
    </>
  );
}
