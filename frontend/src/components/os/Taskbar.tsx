'use client';

import React, { useState, useRef, useMemo } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
  type MotionValue,
} from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useOSStore } from '@/store/osStore';
import { useLaunchpadStore } from '@/store/launchpadStore';
import { appRegistry, getPinnedApps, getAppLabel } from '@/lib/appRegistry';
import { openAppWindow } from '@/lib/windowFocus';
import { spring, tween } from '@/lib/motion';
import { registerDockIcon, registerLaunchpadButton, sortDockApps } from '@/lib/dockRegistry';
import { Z } from '@/lib/zLayers';
import AppIcon from './AppIcon';
import { Launchpad } from './Launchpad';
import { LayoutGrid } from 'lucide-react';
import type { AppType } from '../../../../shared/types';
import FirstVisitHint from './FirstVisitHint';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

// Dock glass: the one glass surface besides the identity card. Theme tokens
// from globals.css, so both palettes and both themes share one recipe.
const DOCK_STYLE = {
  background: 'rgb(var(--glass) / 0.58)',
  backdropFilter: 'blur(24px) saturate(150%)',
  WebkitBackdropFilter: 'blur(24px) saturate(150%)',
  boxShadow: '0 0 0 0.5px var(--edge), inset 0 0.5px 0 var(--lit), 0 16px 40px -12px rgb(var(--shade) / 0.55)',
} as const;

const BASE_SIZE = 48;   // resting icon size in px
const MAX_SIZE  = 60;   // max icon size at peak magnification
const MAG_RANGE = 110;  // px radius of magnification effect

/* ------------------------------------------------------------------ */
/*  Magnification hook: a critically damped spring, so icons settle   */
/*  without wobble                                                     */
/* ------------------------------------------------------------------ */

function useDockMagnification(
  mouseX: MotionValue<number>,
  ref: React.RefObject<HTMLDivElement | null>,
  reduced: boolean
) {
  const distance = useTransform(mouseX, (val: number) => {
    const el = ref.current;
    if (!el || val === -1) return MAG_RANGE + 1;
    const rect = el.getBoundingClientRect();
    return Math.abs(val - (rect.left + rect.width / 2));
  });

  // Reduced motion: flat scale, no magnification.
  const scale = useTransform(
    distance,
    [0, MAG_RANGE],
    reduced ? [1, 1] : [MAX_SIZE / BASE_SIZE, 1]
  );
  return useSpring(scale, spring.dock);
}

/* ------------------------------------------------------------------ */
/*  Dock label: shown on hover and on keyboard focus. Centered with     */
/*  framer's x (not Tailwind's -translate-x-1/2): framer writes its own */
/*  inline transform for y/scale, which would wipe Tailwind's.          */
/* ------------------------------------------------------------------ */

function DockLabel({ show, reduced, children }: { show: boolean; reduced: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          aria-hidden
          initial={reduced ? { opacity: 0, x: '-50%' } : { opacity: 0, x: '-50%', y: 4, scale: 0.96 }}
          animate={{ opacity: 1, x: '-50%', y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0, x: '-50%' } : { opacity: 0, x: '-50%', y: 4, scale: 0.96 }}
          transition={tween.fast}
          style={{ transformOrigin: 'center bottom' }}
          className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-6
                     whitespace-nowrap rounded-md bg-window px-2 py-1
                     text-caption font-medium text-text shadow-window"
        >
          {children}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/*  Dock icon                                                          */
/*                                                                     */
/*  Two-layer approach so magnification actually pushes neighbors:     */
/*    outer div: animated WIDTH in the flex layout (pushes others)   */
/*    inner btn: visual SCALE (grows upward via origin-bottom)       */
/* ------------------------------------------------------------------ */

interface DockIconProps {
  appType: AppType;
  mouseX: MotionValue<number>;
  onClick: () => void;
  isRunning: boolean;
  isMinimized?: boolean;
  reduced: boolean;
}

function DockIcon({ appType, mouseX, onClick, isRunning, isMinimized, reduced }: DockIconProps) {
  // ref lives on the outer div so getBoundingClientRect reflects the layout box
  const ref = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const scale = useDockMagnification(mouseX, ref, reduced);

  // Publish this icon's live rect so a minimizing window knows where to genie into.
  React.useEffect(
    () => registerDockIcon(appType, () => ref.current?.getBoundingClientRect() ?? null),
    [appType]
  );

  // Drive the outer div's width from the same scale so flex layout expands
  const layoutWidth = useTransform(scale, (s) => Math.round(s * BASE_SIZE));

  const reg = appRegistry[appType];
  if (!reg) return null;

  const label = getAppLabel(appType);

  return (
    // Outer: layout-affecting width, fixed height = BASE_SIZE
    <motion.div
      ref={ref}
      style={{ width: layoutWidth, height: BASE_SIZE }}
      className="relative flex-shrink-0 flex items-end justify-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Name label: clears the magnified icon */}
      <DockLabel show={hovered || focused} reduced={reduced}>{label.title}</DockLabel>

      {/* Inner: visual scale only, grows upward */}
      <motion.button
        data-magnetic
        data-dock-app={appType}
        style={{ scale, originY: 1 }}
        onClick={onClick}
        // Keyboard focus only: closing a window hands focus back here, and
        // that should not leave a label up for someone using a mouse.
        onFocus={(e) => setFocused(e.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
        className={`relative cursor-pointer transition-opacity duration-fast ${isMinimized ? 'opacity-40' : ''}`}
        aria-label={`${label.title}${isMinimized ? ', minimized' : isRunning ? ', open' : ''}`}
      >
        <AppIcon appType={appType} size={BASE_SIZE} />
      </motion.button>

      {/* Running dot: outside the scaled button so it stays 4px, centered in
          the shelf's 8px bottom padding. Fades and grows in on the fast token;
          centered with framer's x so its scale does not wipe the translate. */}
      <AnimatePresence initial={false}>
        {isRunning && !isMinimized && (
          <motion.span
            key="dot"
            data-running-dot
            aria-hidden
            initial={reduced ? { opacity: 0, x: '-50%' } : { opacity: 0, x: '-50%', scale: 0 }}
            animate={{ opacity: 1, x: '-50%', scale: 1 }}
            exit={reduced ? { opacity: 0, x: '-50%' } : { opacity: 0, x: '-50%', scale: 0 }}
            transition={tween.fast}
            className="pointer-events-none absolute -bottom-1.5 left-1/2 h-1 w-1 rounded-full bg-text"
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Separator                                                          */
/* ------------------------------------------------------------------ */

function DockDivider() {
  return (
    <div
      aria-hidden
      className="h-8 w-px flex-shrink-0 self-center bg-text/15"
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Launchpad button: magnifies + tooltips exactly like a dock icon, */
/*  so the whole dock responds uniformly as the cursor sweeps across.  */
/* ------------------------------------------------------------------ */

interface LaunchpadButtonProps {
  mouseX: MotionValue<number>;
  reduced: boolean;
  open: boolean;
  onToggle: () => void;
}

function LaunchpadButton({ mouseX, reduced, open, onToggle }: LaunchpadButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const scale = useDockMagnification(mouseX, ref, reduced);
  const layoutWidth = useTransform(scale, (s) => Math.round(s * BASE_SIZE));

  // The first-visit hint points at this button, so publish its rect.
  React.useEffect(
    () => registerLaunchpadButton(() => ref.current?.getBoundingClientRect() ?? null),
    []
  );

  return (
    <motion.div
      ref={ref}
      style={{ width: layoutWidth, height: BASE_SIZE }}
      className="relative flex-shrink-0 flex items-end justify-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <DockLabel show={hovered || focused} reduced={reduced}>All apps</DockLabel>

      <motion.button
        data-magnetic
        data-launchpad-button
        style={{ scale, originY: 1, width: BASE_SIZE, height: BASE_SIZE }}
        onClick={onToggle}
        onFocus={(e) => setFocused(e.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
        aria-label="Launchpad, explore all apps"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative flex items-center justify-center rounded-[26%] cursor-pointer transition-colors duration-150 ${
          open ? 'bg-text/20' : 'bg-text/10 hover:bg-text/15'
        }`}
      >
        <LayoutGrid size={22} strokeWidth={1.8} className="text-text" />
      </motion.button>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Taskbar (Dock)                                                     */
/* ------------------------------------------------------------------ */

export default function Taskbar() {
  // Only what the dock draws: one primitive string per open window, in store
  // order. Position, size and zIndex are not in it, so a drag or resize commit
  // leaves the dock alone. Strings compare by value under useShallow.
  const openKeys = useOSStore(
    useShallow(s =>
      s.windows
        .filter(w => w.isOpen)
        .map(w => `${w.appType}|${w.isMinimized ? 1 : 0}|${w.id}`)
    )
  );
  const openWindows = useMemo(
    () => openKeys.map(key => {
      const [appType, minimized, id] = key.split('|');
      return { appType: appType as AppType, isMinimized: minimized === '1', id };
    }),
    [openKeys]
  );

  const launchpadOpen = useLaunchpadStore(s => s.isOpen);
  const setLaunchpadOpen = useLaunchpadStore(s => s.setOpen);
  const mouseX = useMotionValue(-1);
  const reduced = !!useReducedMotion();

  const pinnedApps = sortDockApps(getPinnedApps().map(a => a.appType));
  const pinnedSet = new Set(pinnedApps);
  const runningUnpinned = openWindows.filter(w => !pinnedSet.has(w.appType));

  return (
    <>
      <Launchpad open={launchpadOpen} onClose={() => setLaunchpadOpen(false)} />
      <FirstVisitHint launchpadOpen={launchpadOpen} />

      {/* Dock shelf: overflow-visible so scaled icons show above the shelf */}
      <nav
        aria-label="Dock"
        className="fixed bottom-3 left-1/2 -translate-x-1/2
                   flex items-end gap-2 p-2
                   rounded-[22px] overflow-visible
                   max-w-[calc(100vw-2rem)]"
        style={{ zIndex: Z.dock, ...DOCK_STYLE }}
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(-1)}
      >
        {/* Launchpad button: magnifies + tooltips like a dock icon */}
        <LaunchpadButton
          mouseX={mouseX}
          reduced={reduced}
          open={launchpadOpen}
          onToggle={() => setLaunchpadOpen(!launchpadOpen)}
        />

        <DockDivider />

        {/* Pinned apps */}
        {pinnedApps.map((appType) => {
          const win = openWindows.find(w => w.appType === appType);
          return (
            <DockIcon
              key={appType}
              appType={appType}
              mouseX={mouseX}
              onClick={() => openAppWindow(appType)}
              isRunning={!!win}
              isMinimized={win?.isMinimized}
              reduced={reduced}
            />
          );
        })}

        {/* Running non-pinned apps */}
        {runningUnpinned.length > 0 && (
          <>
            <DockDivider />
            {runningUnpinned.map((win) => (
              <DockIcon
                key={win.id}
                appType={win.appType}
                mouseX={mouseX}
                onClick={() => openAppWindow(win.appType)}
                isRunning
                isMinimized={win.isMinimized}
                reduced={reduced}
              />
            ))}
          </>
        )}
      </nav>
    </>
  );
}
