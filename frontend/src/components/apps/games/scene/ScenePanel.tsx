'use client';

/**
 * The one panel for start, pause and game over. It sits at the bottom of the
 * scene with no scrim, so the game you are about to play stays in view.
 */

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useIsMono } from '@/hooks/usePalette';

export function PanelButton({
  primary = false, focusOnMount = false, className = '', children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  /** The amber button. One per panel. */
  primary?: boolean;
  /** Take focus when the panel appears, so Enter and Space press it. */
  focusOnMount?: boolean;
}) {
  const mono = useIsMono();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus({ preventScroll: true });
  }, [focusOnMount]);
  return (
    <button
      ref={ref}
      type="button"
      className={`min-h-11 rounded-[8px] px-5 text-ui transition-[transform,opacity,background-color] duration-fast ease-out active:scale-[0.97] ${
        primary
          ? `flex-1 font-semibold hover:opacity-90 ${mono ? 'bg-text text-bg' : 'bg-accent-fill text-on-accent'}`
          : 'border border-border font-medium text-text hover:bg-text/[0.06]'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export default function ScenePanel({
  title, score, unit, children, actions, testId,
}: {
  /** What happened, in one line. */
  title: string;
  /** The big number, with its unit beside it. */
  score?: number | string;
  unit?: string;
  /** Anything under the number: a sentence, the name field, the leaderboard. */
  children?: ReactNode;
  /** PanelButtons, primary first. */
  actions?: ReactNode;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className="absolute bottom-3 left-1/2 z-10 flex max-h-[calc(100%-24px)] w-[min(440px,calc(100%-24px))] -translate-x-1/2 flex-col gap-3
                 overflow-y-auto overscroll-contain rounded-[12px] border border-border bg-bg p-5 text-left shadow-[0_16px_40px_-16px_rgb(0_0_0/0.55)]
                 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
    >
      <h3 className="font-display text-title text-text">{title}</h3>
      {score !== undefined && (
        <p className="flex items-baseline gap-2">
          <b className="font-display text-name font-normal tabular-nums text-text">{score}</b>
          {unit && <span className="text-ui text-text-secondary">{unit}</span>}
        </p>
      )}
      {children && <div className="text-body text-text-secondary">{children}</div>}
      {/* Stays in view when a short window makes the card scroll. */}
      {actions && <div className="sticky -bottom-5 z-10 -my-2 flex shrink-0 flex-wrap gap-2 bg-bg py-2">{actions}</div>}
    </div>
  );
}
