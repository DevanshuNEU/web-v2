'use client';

import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Trophy } from '@phosphor-icons/react';
import { Hairline } from '@/components/editorial';
import { Plotter } from '@/components/signature';
import { strokeSet } from '@/lib/signature/plotter';
import { reveal } from '@/lib/motion';
import { useTheme } from '@/store/themeStore';
import { bestScore } from './shared/chrome';
import BridgeThumb from './scene/BridgeThumb';
import { sceneColors } from './scene/palette';
import { readBest } from './bridge/run';
import { GAMES, type GameCard, type GameId } from './registry';

// The game list: each name, one plain line about it, and the best score on
// this device on the right. Controls are not repeated here: each game shows
// its own once it's open, so the instructions sit on the chosen game only.

function SelectorEntry({
  card,
  autoFocus,
  featured,
  onSelect,
  isMobile,
}: {
  card: GameCard;
  isMobile: boolean;
  /** The first game: spans the full width and gets larger type in a wide window. */
  featured: boolean;
  /** Focus this row on mount (the game the visitor just left). */
  autoFocus: boolean;
  onSelect: () => void;
}) {
  // Light the Bridge keeps code and sentence bests apart; show this device's.
  const best = card.id === 'bridge'
    ? readBest(isMobile ? 'prose' : 'code') || readBest(isMobile ? 'code' : 'prose')
    : bestScore(card.hsKey);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      data-testid="index-row"
      data-featured={featured}
      className="group relative flex h-full w-full items-center gap-4 rounded-[8px] px-3 py-4 text-left
                 transition-[transform,background-color] duration-fast ease-out
                 hover:bg-text/[0.06] active:bg-text/[0.08] active:scale-[0.985]"
    >
      <span className="flex-1 min-w-0">
        <span className={`block font-display truncate leading-tight text-text ${featured ? 'text-title' : 'text-lead'}`}>
          {card.title}
        </span>
        <span className="mt-1 block text-ui text-text-secondary">{card.subtitle}</span>
      </span>

      {best > 0 && (
        <span className="shrink-0 flex flex-col items-end gap-0.5 text-right">
          <span className="text-ui text-text whitespace-nowrap">
            <span className="font-medium tabular-nums">{best}</span> {card.hsLabel}
          </span>
          <span className="text-caption text-text-secondary">Your best</span>
        </span>
      )}

      {card.id === 'bridge' && <BridgePicture />}
    </button>
  );
}

/** A still of the scene, so the row shows what the game looks like. */
function BridgePicture() {
  const { mode, palette } = useTheme();
  return (
    <span className="block h-14 w-28 shrink-0 overflow-hidden rounded-[8px] [@container(min-width:520px)]:h-20 [@container(min-width:520px)]:w-40">
      <BridgeThumb colors={sceneColors(mode, palette === 'mono')} className="h-full w-full" />
    </span>
  );
}

// Masthead button to every leaderboard, so "where do I stand" is answered on
// the first screen instead of below the fold.
function BoardsButton({ autoFocus, onSelect }: { autoFocus: boolean; onSelect: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[8px] border border-border px-3 text-ui font-medium text-text
                 transition-[transform,background-color] duration-fast ease-out hover:bg-text/[0.06] active:scale-[0.97]"
    >
      <Trophy size={18} aria-hidden />
      Leaderboards
    </button>
  );
}

export default function Launcher({
  onSelect, lastGame, isMobile = false,
}: {
  onSelect: (id: GameId) => void;
  lastGame: GameId | null;
  isMobile?: boolean;
}) {
  const reduced = useReducedMotion();

  return (
    <div className="relative h-full flex flex-col overflow-hidden">
      {/* Faint signature line-mark on the backdrop - hard-gated on the mono
          palette + reduced motion inside Plotter. Decorative, behind content. */}
      <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-16 w-[min(60cqi,28rem)] opacity-[0.06]">
        <Plotter generator={(s) => strokeSet(s, 6)} seed={0xA12C} strokeWidth={1} />
      </div>

      {/* One width for the masthead, the rule and the grid, so their edges
          line up; it grows with the window up to about 72rem. */}
      <div className="relative z-10 w-full max-w-3xl [@container(min-width:900px)]:mx-auto [@container(min-width:900px)]:max-w-[72rem] px-6 pt-6 pb-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="editorial-head text-text [overflow-wrap:normal] [text-wrap:balance]">
            Four small games.
          </h1>
          <BoardsButton autoFocus={lastGame === 'boards'} onSelect={() => onSelect('boards')} />
        </div>
      </div>

      {/* Rules sit 12px in, the text 24px in, on both the masthead and the list. */}
      <div className="relative z-10 w-full max-w-3xl [@container(min-width:900px)]:mx-auto [@container(min-width:900px)]:max-w-[72rem] px-3">
        <Hairline />
      </div>

      {/* The list staggers in once on mount, never on scroll. */}
      <div className="relative z-10 flex-1 overflow-y-auto px-2 py-2">
        <motion.div
          variants={reveal.container(reduced)}
          initial="hidden"
          animate="show"
          // One column in a narrow window; in a wide one the featured game
          // spans the top and the rest sit in two columns, so the window is
          // used instead of leaving its right half empty.
          className="grid w-full max-w-3xl grid-cols-1 gap-y-1 [@container(min-width:900px)]:mx-auto [@container(min-width:900px)]:max-w-[calc(72rem-1rem)] [@container(min-width:900px)]:grid-cols-2 [@container(min-width:900px)]:gap-x-4"
        >
          {GAMES.map((card, i) => (
            <motion.div
              key={card.id}
              variants={reveal.item(reduced)}
              // The featured game and the one with a picture span both columns.
              className={i === 0 || card.id === 'bridge' ? '[@container(min-width:900px)]:col-span-2' : ''}
            >
              <SelectorEntry
                card={card}
                featured={i === 0}
                isMobile={isMobile}
                autoFocus={lastGame === card.id}
                onSelect={() => onSelect(card.id)}
              />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  );
}
