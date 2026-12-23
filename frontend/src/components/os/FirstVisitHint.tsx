'use client';

/**
 * FirstVisitHint: the one guide a first-time visitor gets.
 *
 * About Me opens by itself, so the visitor already knows who this is. What
 * they cannot see is where everything else lives, so this points at the dock's
 * grid (Launchpad) button. It replaces a welcome toast, an idle nudge and a
 * pulsing dock button that used to arrive alongside it.
 *
 * It sits in the band beside the dock, vertically centred on the grid button.
 * If a window reaches into that band the hint waits, so it never covers a
 * window or its title bar.
 *
 * Shown once per browser: it is marked as seen the moment it appears, then
 * leaves after SHOW_MS, on "Got it", or once the Launchpad opens.
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useOSStore } from '@/store/osStore';
import { getLaunchpadButtonRect } from '@/lib/dockRegistry';
import { MENUBAR_H, DOCK_H } from '@/lib/windowSnap';
import { Z } from '@/lib/zLayers';

export const HINT_SEEN_KEY = 'devos_hint_dismissed';
/** Let About Me open and settle before asking for attention elsewhere. */
export const DELAY_MS = 3500;
export const SHOW_MS = 10_000;

const GAP = 14;           // px between the hint's caret and the grid button
const HINT_W = 210;       // generous width estimate for the overlap check
const HINT_H = 40;

interface Anchor { right: number; centerY: number }

function readAnchor(): Anchor | null {
  const r = getLaunchpadButtonRect();
  if (!r) return null;
  return { right: window.innerWidth - r.left + GAP, centerY: r.top + r.height / 2 };
}

function hasSeenHint(): boolean {
  // No storage means no way to show it only once, so do not show it.
  try { return localStorage.getItem(HINT_SEEN_KEY) !== null; } catch { return true; }
}

function markHintSeen() {
  try { localStorage.setItem(HINT_SEEN_KEY, '1'); } catch { /* storage unavailable */ }
}

export default function FirstVisitHint({ launchpadOpen }: { launchpadOpen: boolean }) {
  const [phase, setPhase] = useState<'waiting' | 'ready' | 'done'>('waiting');
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const reduced = useReducedMotion();
  const windows = useOSStore(s => s.windows);

  useEffect(() => {
    if (hasSeenHint()) { setPhase('done'); return; }
    const timer = setTimeout(() => {
      setAnchor(readAnchor());
      setPhase(p => (p === 'waiting' ? 'ready' : p));
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // The visitor found the Launchpad without help: nothing left to say.
  useEffect(() => {
    if (!launchpadOpen) return;
    markHintSeen();
    setPhase('done');
  }, [launchpadOpen]);

  useEffect(() => {
    if (phase !== 'ready') return;
    const onResize = () => setAnchor(readAnchor());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [phase]);

  const covered = anchor ? windows.some(w => {
    if (!w.isOpen || w.isMinimized) return false;
    const vw = window.innerWidth;
    const box = w.isMaximized
      ? { x: 0, y: MENUBAR_H, width: vw, height: window.innerHeight - MENUBAR_H - DOCK_H }
      : { ...w.position, ...w.size };
    const left = vw - anchor.right - HINT_W;
    const right = vw - anchor.right;
    const top = anchor.centerY - HINT_H / 2;
    const bottom = anchor.centerY + HINT_H / 2;
    return box.x < right && box.x + box.width > left && box.y < bottom && box.y + box.height > top;
  }) : false;

  const show = phase === 'ready' && !!anchor && !covered;

  // The clock runs only while the hint is on screen.
  useEffect(() => {
    if (!show) return;
    markHintSeen();
    const timer = setTimeout(() => setPhase('done'), SHOW_MS);
    return () => clearTimeout(timer);
  }, [show]);

  return (
    <AnimatePresence>
      {show && anchor && (
        <motion.div
          role="status"
          initial={reduced ? { opacity: 0, y: '-50%' } : { opacity: 0, x: -6, y: '-50%' }}
          animate={{ opacity: 1, x: 0, y: '-50%' }}
          exit={reduced ? { opacity: 0, y: '-50%' } : { opacity: 0, x: -6, y: '-50%' }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="fixed"
          style={{ zIndex: Z.hint, right: anchor.right, top: anchor.centerY }}
        >
          <div
            className="relative flex items-center gap-3 rounded-xl border border-border bg-surface/95
                       py-2 pl-3.5 pr-2 text-[13px] font-medium text-text shadow-xl backdrop-blur-xl select-none"
          >
            <span>All apps live here</span>
            <button
              type="button"
              onClick={() => setPhase('done')}
              className="min-h-[24px] rounded-md px-2 py-0.5 text-[12px] text-text-secondary hover:bg-text/10 hover:text-text"
            >
              Got it
            </button>
            {/* Caret pointing right, at the grid button */}
            <span
              aria-hidden
              className="absolute -right-[6px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-r border-t border-border bg-surface"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
