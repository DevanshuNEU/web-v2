'use client';

/**
 * AppLibraryPage - the iOS-style App Library, the LAST scroll-snap page of the
 * home screen (swipe past the final home page to reach it).
 *
 * It consolidates ALL search onto one surface. A pinned search field sits at the
 * top; below it:
 *   - empty query  → a flat 4-col grid of EVERY app (dock apps first, then the
 *                     home pages in order, then anything else), scrollable.
 *   - typed query  → inline Spotlight results (the same shared index / grouping /
 *                     Ask routing the old MobileSpotlight sheet used).
 *
 * Strictly monochrome, calm/editorial, reduced-motion safe. The empty↔results
 * swap is a short cross-fade that collapses to an instant cut when the visitor
 * prefers reduced motion.
 */

import { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { m, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { appRegistry } from '@/lib/appRegistry';
import { getMobileApp, DOCK_ORDER, HOME_PAGES } from '@/lib/mobileAppRegistry';
import { useMobileStore } from '@/store/mobileStore';
import { useIsMono } from '@/hooks/usePalette';
import { tween, withReduced } from '@/lib/motion';
import { motionReady } from '@/lib/motionLoader';
import { useHydrated } from '@/hooks/useHydrated';
import AppIcon from './AppIcon';
import type { AppType } from '../../../../shared/types';

// The results pull in the whole search index (projects, skills, posts), which
// the home screen's first frame never shows. They load on the field's first
// focus, so the chunk is usually in by the time the first letter is typed.
const loadSpotlightResults = () => import('./SpotlightResults');
const SpotlightResults = dynamic(loadSpotlightResults, { ssr: false });

/**
 * Every app in a deliberate flat order: dock apps first (the four a visitor sees
 * without scrolling), then the home pages in their authored order, then any app
 * that lives nowhere else (e.g. browser, help) - de-duped, but complete.
 */
function allAppsInOrder(): AppType[] {
  const seen = new Set<AppType>();
  const ordered: AppType[] = [];
  const add = (appType: AppType) => {
    if (seen.has(appType)) return;
    seen.add(appType);
    ordered.push(appType);
  };
  DOCK_ORDER.forEach(add);
  HOME_PAGES.forEach((page) => page.forEach(add));
  (Object.keys(appRegistry) as AppType[]).forEach(add);
  return ordered;
}

export default function AppLibraryPage() {
  const reduced = useReducedMotion();
  // Until the animation features load (lib/motionLoader.ts) nothing may start hidden.
  const motionOn = motionReady();
  // The home screen is server-rendered and the server has no saved palette,
  // so the first client render uses the default too. This page sits off
  // screen at hydration, so the swap to a saved mono palette is never seen.
  const hydrated = useHydrated();
  const savedMono = useIsMono();
  const mono = hydrated && savedMono;
  const openApp = useMobileStore((s) => s.openApp);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const apps = useMemo(() => allAppsInOrder().map(getMobileApp), []);
  const searching = query.trim().length > 0;

  const clear = () => {
    setQuery('');
    inputRef.current?.focus();
  };

  return (
    <section
      className="snap-start snap-always w-full flex-shrink-0 flex flex-col"
      aria-label="App Library"
      // Takes focus back when an app opened from a search result closes.
      data-app-library
      tabIndex={-1}
    >
      {/* Pinned header: the search field. (The 10px "Library" label was
          dropped: the field and the page dot already say where you are.)
          The input hides its own ring, so the wrapper carries the focus state. */}
      <div className="flex-shrink-0 px-5 pt-4">
        <div
          className={`flex h-11 items-stretch gap-2.5 rounded-2xl pl-4 pr-1 focus-within:ring-2 ${
            mono
              ? 'border border-border bg-surface/70 backdrop-blur focus-within:ring-text/40'
              : 'phone-glass focus-within:ring-accent'
          }`}
        >
          <Search size={16} strokeWidth={1.75} className="shrink-0 self-center text-text-secondary" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => void loadSpotlightResults()}
            placeholder="Search or ask a question"
            // 16px so iOS Safari doesn't zoom on focus (the one phone size
            // off the scale). The input fills the field's full 44px height,
            // so the whole field is the touch target, not a 24px line.
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none text-text placeholder:text-text-secondary"
            data-no-focus-ring
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-label="Search apps or ask a question"
          />
          {searching && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear search"
              className="touch-target shrink-0 self-center grid place-items-center rounded-full text-text-secondary transition-transform duration-fast ease-out active:scale-90"
            >
              <X size={16} strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Body - grid when idle, inline Spotlight results when searching. */}
      <div className="relative mt-2 flex flex-1 flex-col overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {searching ? (
            <m.div
              key="results"
              initial={{ opacity: reduced || !motionOn ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={motionOn ? { opacity: reduced ? 1 : 0 } : undefined}
              transition={withReduced(tween.fast, reduced)}
              className="flex min-h-0 flex-1 flex-col"
            >
              <SpotlightResults query={query} onRan={() => setQuery('')} />
            </m.div>
          ) : (
            <m.div
              key="grid"
              initial={{ opacity: reduced || !motionOn ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={motionOn ? { opacity: reduced ? 1 : 0 } : undefined}
              transition={withReduced(tween.fast, reduced)}
              className="flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-5 pt-5 pb-4"
            >
              <div className="grid grid-cols-4 gap-x-3 gap-y-5">
                {apps.map((app) => (
                  <div key={app.appType} className="flex justify-center">
                    <AppIcon appType={app.appType} onOpen={openApp} label={app.label} />
                  </div>
                ))}
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
