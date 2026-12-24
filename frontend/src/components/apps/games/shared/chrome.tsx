'use client';

import { motion } from 'framer-motion';
import { ArrowLeft, ArrowCounterClockwise } from '@phosphor-icons/react';
import { Hairline, MetaLabel } from '@/components/editorial';
import { ease, tween, withReduced } from '@/lib/motion';

export function bestScore(key: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    return parseInt(localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

// Fun palette button fills. White text on each passes 4.5:1 (the lighter
// Tailwind 500 greens measured 2.3:1).
export const FUN = {
  snake:  { fill: '#15803d', hover: '#166534' },
  tetris: { fill: '#4f46e5', hover: '#4338ca' },
  typer:  { fill: '#047857', hover: '#065f46' },
} as const;

// Keys a game handles while its root has focus. Space and Enter are left to a
// focused button so they press it, the way they do everywhere else.
export function isButtonTarget(e: React.KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t !== e.currentTarget && t.closest('button') !== null;
}

// Pause a game when focus leaves its root (title bar click, another window,
// Tab out), so it never keeps running while its keys go somewhere else.
export function leftRoot(e: React.FocusEvent) {
  const next = e.relatedTarget as Node | null;
  return !next || !e.currentTarget.contains(next);
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared game header
// ─────────────────────────────────────────────────────────────────────────────

// A single HUD stat: a small sentence-case label over a value. The value updates
// live during play and is rendered plainly - NO entrance/score-pop animation,
// because the HUD is a high-frequency surface (emil frequency rule).
export function HudStat({ label, value, narrowHidden = false }: { label: string; value: React.ReactNode; narrowHidden?: boolean }) {
  return (
    <div className={`flex-col items-end gap-0.5 text-right ${narrowHidden ? 'hidden [@container(min-width:480px)]:flex' : 'flex'}`}>
      <MetaLabel className="text-text-tertiary">{label}</MetaLabel>
      <span className="text-body font-medium tabular-nums leading-none text-text whitespace-nowrap">
        {value}
      </span>
    </div>
  );
}

export function GameHeader({
  title, score, best, scoreLabel = 'Score', bestLabel = 'Best', bestNarrowHidden = false,
  onBack, onReset, children,
}: {
  title: string; score?: number | string; best?: number | string;
  scoreLabel?: string; bestLabel?: string; bestNarrowHidden?: boolean;
  onBack: () => void; onReset: () => void; children?: React.ReactNode;
}) {
  // A quiet bar on the window color with one hairline under it.
  const iconBtn =
    'inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] text-text-secondary transition-[color,background-color,transform] duration-fast ease-out hover:bg-text/[0.06] hover:text-text active:scale-95';
  return (
    <div className="flex-shrink-0">
      <div className="flex items-center gap-3 px-2 py-1">
        <button onClick={onBack} className={iconBtn} aria-label="Back to arcade">
          <ArrowLeft size={18} aria-hidden />
        </button>
        <span className="font-display text-lead text-text leading-none whitespace-nowrap">{title}</span>
        <div className="flex-1" />
        <div className="flex items-center gap-4 [@container(min-width:640px)]:gap-5">
          {children}
          {score !== undefined && <HudStat label={scoreLabel} value={score} />}
          {best !== undefined && <HudStat label={bestLabel} value={best} narrowHidden={bestNarrowHidden} />}
        </div>
        <button onClick={onReset} className={iconBtn} aria-label="Reset game">
          <ArrowCounterClockwise size={18} aria-hidden />
        </button>
      </div>
      <Hairline />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared overlay chrome - start / pause / game-over surfaces.
//
// These are OCCASIONAL surfaces (seen between rounds, not during play), so a
// single tasteful entrance is allowed per emil. Enter is transform + opacity,
// ease-out, never from scale(0); it collapses to instant under reduced motion.
// ─────────────────────────────────────────────────────────────────────────────

/** @deprecated The system curve; use `ease.out` or `tween` from '@/lib/motion'. */
export const OVERLAY_EASE = ease.out;

// A pressable button, radius 8. Default is the filled primary: ink in the mono
// palette, or the game's own fill passed in as `accent`/`accentHover`.
// 'ghost' is a hairline outline.
export function OverlayButton({
  children, onClick, variant = 'primary', mono, accent, accentHover, size = 'lg', type = 'button',
}: {
  children: React.ReactNode; onClick: () => void; type?: 'button' | 'submit';
  variant?: 'primary' | 'ghost'; mono: boolean;
  accent?: string; accentHover?: string;
  /** 'lg' for overlays, 'sm' for the 36px control bar. */
  size?: 'lg' | 'sm';
}) {
  if (variant === 'ghost') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center justify-center gap-2 min-h-11 rounded-[8px] border border-border px-5 py-2 text-ui font-medium text-text
                   transition-[transform,background-color] duration-fast ease-out hover:bg-text/[0.06] active:scale-[0.97]"
      >
        {children}
      </button>
    );
  }
  const colorCls = mono
    ? 'bg-text text-bg hover:opacity-90'
    : 'text-white';
  return (
    <button
      onClick={onClick}
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-[8px] text-ui font-semibold
                  transition-[transform,opacity,background-color] duration-fast ease-out active:scale-[0.97]
                  ${size === 'sm' ? 'min-h-11 px-4' : 'min-h-11 px-6 py-2.5'} ${colorCls}`}
      style={mono ? undefined : { background: accent }}
      onMouseEnter={mono || !accentHover ? undefined : (e) => { (e.currentTarget as HTMLButtonElement).style.background = accentHover; }}
      onMouseLeave={mono || !accent ? undefined : (e) => { (e.currentTarget as HTMLButtonElement).style.background = accent; }}
    >
      {children}
    </button>
  );
}

// Scrim + centered card that animates in once on (re)mount of the status.
// The boards are always drawn black, so the overlay always uses the dark
// tokens (the .dark class re-scopes the color variables), in light mode too.
// Without it, light mode washed the board to a muddy gray.
export function GameOverlay({ reduced, children }: { reduced: boolean | null; children: React.ReactNode }) {
  return (
    // m-auto on the card (not justify-center on the scrim) so a card taller
    // than a short phone screen scrolls instead of clipping its top.
    <div className="dark absolute inset-0 z-10 flex overflow-y-auto overscroll-contain bg-black/70 backdrop-blur-[2px]">
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={withReduced(tween.base, reduced)}
        className="m-auto flex flex-col items-center gap-4 px-6 py-6 text-center"
      >
        {children}
      </motion.div>
    </div>
  );
}

// The controls line under a game: sentence case, one hairline above. The
// launcher does not repeat it, so the instructions show on the chosen game only.
export function ControlsHint({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-shrink-0">
      <Hairline />
      <div className="flex items-center justify-center px-4 py-2.5 text-center">
        <MetaLabel className="text-text-secondary">{children}</MetaLabel>
      </div>
    </div>
  );
}

// Announces game state changes (start, pause, game over) to screen readers.
export function GameStatus({ children }: { children: React.ReactNode }) {
  return <p role="status" aria-live="polite" className="sr-only">{children}</p>;
}
