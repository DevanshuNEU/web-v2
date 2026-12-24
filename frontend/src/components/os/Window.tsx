'use client';

import React from 'react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { X, Minus, Square } from 'lucide-react';
import { useOSStore } from '@/store/osStore';
import { useIsMono } from '@/hooks/usePalette';
import { INSTANT, dur, ease, tween } from '@/lib/motion';
import { getDockIconRect } from '@/lib/dockRegistry';
import { DOCK_H } from '@/lib/windowSnap';
import { DEFAULT_MIN_SIZE, menuBarHeight, type ResizeDir } from '@/lib/windowGeometry';
import { appRegistry, getAppLabel } from '@/lib/appRegistry';
import { useWindowDrag } from '@/hooks/useWindowDrag';
import { useWindowResize } from '@/hooks/useWindowResize';
import CopyLinkButton from '@/components/os/CopyLinkButton';
import type { WindowState } from '../../../../shared/types';

interface WindowProps {
  window: WindowState;
  children: React.ReactNode;
}

// Traffic lights in macOS order: a fill and a deeper glyph that shows on
// hover. Every light gets the same dark hairline, so it holds its edge on
// both window colors.
const TRAFFIC_LIGHTS = [
  { kind: 'close', Icon: X, size: 8, fill: 'oklch(0.68 0.20 27)', glyph: 'oklch(0.45 0.12 27)' },
  { kind: 'minimize', Icon: Minus, size: 8, fill: 'oklch(0.84 0.16 84)', glyph: 'oklch(0.50 0.11 84)' },
  { kind: 'maximize', Icon: Square, size: 6, fill: 'oklch(0.76 0.19 145)', glyph: 'oklch(0.45 0.12 145)' },
] as const;

const LIGHT_HAIRLINE = 'inset 0 0 0 0.5px rgb(0 0 0 / 0.18)';

/** All three lights on a window that is not in front (color palette). */
const INACTIVE_LIGHT = 'rgb(var(--color-text) / 0.22)';

// Invisible resize hit areas: 6px edges and 12px corners that straddle the
// window border, like macOS. Corners come last so they sit above the edges.
const RESIZE_HANDLES: { dir: ResizeDir; className: string }[] = [
  { dir: 'n', className: '-top-[3px] left-3 right-3 h-1.5 cursor-ns-resize' },
  { dir: 's', className: '-bottom-[3px] left-3 right-3 h-1.5 cursor-ns-resize' },
  { dir: 'e', className: '-right-[3px] top-3 bottom-3 w-1.5 cursor-ew-resize' },
  { dir: 'w', className: '-left-[3px] top-3 bottom-3 w-1.5 cursor-ew-resize' },
  { dir: 'nw', className: '-top-1 -left-1 w-3 h-3 cursor-nwse-resize' },
  { dir: 'ne', className: '-top-1 -right-1 w-3 h-3 cursor-nesw-resize' },
  { dir: 'sw', className: '-bottom-1 -left-1 w-3 h-3 cursor-nesw-resize' },
  { dir: 'se', className: '-bottom-1 -right-1 w-3 h-3 cursor-nwse-resize' },
];

// Open: 280 ms on the shell curve from 97% and 8 px down, no overshoot.
const OPEN_FROM = { opacity: 0, scale: 0.97, y: 8 } as const;

// Close: 150 ms on the same curve, settling to 98% as it fades. It leaves x
// and y alone, so a window closed mid-drag fades where it is instead of
// sliding back toward its stored spot (y holds the drag offset until release).
const CLOSE_TO = { opacity: 0, scale: 0.98, transition: tween.fast } as const;

// Minimize: the window flies into its dock icon on the slow token and fades
// over the last stretch, so the flight reads before it disappears.
const GENIE_TRANSITION = {
  ...tween.slow,
  opacity: { ...tween.fast, delay: dur.slow - dur.fast },
};

const LIGHT_TRANSITION = `background-color ${dur.fast * 1000}ms cubic-bezier(${ease.out.join(', ')})`;

export default function Window({ window, children }: WindowProps) {
  const closeWindow = useOSStore(state => state.closeWindow);
  const focusWindow = useOSStore(state => state.focusWindow);
  const minimizeWindow = useOSStore(state => state.minimizeWindow);
  const maximizeWindow = useOSStore(state => state.maximizeWindow);
  const isActive = useOSStore(state => state.activeWindowId === window.id);
  // Set while the genie flies the window into the dock, so a titlebar press
  // cannot stop that animation (its promise would never settle).
  const genieRef = React.useRef(false);
  const { x, y, snapPreview, layoutKey, titlebarProps } = useWindowDrag(window, { busyRef: genieRef });
  const minSize = appRegistry[window.appType]?.minSize ?? DEFAULT_MIN_SIZE;
  const reduced = useReducedMotion();
  const controls = useAnimationControls();
  const elRef = React.useRef<HTMLDivElement>(null);
  const { isResizing, handleProps } = useWindowResize(window, elRef, minSize, { busyRef: genieRef });
  const mono = useIsMono();
  const titleId = React.useId();
  // From the labels, not the stored window: a layout saved before a rename
  // (say "About Me.app") still shows today's title.
  const title = getAppLabel(window.appType).windowTitle || window.title;

  // Drive the open animation through the same controls the genie minimize
  // uses, so there is one animation owner per window. Runs on mount and on a
  // reduced-motion change only: drag never restarts it.
  React.useEffect(() => {
    controls.start({
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      transition: reduced ? INSTANT : tween.base,
    });
  }, [reduced, controls]);

  // Genie minimize: fly the window into its dock icon, then commit the state.
  // Falls back to a plain minimize under reduced motion or if the dock icon
  // is not currently measurable.
  const handleMinimize = async () => {
    const dock = getDockIconRect(window.appType);
    const el = elRef.current;
    if (reduced || !dock || !el) {
      minimizeWindow(window.id);
      return;
    }
    const r = el.getBoundingClientRect();
    const dx = dock.left + dock.width / 2 - (r.left + r.width / 2);
    const dy = dock.top + dock.height / 2 - (r.top + r.height / 2);
    genieRef.current = true;
    try {
      await controls.start({
        x: dx,
        y: dy,
        scale: 0.06,
        opacity: 0,
        transition: GENIE_TRANSITION,
      });
    } finally {
      genieRef.current = false;
    }
    minimizeWindow(window.id);
  };

  // A maximized window starts under the menu bar, which is taller on touch.
  const menuBarH = menuBarHeight();
  const windowStyle = window.isMaximized
    ? {
        left: 0,
        top: menuBarH,
        width: '100vw',
        height: `calc(100vh - ${menuBarH}px - ${DOCK_H}px)`,
      }
    : {
        left: window.position.x,
        top: window.position.y,
        width: window.size.width,
        height: window.size.height,
      };

  return (
    <>
      {/* Snap-zone preview, shown while dragging toward a screen edge */}
      {snapPreview && (
        <div
          aria-hidden
          data-snap-preview
          className="fixed pointer-events-none rounded-[14px] border border-accent/60 bg-accent/10 z-[9998]"
          style={{
            left: snapPreview.x,
            top: snapPreview.y,
            width: snapPreview.width,
            height: snapPreview.height,
          }}
        />
      )}
    <motion.div
      ref={elRef}
      data-window={window.id}
      data-active={isActive ? '' : undefined}
      data-maximized={window.isMaximized ? '' : undefined}
      // Takes focus when the window opens (lib/windowFocus.ts).
      tabIndex={-1}
      role="region"
      aria-labelledby={titleId}
      layout
      // Measure layout only on maximize and snap. Without this every drag or
      // resize render would start a layout animation from rest. Maximize and
      // snap glide on the base tween: no spring, so no overshoot.
      layoutDependency={`${window.isMaximized}:${layoutKey}`}
      initial={reduced ? false : OPEN_FROM}
      animate={controls}
      exit={reduced ? { opacity: 0, transition: INSTANT } : CLOSE_TO}
      transition={{ layout: reduced ? INSTANT : tween.base }}
      // One opaque material. The edge line and the lit top come from the
      // shadow tokens, so there is no border. The background sits here, under
      // the inset lit line; the frame inside clips to the same radius.
      className={`
        absolute
        flex flex-col
        bg-window
        will-change-transform
        transition-[border-radius,box-shadow] duration-300 ease-out
        ${window.isMaximized
          ? 'rounded-none shadow-none'
          : `rounded-[14px] ${isActive ? 'shadow-window' : 'shadow-window-inactive'}`}
      `}
      style={{
        x,
        y,
        zIndex: window.zIndex,
        ...windowStyle,
      }}
      onClick={() => focusWindow(window.id)}
    >
      {/* Frame: clips the title bar and the app to the window's radius, so an
          app's own background cannot paint square corners. The resize handles
          stay outside it because they straddle the edge. */}
      <div
        data-window-frame
        className="flex min-h-0 flex-1 flex-col overflow-clip"
        style={{ borderRadius: 'inherit' }}
      >
      {/* Titlebar: transparent over the opaque window, so it never shows what
          is behind it. An inactive window dims only its title and lights. */}
      <div
        className="relative flex h-11 shrink-0 items-center px-4 cursor-move select-none touch-none"
        {...titlebarProps}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          maximizeWindow(window.id);
        }}
      >
        {/* Traffic-light controls. 12px dots inside 20px hit areas, or 44px
            ones side by side on touch so a finger lands on one light only. In
            mono the three dots share one shade that passes 3:1 and always
            show their glyph, since color can't tell them apart; in Color the
            glyphs appear on hover or keyboard focus like macOS, and an
            inactive window's lights go grey with no glyph. Touch has no hover,
            so there the glyphs on the front window always show. */}
        <div className="group/lights -ml-1 flex items-center touch:-ml-3">
          {TRAFFIC_LIGHTS.map(({ kind, Icon, size, fill, glyph }) => {
            const label = kind === 'close'
              ? 'Close'
              : kind === 'minimize'
                ? 'Minimize'
                : window.isMaximized ? 'Restore' : 'Maximize';
            return (
              <button
                key={kind}
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (kind === 'close') closeWindow(window.id);
                  else if (kind === 'minimize') handleMinimize();
                  else maximizeWindow(window.id);
                }}
                title={label}
                aria-label={`${label} ${title}`}
                className="group/btn grid h-5 w-5 place-items-center rounded-full touch:h-11 touch:w-11"
              >
                <span
                  aria-hidden
                  data-traffic-light={kind}
                  className={`grid h-3 w-3 place-items-center rounded-full ${
                    mono
                      ? 'transition-colors bg-black/45 group-hover/btn:bg-black/60 dark:bg-white/55 dark:group-hover/btn:bg-white/70'
                      : ''
                  }`}
                  style={
                    mono
                      ? undefined
                      : {
                          background: isActive ? fill : INACTIVE_LIGHT,
                          boxShadow: LIGHT_HAIRLINE,
                          transition: LIGHT_TRANSITION,
                        }
                  }
                >
                  {(mono || isActive) && (
                    <Icon
                      size={size}
                      strokeWidth={2.5}
                      style={mono ? undefined : { color: glyph }}
                      className={`transition-opacity ${
                        mono
                          ? 'text-white opacity-70 group-hover/lights:opacity-100 group-focus-within/lights:opacity-100 touch:opacity-100 dark:text-black'
                          : 'opacity-0 group-hover/lights:opacity-100 group-focus-within/lights:opacity-100 touch:opacity-100'
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Centered title */}
        <div className="absolute left-1/2 -translate-x-1/2">
          <span
            id={titleId}
            className={`text-ui font-[550] text-text-secondary transition-opacity duration-150 ${
              isActive ? '' : 'opacity-60'
            }`}
          >
            {title}
          </span>
        </div>

        {/* Copy link: the same 60px as the lights, so the title stays centred */}
        <CopyLinkButton app={window.appType} title={title} active={isActive} />
      </div>

      {/* Content: app-content makes every window a query container so app
          typography scales with window width (see globals.css, in-window type) */}
      <div
        className={`flex-1 overflow-auto app-content ${isResizing ? 'pointer-events-none select-none' : ''}`}
        style={{ minHeight: 0 }}
      >
        {children}
      </div>
      </div>

      {/* Resize handles: hidden while maximized */}
      {!window.isMaximized && RESIZE_HANDLES.map(({ dir, className }) => (
        <div
          key={dir}
          aria-hidden
          data-resize={dir}
          className={`absolute z-10 touch-none ${className}`}
          {...handleProps(dir)}
        />
      ))}
    </motion.div>
    </>
  );
}
