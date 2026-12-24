'use client';

import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useOSStore } from '@/store/osStore';
import PhoneShell from '@/components/mobile/PhoneShell';
import { hasBootedThisSession, markBootedThisSession } from '@/lib/bootSession';
import { currentPrefersPhoneShell } from '@/lib/shellChoice';
import { pageSettled } from '@/hooks/useHydrated';
import { whenAppReady } from '@/lib/appRegistry';
import { isFirstVisit, markVisited } from '@/lib/firstVisit';
import { useLaunchpadStore } from '@/store/launchpadStore';
import { useSpotlightStore } from '@/store/spotlightStore';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { useMobileStore } from '@/store/mobileStore';

// The desktop is loaded on demand, so a phone never downloads it. The import
// starts as soon as this module runs on a wide screen (see below), in
// parallel with hydration, rather than after it.
const loadDesktop = () => import('@/components/os/DesktopShell');
const DesktopShell = dynamic(loadDesktop, { ssr: false });
if (typeof window !== 'undefined' && !currentPrefersPhoneShell()) void loadDesktop();

// Deep links (hooks/useDeepLinkSync.ts) pull in the post and project lists, so
// the module loads on demand: at once for a desktop or a visit that carries a
// link, and once the page has settled for a phone with a plain URL.
const loadDeepLinks = () => import('@/hooks/useDeepLinkSync');

/** The same test as lib/deepLinkSync.ts hasLinkParams, without importing it. */
const carriesLink = () =>
  window.location.pathname === '/' && /[?&](app|open)=/.test(window.location.search);

/**
 * Which shell this visitor gets: the iOS-style phone shell or the macOS
 * desktop (lib/shellChoice.ts decides; the desktop relies on hover and drag).
 *
 * The server cannot see the screen, so it renders the phone home screen
 * inside a [data-shell="pending"] gate and CSS shows it only on a phone-sized
 * screen (globals.css). A phone therefore paints its name, Resume and Email
 * straight from the HTML, and hydrating keeps that same tree: once mounted the
 * gate turns to "phone" and nothing is re-created. A desktop swaps the hidden
 * phone tree for the desktop shell.
 */
type Shell = 'pending' | 'phone' | 'desktop';

export default function DesktopHome() {
  const isBooted   = useOSStore(state => state.isBooted);
  const setBooted  = useOSStore(state => state.setBooted);
  const openWindow = useOSStore(state => state.openWindow);

  const [shell, setShell] = useState<Shell>('pending');
  const isMobile = shell === 'phone';

  useEffect(() => {
    const check = () => setShell(currentPrefersPhoneShell() ? 'phone' : 'desktop');
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);

    // A deep link came for one window: no intro, no lock screen, and no
    // first-visit About on top of it.
    if (carriesLink()) {
      markVisited();
      useMobileStore.getState().unlock();
      setBooted();
    }

    // The boot plays once per browser (lib/bootSession.ts), not once per tab.
    if (hasBootedThisSession()) setBooted();

    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, [setBooted]);

  // A phone has no boot intro. Mark the session as booted once the phone home
  // is up, so turning a tablet or resizing a window to the desktop does not
  // replay it. Layout effect so BootSequence never paints for a frame.
  useLayoutEffect(() => {
    if (isMobile) {
      markBootedThisSession();
      // The phone lands on its home screen, not in About Me, so this visit
      // counts as the first one.
      markVisited();
      return;
    }
    if (shell === 'desktop' && !isBooted && hasBootedThisSession()) setBooted();
  }, [shell, isMobile, isBooted, setBooted]);

  useEffect(() => {
    if (shell !== 'desktop' || !isBooted) return;
    markBootedThisSession();

    // Auto-open About Me on the very first visit ever.
    // The short delay lets the desktop finish mounting so the window entrance
    // feels smooth rather than appearing mid-animation, and waiting for the
    // app's code means the window opens filled in. Rotating mid-wait cancels it.
    if (!isFirstVisit()) return;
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
  }, [shell, isBooted, openWindow]);

  // The URL follows the window in front, and Back and Forward move windows;
  // a visit to a deep link opens that window (or app, on a phone) once.
  // Per shell: a viewport change hands the URL to the other shell, which opens
  // what it names; the same shell starting again does not open it twice.
  const linksHandled = useRef({ phone: false, desktop: false });
  useEffect(() => {
    if (shell === 'pending') return;
    let stop = () => {};
    let cancelled = false;
    const start = () => {
      void loadDeepLinks().then((links) => {
        if (cancelled) return;
        const handleLoad = !linksHandled.current[shell];
        linksHandled.current[shell] = true;
        stop = shell === 'desktop'
          ? links.startDesktopSync({ handleLoad })
          : links.startPhoneSync({ handleLoad });
      });
    };
    if (shell === 'desktop' || carriesLink()) start();
    else void pageSettled().then(() => { if (!cancelled) start(); });
    return () => {
      cancelled = true;
      stop();
    };
  }, [shell]);

  // About Me opens by itself on a desktop first visit. Start its download
  // now, behind the boot intro.
  useEffect(() => {
    if (shell === 'desktop' && isFirstVisit()) void whenAppReady('about-me', 0, 0);
  }, [shell]);

  if (shell === 'desktop') return <DesktopShell />;

  // Server render, hydration and every phone render: the same element, so
  // the phone tree painted from the HTML is the one that stays.
  return (
    <div data-shell={shell}>
      <PhoneShell />
    </div>
  );
}
