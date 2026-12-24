'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { reveal, tween, dur } from '@/lib/motion';
import { getLaunchpadApps, getAppLabel } from '@/lib/appRegistry';
import { openAppWindow } from '@/lib/windowFocus';
import { useEscapeLayer } from '@/lib/escapeStack';
import { Z } from '@/lib/zLayers';
import AppIcon from './AppIcon';
import { Search } from 'lucide-react';
import type { AppType } from '../../../../shared/types';

interface LaunchpadProps {
  open: boolean;
  onClose: () => void;
}

/** The four apps a recruiter came for lead the grid. */
const START_HERE: AppType[] = ['about-me', 'projects', 'writing', 'resume', 'contact'];

export function Launchpad({ open, onClose }: LaunchpadProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();

  const allApps = getLaunchpadApps();
  const q = query.trim().toLowerCase();
  const filtered = q
    ? allApps.filter((app) => {
        const label = getAppLabel(app.appType);
        return label.title.toLowerCase().includes(q) || app.appType.includes(q);
      })
    : allApps;
  // One grid, so every row has the same column count; the recruiter four first.
  const ordered: AppType[] = q
    ? filtered.map(a => a.appType)
    : [
        ...START_HERE.filter(t => allApps.some(a => a.appType === t)),
        ...allApps.map(a => a.appType).filter(t => !START_HERE.includes(t)),
      ];

  const handleSelect = (appType: AppType) => {
    // The tile is about to unmount. Focus the element that opened the
    // Launchpad first, so closing the new window returns there.
    returnFocusRef.current?.focus({ preventScroll: true });
    openAppWindow(appType);
    onClose();
    setQuery('');
  };

  /** Close without opening anything: focus returns to the grid button. */
  const dismiss = () => {
    onClose();
    const back = returnFocusRef.current;
    if (back && back.isConnected) setTimeout(() => back.focus(), 0);
  };

  useEffect(() => {
    if (open) {
      const active = document.activeElement;
      returnFocusRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
    setQuery('');
  }, [open]);

  useEscapeLayer(open, dismiss);

  // Keep Tab inside the overlay: it is visually modal, so focus must be too.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const items = [...dialogRef.current.querySelectorAll<HTMLElement>('input, button')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const tile = (appType: AppType) => {
    const label = getAppLabel(appType);
    return (
      <motion.button
        key={appType}
        type="button"
        variants={reveal.item(reduced)}
        onClick={() => handleSelect(appType)}
        title={label.description}
        className="flex flex-col items-center gap-2.5 cursor-pointer group rounded-xl"
      >
        <div className="transition-transform duration-fast ease-out group-hover:scale-110 motion-reduce:group-hover:scale-100">
          <AppIcon appType={appType} size={72} />
        </div>
        <span className="max-w-[96px] truncate select-none text-center text-ui font-medium text-on-wall [text-shadow:var(--on-wall-shadow)]">
          {label.title}
        </span>
        {q && (
          <span className="-mt-1.5 max-w-[120px] text-center text-caption text-on-wall/80 [text-shadow:var(--on-wall-shadow)]">
            {label.description}
          </span>
        )}
      </motion.button>
    );
  };

  const grid = 'grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-7 gap-x-10 sm:gap-x-12 gap-y-8 sm:gap-y-10';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="All apps"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: tween.fast }}
          transition={tween.base}
          className="launchpad-scrim fixed inset-0 flex flex-col items-center overflow-y-auto"
          style={{ zIndex: Z.launchpad }}
          onClick={dismiss}
          onKeyDown={onKeyDown}
        >
          {/* Search bar */}
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? tween.fast : { ...tween.base, delay: dur.fast / 3 }}
            className="mt-12 sm:mt-16 mb-10 sm:mb-12 w-[min(86vw,300px)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex items-center">
              <Search
                size={14}
                strokeWidth={1.75}
                aria-hidden
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search apps"
                aria-label="Search apps"
                // One accent ring on focus, drawn here instead of the global outline.
                // 44px tall on touch so the field is a full finger target.
                data-no-focus-ring
                className="w-full rounded-[10px] bg-window/85 py-2 pl-9 pr-12 text-ui text-text touch:min-h-11
                           shadow-[0_0_0_0.5px_var(--edge)] outline-none placeholder:text-text-secondary
                           focus-visible:shadow-[0_0_0_2px_rgb(var(--color-accent))]"
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded
                             border border-border px-1.5 py-0.5 font-sans
                             text-caption leading-none text-text-secondary">
                esc
              </kbd>
            </div>
          </motion.div>

          {/* App grid: shared reveal variants drive the stagger. */}
          <motion.div
            variants={reveal.container(reduced)}
            initial="hidden"
            animate="show"
            exit={reduced
              ? { opacity: 0, transition: tween.fast }
              : { opacity: 0, scale: 0.98, transition: tween.fast }}
            className="flex flex-col items-center gap-8 px-6 sm:px-8 pb-28 max-w-[900px]"
            onClick={(e) => e.stopPropagation()}
          >
            {ordered.length > 0 && (
              <div role="group" aria-label={q ? 'Results' : 'Apps'} className={grid}>
                {ordered.map(tile)}
              </div>
            )}
          </motion.div>

          {filtered.length === 0 && (
            <p role="status" className="-mt-16 max-w-[320px] text-center text-ui font-medium text-on-wall [text-shadow:var(--on-wall-shadow)] select-none">
              No apps match &ldquo;{query.trim()}&rdquo;. Press ⌘K to search projects and skills, or ask Devanshu.
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
