'use client';

/**
 * HomeScreen - paged home screen with sticky dock.
 *
 * No fake status bar: the phone already draws a real one above the browser,
 * so a second clock cost 44px and repeated it. pt-safe clears the notch when
 * the page runs edge to edge (standalone / viewport-fit=cover). pl-safe and
 * pr-safe do the same for the notch on a phone held sideways; both are 0 in
 * portrait.
 *
 * Uses CSS scroll-snap for the horizontal page swipe (perf-friendly, no
 * Framer here per the plan's perf budget). A scroll listener keeps
 * mobileStore.currentPage in sync for PageDots.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useMobileStore } from '@/store/mobileStore';
import { getHomePages } from '@/lib/mobileAppRegistry';
import HomePage from './HomePage';
import AppLibraryPage from './AppLibraryPage';
import PageDots from './PageDots';
import Dock from './Dock';
import IdentityWidget from './IdentityWidget';
import type { AppType } from '../../../../shared/types';

interface HomeScreenProps {
  onOpenApp: (appType: AppType) => void;
  /** True while something covers the home screen. */
  inert?: boolean;
}

export default function HomeScreen({ onOpenApp, inert = false }: HomeScreenProps) {
  // Stable across renders, so a page change mid-swipe re-renders the dots and
  // label without handing every HomePage new props.
  const pages = useMemo(() => getHomePages(), []);
  const currentPage = useMobileStore((s) => s.currentPage);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Sync scroll position → store. One listener for the component's life; it
  // reads the current page from the store, so it writes (and re-renders) only
  // when the rounded page actually changes.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      if (!el.clientWidth) return;
      const page = Math.round(el.scrollLeft / el.clientWidth);
      const { currentPage: shown, setPage } = useMobileStore.getState();
      if (page !== shown) setPage(page);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  // The search glyph by the dots goes to the App Library. It does not focus
  // the field: that would raise the keyboard over the grid.
  const showLibrary = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: pages.length * el.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div inert={inert} className="absolute inset-0 flex flex-col pl-safe pr-safe text-on-wall touch-pan-x">
      <div className="pt-safe flex-shrink-0" />

      {/* Pages */}
      <div
        ref={scrollerRef}
        // A labelled region, so the home grid is a landmark for screen readers.
        role="region"
        aria-label={`Home screen, page ${Math.min(currentPage, pages.length) + 1} of ${pages.length + 1}`}
        className="flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory hide-scrollbar"
      >
        {pages.map((page, i) => (
          <HomePage
            key={i}
            apps={page}
            onOpen={onOpenApp}
            header={i === 0 ? <IdentityWidget onOpen={onOpenApp} /> : undefined}
          />
        ))}
        {/* App Library - the last page. Swipe past the final home page to reach
            the flat all-apps grid + consolidated search. Reports its index as
            pages.length to the scroll listener above. */}
        <AppLibraryPage />
      </div>

      {/* Page dots: one per home page, plus a trailing search button that
          stands for the App Library page and scrolls to it. */}
      <div className="flex-shrink-0 py-2">
        <PageDots count={pages.length} active={currentPage} onLibrary={showLibrary} />
      </div>

      {/* Dock */}
      <div className="flex-shrink-0 pb-safe">
        <Dock onOpen={onOpenApp} />
      </div>
    </div>
  );
}
