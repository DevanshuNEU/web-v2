'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Trophy } from '@phosphor-icons/react';
import { bestScore } from './shared/chrome';
import { layer } from './scene/draw';
import { useSceneCanvas, type SceneFrame } from './scene/useSceneCanvas';
import { useSceneColors } from './scene/useSceneColors';
import { readBest } from './bridge/run';
import { paintBridgePlace, paintLife, paintSkyline, paintStreet, type Box, type Layout } from './launcherScene';
import { GAMES, type GameCard, type GameId, type PlayableId } from './registry';

// The launcher is one night in Boston with a place for each game. The whole
// place is the button: name, one line and your best on this device. Controls
// are not repeated here, each game shows its own once it's open.

/** Left to right across the picture, and top to bottom on a phone. */
const PLACES: { id: PlayableId; line: string }[] = [
  { id: 'platformer', line: 'Austin to Boston, four chapters.' },
  { id: 'bridge', line: 'Every right key lights a cable.' },
  { id: 'snake', line: 'Each rider adds a car.' },
  { id: 'stacker', line: 'Whatever hangs over falls off.' },
];

/** How much faster a place moves while it's picked out. */
const LIVELY = 2.6;

function bestOf(card: GameCard, isMobile: boolean): number {
  // Light the Bridge keeps code and sentence bests apart; show this device's.
  // A phone shows the old code best until a sentence run sets its own.
  if (card.id === 'bridge') return isMobile ? readBest('prose') || readBest('code') : readBest('code');
  return bestScore(card.hsKey);
}

function Place({
  card, line, best, autoFocus, onSelect, onActive, onKeyDown,
}: {
  card: GameCard;
  line: string;
  best: number;
  /** Focus this place on mount (the game the visitor just left). */
  autoFocus: boolean;
  onSelect: () => void;
  onActive: (on: boolean) => void;
  onKeyDown: (e: KeyboardEvent) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      onKeyDown={onKeyDown}
      onPointerEnter={() => onActive(true)}
      onPointerLeave={() => onActive(false)}
      onFocus={() => onActive(true)}
      onBlur={() => onActive(false)}
      data-testid="index-row"
      data-place={card.id}
      className="group flex min-h-[118px] w-full flex-col justify-center rounded-[12px] px-4 text-left
                 transition-[background-color] duration-fast ease-out active:bg-white/[0.04]
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent
                 [@container(min-width:640px)]:min-h-0 [@container(min-width:640px)]:justify-end [@container(min-width:640px)]:px-3"
    >
      <span
        data-words
        className="block max-w-[52%] [@container(min-width:640px)]:h-[132px] [@container(min-width:640px)]:max-w-none [@container(min-width:900px)]:px-2"
      >
        <span
          aria-hidden
          className="mb-2 hidden h-0.5 w-6 rounded-full bg-current opacity-0 transition-[opacity,width] duration-fast ease-out
                     group-hover:w-10 group-hover:opacity-100 group-focus-visible:w-10 group-focus-visible:opacity-100
                     [@container(min-width:640px)]:block"
        />
        <span className="block font-display text-lead leading-tight [text-wrap:balance]">{card.title}</span>
        <span className="mt-1 block text-ui opacity-85 [text-wrap:balance]">{line}</span>
        {best > 0 && (
          <span className="mt-1 block text-ui font-medium tabular-nums">
            Best {best.toLocaleString('en-US')} {card.hsLabel}
          </span>
        )}
      </span>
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
  const reduced = useReducedMotion() === true;
  const { colors, mono, key: themeKey } = useSceneColors();

  const sceneRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const boardsRef = useRef<HTMLButtonElement>(null);
  const layoutRef = useRef<Layout | null>(null);
  const billboard = useRef<HTMLImageElement | null>(null);
  const city = useRef<{ back?: HTMLCanvasElement; front?: HTMLCanvasElement; key: string }>({ key: '' });
  const phase = useRef<Record<PlayableId, number>>({ platformer: 0, bridge: 3.2, snake: 4, stacker: 1 });
  const [active, setActive] = useState<PlayableId | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const [measured, setMeasured] = useState(0);

  useEffect(() => { if (lastGame === 'boards') boardsRef.current?.focus({ preventScroll: true }); }, [lastGame]);

  const draw = useCallback(({ ctx, w, h, dpr, dt }: SceneFrame) => {
    const layout = layoutRef.current;
    if (!layout) return;
    const image = billboard.current;
    const key = `${w}x${h}x${dpr}/${themeKey}/${image?.complete ? 1 : 0}/${JSON.stringify(layout.places)}`;
    const sized = { ...layout, w, h };
    const held = city.current;
    if (held.key !== key) {
      held.key = key;
      held.back = layer(w, h, dpr, x => paintSkyline(x, colors, sized), held.back);
      held.front = layer(w, h, dpr, x => paintStreet(x, colors, sized, image, mono), held.front);
    }
    for (const { id } of PLACES) phase.current[id] += dt * (activeRef.current === id ? LIVELY : 1);
    const moment = { phase: phase.current, active: activeRef.current, still: reduced };
    ctx.drawImage(held.back!, 0, 0, w, h);
    paintBridgePlace(ctx, colors, sized, moment);
    ctx.drawImage(held.front!, 0, 0, w, h);
    paintLife(ctx, colors, sized, moment);
  }, [colors, mono, themeKey, reduced]);

  const { canvasRef, redraw } = useSceneCanvas(draw, !reduced);
  useEffect(() => { redraw(); }, [redraw, active, measured, draw]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setMeasured(n => n + 1);
    image.src = '/arcade/main-character.webp';
    billboard.current = image;
  }, []);

  // Where each button landed is where its place gets drawn.
  useLayoutEffect(() => {
    const scene = sceneRef.current;
    const grid = gridRef.current;
    if (!scene || !grid) return;
    const measure = () => {
      const places = {} as Record<PlayableId, Box>;
      for (const button of grid.querySelectorAll<HTMLButtonElement>('button[data-place]')) {
        const words = button.querySelector<HTMLElement>('[data-words]');
        places[button.dataset.place as PlayableId] = {
          x: grid.offsetLeft + button.offsetLeft,
          y: grid.offsetTop + button.offsetTop,
          w: button.offsetWidth,
          h: button.offsetHeight,
          words: grid.offsetTop + (words?.offsetTop ?? button.offsetTop),
          wordsRight: grid.offsetLeft + (words ? words.offsetLeft + words.offsetWidth : 0),
        };
      }
      layoutRef.current = {
        w: scene.offsetWidth,
        h: scene.offsetHeight,
        columns: places.bridge.y === places.platformer.y,
        header: grid.offsetTop,
        places,
      };
      setMeasured(n => n + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    return () => observer.disconnect();
  }, []);

  // Arrow keys walk between the places; Tab still works.
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1
      : 0;
    if (!step) return;
    const buttons = [...gridRef.current!.querySelectorAll<HTMLButtonElement>('button[data-place]')];
    const from = buttons.indexOf(e.currentTarget as HTMLButtonElement);
    e.preventDefault();
    buttons[(from + step + buttons.length) % buttons.length].focus();
  };

  return (
    // Its own container: the phone's sheet has none, and a phone on its side needs columns too.
    <div className="h-full overflow-y-auto overflow-x-hidden [container-type:inline-size]" style={{ background: colors.water, color: colors.ink }}>
      <div ref={sceneRef} className="relative flex min-h-full flex-col">
        <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />

        <div className="relative flex items-start justify-between gap-3 px-4 pt-4 [@container(min-width:640px)]:px-6 [@container(min-width:640px)]:pt-5">
          <h1 className="font-display text-title leading-tight [text-wrap:balance] [@container(min-width:900px)]:text-name">
            Four games, one night in Boston.
          </h1>
          <button
            ref={boardsRef}
            type="button"
            onClick={() => onSelect('boards')}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[8px] border border-current/30 px-3 text-ui font-medium
                       transition-[transform,background-color] duration-fast ease-out hover:bg-white/[0.08] active:scale-[0.97]"
          >
            <Trophy size={18} aria-hidden />
            Leaderboards
          </button>
        </div>

        <div
          ref={gridRef}
          className="relative grid flex-1 auto-rows-fr grid-cols-1 p-1 pt-8 [@container(min-width:640px)]:pt-2 [@container(min-width:640px)]:min-h-[268px] [@container(min-width:640px)]:grid-cols-4 [@container(min-width:640px)]:px-3"
        >
          {PLACES.map(({ id, line }) => {
            const card = GAMES.find(g => g.id === id)!;
            return (
              <Place
                key={id}
                card={card}
                line={line}
                best={bestOf(card, isMobile)}
                autoFocus={lastGame === id}
                onSelect={() => onSelect(id)}
                onActive={on => setActive(was => (on ? id : was === id ? null : was))}
                onKeyDown={onKeyDown}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
