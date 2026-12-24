'use client';

/**
 * Amber Line: an amber night train picks up riders in Boston, and each rider
 * adds a car. The rules are Snake (logic.ts); ride.ts adds the ring around
 * the waiting rider, and scene.ts draws the city.
 *
 * Keys are handled on the focused game root only, so arrow keys and Space keep
 * working in every other window.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useSwipe } from '@/hooks/useSwipe';
import { RunResult, BoardSheet } from '../leaderboard/Leaderboard';
import { useRun } from '../leaderboard/useRun';
import { layer } from '../scene/draw';
import { createParticles } from '../scene/particles';
import SceneHeader from '../scene/SceneHeader';
import ScenePanel, { PanelButton } from '../scene/ScenePanel';
import { tones } from '../scene/tones';
import { useAutoPause } from '../scene/useAutoPause';
import { useSceneCanvas, type SceneFrame } from '../scene/useSceneCanvas';
import { useSceneColors } from '../scene/useSceneColors';
import { bestScore, isButtonTarget } from '../shared/chrome';
import { buzz } from '../shared/sound';
import { SNAKE_SPEEDS, tickMs, type Dir, type SnakeSpeed } from './logic';
import { RING_SECONDS, advance, attract, newRide, posedRide, turn, type Crash, type Ride, type RideEvent } from './ride';
import {
  drawCallout, drawRider, drawTrail, drawTrain, paintMap, px, py, sceneLayout, trainSprites,
  type Layout, type Sprites,
} from './scene';
import { carPoses } from './track';

const BEST_KEY = 'devos-snake-hs';
const SPEED_KEY = 'devos-snake-speed';
const SPEED_ORDER: SnakeSpeed[] = ['chill', 'classic', 'fast'];
/** The crash plays out before the panel covers it. */
const PANEL_DELAY_MS = 700;

type Status = 'idle' | 'playing' | 'paused' | 'over';

interface Result {
  /** Null when the player ended the run from the pause panel. */
  crash: Crash | null;
  streak: number;
  newBest: boolean;
}

const HEADLINES: Record<Crash | 'ended', string> = {
  wall: 'The wall was there first.',
  train: 'You ran into your own train.',
  ended: 'You ended the run.',
};

const KEYS: Record<string, Dir> = {
  ArrowUp: 'UP', w: 'UP', W: 'UP', ArrowDown: 'DOWN', s: 'DOWN', S: 'DOWN',
  ArrowLeft: 'LEFT', a: 'LEFT', A: 'LEFT', ArrowRight: 'RIGHT', d: 'RIGHT', D: 'RIGHT',
};

const riders = (n: number) => `${n} ${n === 1 ? 'rider' : 'riders'}`;

/** What follows the big number: "riders. Best streak 4. A new best." */
function summary(score: number, { streak, newBest }: Result): string {
  const word = score === 1 ? 'rider' : 'riders';
  const extra = [streak > 1 && `Best streak ${streak}.`, newBest && 'A new best.'].filter(Boolean);
  return extra.length ? [`${word}.`, ...extra].join(' ') : word;
}

function readSpeed(isMobile: boolean): SnakeSpeed {
  const fallback: SnakeSpeed = isMobile ? 'chill' : 'classic';
  if (typeof window === 'undefined') return fallback;
  try {
    const v = localStorage.getItem(SPEED_KEY);
    return v === 'chill' || v === 'classic' || v === 'fast' ? v : fallback;
  } catch {
    return fallback;
  }
}

/** Real radios, so arrow keys move between them and a screen reader hears the choice. */
function SpeedPicker({ value, onChange }: { value: SnakeSpeed; onChange: (s: SnakeSpeed) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Speed</legend>
      <div className="flex gap-0.5 rounded-[8px] border border-border p-0.5">
        {SPEED_ORDER.map(s => (
          <label
            key={s}
            className={`relative flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-[6px] px-3 text-ui
                        transition-colors duration-fast ease-out has-[:focus-visible]:outline has-[:focus-visible]:outline-2
                        has-[:focus-visible]:outline-accent
                        ${value === s ? 'bg-text/[0.08] font-semibold text-text' : 'text-text-secondary hover:bg-text/[0.04] hover:text-text'}`}
          >
            <input type="radio" name="snake-speed" value={s} checked={value === s} onChange={() => onChange(s)} className="sr-only" />
            {SNAKE_SPEEDS[s].label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function SnakeGame({ onBack, isMobile }: { onBack: () => void; isMobile: boolean }) {
  const reduced = useReducedMotion() === true;
  const { colors, mono, key: themeKey } = useSceneColors();

  const [status, setStatus] = useState<Status>('idle');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => bestScore(BEST_KEY));
  const [speed, setSpeedState] = useState<SnakeSpeed>(() => readSpeed(isMobile));
  const [result, setResult] = useState<Result>({ crash: null, streak: 0, newBest: false });
  const [panelUp, setPanelUp] = useState(false);
  const [resumeFocus, setResumeFocus] = useState(true);
  const [showBoard, setShowBoard] = useState(false);
  const [round, setRound] = useState(0);
  const run = useRun('snake');

  const rootRef = useRef<HTMLDivElement>(null);
  // The draw loop runs outside React, so it reads everything from refs.
  const rideRef = useRef<Ride | null>(null);
  rideRef.current ??= posedRide();
  const statusRef = useRef<Status>('idle');
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const colorsRef = useRef(colors);
  colorsRef.current = colors;
  const themeRef = useRef({ key: themeKey, mono });
  themeRef.current = { key: themeKey, mono };
  const lastRef = useRef(0);
  const bestRef = useRef(best);
  bestRef.current = best;
  const panelTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fx = useRef({
    particles: createParticles(),
    /** The last pickup's words, while they rise. One at a time, so two never collide. */
    callout: null as { text: string; x: number; y: number; age: number } | null,
    /** Seconds since the crash, and since the rider on the platform arrived. */
    crashAge: 0,
    riderAge: 1,
  });
  const cache = useRef<{ key: string; layout?: Layout; map?: HTMLCanvasElement; sprites?: Sprites; font: string }>({ key: '', font: '' });

  const refocus = useCallback(() => rootRef.current?.focus({ preventScroll: true }), []);
  // Take focus on open so the keys work at once.
  useEffect(() => { refocus(); }, [refocus]);
  useEffect(() => () => clearTimeout(panelTimer.current), []);

  const go = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const setSpeed = useCallback((s: SnakeSpeed) => {
    setSpeedState(s);
    try { localStorage.setItem(SPEED_KEY, s); } catch { /* private mode */ }
  }, []);

  // ── The run ───────────────────────────────────────────────────────────────

  const finish = useCallback((crash: Crash | null) => {
    const ride = rideRef.current!;
    const total = ride.snake.score;
    const newBest = total > bestRef.current;
    if (newBest) {
      setBest(total);
      try { localStorage.setItem(BEST_KEY, String(total)); } catch { /* private mode */ }
    }
    setResult({ crash, streak: ride.bestStreak, newBest });
    // With reduced motion the scene stops here, so the last callout would hang.
    if (reduced) fx.current.callout = null;
    go('over');
    // The pause button leaves the header now; don't let focus leave with it.
    if (rootRef.current?.contains(document.activeElement)) refocus();
    clearTimeout(panelTimer.current);
    panelTimer.current = setTimeout(() => setPanelUp(true), crash && !reduced ? PANEL_DELAY_MS : 0);
  }, [go, refocus, reduced]);

  const onEvent = useCallback((event: RideEvent, L: Layout) => {
    const { particles } = fx.current;
    const x = px(L, event.cell.x + 0.5);
    const y = py(L, event.cell.y + 0.5);
    if (event.type === 'rider') {
      setScore(event.score);
      fx.current.riderAge = 0;
      fx.current.callout = { text: event.streak >= 3 ? `${event.streak} in a row` : '+1', x, y: y - L.cs, age: 0 };
      if (!reduced) particles.burst(x, y, { count: 14, speed: L.cs * 5, life: 0.5, size: L.cs * 0.4 });
      tones.chime(event.streak - 1);
      buzz(8);
      return;
    }
    fx.current.crashAge = 0;
    if (!reduced) particles.burst(x, y, { count: 22, speed: L.cs * 6, life: 0.7, size: L.cs * 0.5, color: colorsRef.current.miss });
    tones.end();
    buzz(40);
    finish(event.reason);
  }, [finish, reduced]);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  // ── Drawing ───────────────────────────────────────────────────────────────

  const draw = useCallback(({ ctx, w, h, dpr, dt }: SceneFrame) => {
    const c = colorsRef.current;
    const held = cache.current;
    const key = `${w}x${h}x${dpr}/${themeRef.current.key}`;
    if (held.key !== key) {
      held.key = key;
      held.layout = sceneLayout(w, h);
      held.map = layer(w, h, dpr, x => paintMap(x, c, held.layout!), held.map);
      held.sprites = trainSprites(c, themeRef.current.mono, held.layout.cs, dpr);
    }
    const L = held.layout!;
    if (!held.font && rootRef.current) held.font = getComputedStyle(rootRef.current).fontFamily || 'system-ui';

    // The game's clock runs off real time, so a slow frame never slows the train.
    const now = performance.now();
    const ms = dt > 0 ? Math.min(250, now - lastRef.current) : 0;
    if (dt > 0) lastRef.current = now;

    if (ms > 0 && statusRef.current === 'playing') {
      const next = advance(rideRef.current!, ms, speedRef.current);
      rideRef.current = next.ride;
      next.events.forEach(e => onEventRef.current(e, L));
    } else if (ms > 0 && statusRef.current === 'idle') {
      rideRef.current = attract(rideRef.current!, ms);
    }

    const at = statusRef.current;
    const ride = rideRef.current!;
    const { snake } = ride;
    const effects = fx.current;
    const step = at === 'paused' ? 0 : ms / 1000;
    effects.particles.step(step, 0);
    effects.crashAge += step;
    effects.riderAge += step;
    if (effects.callout && (effects.callout.age += step) >= 1) effects.callout = null;

    // How far the train is between two cells. Reduced motion moves cell by cell.
    const pace = tickMs(at === 'idle' ? 'classic' : speedRef.current, snake.score);
    const alpha = reduced || at === 'over' ? 1 : Math.min(1, ride.acc / pace);

    ctx.drawImage(held.map!, 0, 0, w, h);
    drawTrail(ctx, c, L, ride.trail);

    if (snake.food.x >= 0) {
      const left = ride.ring - (reduced ? 0 : ride.acc / 1000);
      const arrived = reduced || at !== 'playing' ? 1 : Math.min(1, effects.riderAge / 0.15);
      drawRider(ctx, c, L, snake.food, { ring: at === 'over' ? undefined : left / RING_SECONDS, alpha: arrived });
    }
    // The rider just picked up fades as the engine reaches them.
    if (snake.ate && alpha < 0.8 && !reduced) drawRider(ctx, c, L, snake.body[0], { alpha: 1 - alpha });

    const poses = carPoses(snake, alpha);
    // After a crash the cars go dark one by one from the front.
    const dark = at === 'over' && snake.over
      ? reduced ? poses.length : Math.floor(effects.crashAge / Math.min(0.05, 0.6 / poses.length))
      : 0;
    drawTrain(ctx, c, L, held.sprites!, poses, dark);

    effects.particles.draw(ctx, c);
    const f = effects.callout;
    if (f) {
      drawCallout(ctx, c, L, {
        text: f.text,
        x: f.x,
        y: f.y - (reduced ? 0 : f.age * 28),
        alpha: Math.min(1, (1 - f.age) * 2),
        font: held.font,
      });
    }
  }, [reduced]);

  const animate = status === 'playing' || (!reduced && status !== 'paused');
  const { canvasRef, redraw } = useSceneCanvas(draw, animate);
  useEffect(() => { redraw(); }, [redraw, status, score, themeKey, reduced]);

  // ── Controls ──────────────────────────────────────────────────────────────

  const start = useCallback(() => {
    // Focus first: the button that started the run is about to unmount.
    refocus();
    clearTimeout(panelTimer.current);
    rideRef.current = newRide();
    fx.current.particles.clear();
    fx.current.callout = null;
    fx.current.riderAge = 1;
    lastRef.current = performance.now();
    run.begin();
    setRound(n => n + 1);
    setScore(0);
    setPanelUp(false);
    setShowBoard(false);
    go('playing');
  }, [go, refocus, run]);

  /** `byPlayer` is false when the game pauses itself, and then focus stays where it went. */
  const pause = useCallback((byPlayer: boolean) => {
    if (statusRef.current !== 'playing') return;
    setResumeFocus(byPlayer);
    go('paused');
  }, [go]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    refocus();
    lastRef.current = performance.now();
    go('playing');
  }, [go, refocus]);

  const endRun = useCallback(() => {
    refocus();
    finish(null);
  }, [finish, refocus]);

  const steer = useCallback((d: Dir) => {
    if (statusRef.current === 'playing') rideRef.current = turn(rideRef.current!, d);
  }, []);

  useAutoPause(rootRef, () => pause(false));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const el = e.target as HTMLInputElement;
    // A speed radio keeps its arrow keys, and Space still starts the run.
    const radio = el.type === 'radio';
    if (showBoard || (el.tagName === 'INPUT' && !radio) || e.metaKey || e.ctrlKey || e.altKey) return;
    const dir = KEYS[e.key];
    if (dir) {
      if (radio) return;
      e.preventDefault();
      steer(dir);
      return;
    }
    const at = statusRef.current;
    if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && (at === 'playing' || at === 'paused')) {
      e.preventDefault();
      e.stopPropagation();
      if (at === 'playing') pause(true);
      else resume();
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && !isButtonTarget(e)) {
      e.preventDefault();
      if (e.repeat) return;
      // Not until the panel is up, so a late Space never skips past a crash.
      if (at === 'idle' || (at === 'over' && panelUp)) start();
      else if (at === 'playing') pause(true);
      else if (at === 'paused') resume();
    }
  };

  // A swipe turns the moment the finger has travelled far enough, without
  // waiting for it to lift, and one drag can chain several turns.
  const swipe = useSwipe({
    fireOnMove: true,
    threshold: 24,
    onSwipe: dir => steer(({ left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN' } as const)[dir]),
  });

  const announce =
    status === 'playing' ? 'Amber Line started.' :
    status === 'paused' ? 'Paused.' :
    status === 'over' ? `Run over. ${riders(score)}.` : '';

  const live = status === 'playing' || status === 'paused';

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="group"
      aria-label="Amber Line"
      onKeyDown={handleKeyDown}
      data-testid="snake-root"
      // Focus here is for the keys; a ring around the whole game read as a glitch.
      data-no-focus-ring
      className="flex h-full select-none flex-col overflow-hidden overscroll-contain"
    >
      <p role="status" className="sr-only">{announce}</p>
      <SceneHeader
        title="Amber Line"
        stats={[{ label: 'Riders', value: score }, { label: 'Best', value: Math.max(best, score) }]}
        onBack={onBack}
        onPause={live ? () => (status === 'paused' ? resume() : pause(true)) : undefined}
        paused={status === 'paused'}
        // A phone has no room for a fifth button; its pause panel can end the run.
        onRestart={live && !isMobile ? start : undefined}
      />

      <div {...swipe} className="relative min-h-0 flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Amber Line board"
          className="absolute inset-0 h-full w-full touch-none [-webkit-touch-callout:none]"
        />

        {status === 'idle' && (
          <ScenePanel
            testId="snake-panel"
            title="Pick up riders."
            actions={<PanelButton primary onClick={start}>Start the line</PanelButton>}
          >
            <div className="flex flex-col gap-3">
              <p>
                Each one adds a car. Reach the next before its ring runs out to keep your streak.{' '}
                {isMobile ? 'Swipe anywhere to steer.' : 'Arrow keys or WASD to steer. Space pauses.'}
              </p>
              <SpeedPicker value={speed} onChange={setSpeed} />
            </div>
          </ScenePanel>
        )}

        {status === 'paused' && (
          <ScenePanel
            testId="snake-panel"
            title="Holding at the platform."
            actions={
              <>
                <PanelButton primary focusOnMount={resumeFocus} onClick={resume}>Resume</PanelButton>
                <PanelButton onClick={endRun}>End run</PanelButton>
              </>
            }
          >
            {score === 0 ? 'Nobody aboard yet.' : `${riders(score)} aboard.`}
          </ScenePanel>
        )}

        {status === 'over' && panelUp && (
          <ScenePanel
            testId="snake-panel"
            title={HEADLINES[result.crash ?? 'ended']}
            score={score}
            unit={summary(score, result)}
          >
            <div className="flex flex-col gap-3">
              {/* The leaderboard card, lined up with the panel, with one amber button. */}
              <div
                // Posting removes the name field; bring the keys back to the game.
                onSubmit={() => setTimeout(() => { if (document.activeElement === document.body) refocus(); })}
                className="[&>div]:max-w-none [&>div]:items-stretch [&>div>div]:justify-start [&>div>button]:self-start [&>div>button]:px-0
                           [&_[aria-live]]:min-h-0 [&_[aria-live]]:items-start [&_[aria-live]]:text-left
                           [&_[type=button].text-white]:bg-accent-fill [&_[type=button].text-white]:!text-on-accent [&_[type=button].text-white:hover]:opacity-90
                           [&_[type=submit]]:border [&_[type=submit]]:border-border [&_[type=submit]]:!bg-transparent [&_[type=submit]]:!text-text"
              >
                <RunResult
                  key={round}
                  game="snake"
                  score={score}
                  getToken={run.token}
                  onPlayAgain={start}
                  onShowBoard={() => setShowBoard(true)}
                  mono={mono}
                  playAgainLabel="Run it again"
                />
              </div>
              <SpeedPicker value={speed} onChange={setSpeed} />
            </div>
          </ScenePanel>
        )}

        {showBoard && <BoardSheet game="snake" onClose={() => { setShowBoard(false); refocus(); }} />}
      </div>
    </div>
  );
}
