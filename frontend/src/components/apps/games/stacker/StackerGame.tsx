'use client';

/**
 * Topping Out: a floor slides in under the crane and one tap drops it on the
 * last. Rules in ./logic.ts, drawing in ./scene.ts. The world lives in refs;
 * React state only holds the numbers and the round status.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import SceneHeader, { type SceneStat } from '../scene/SceneHeader';
import ScenePanel, { PanelButton } from '../scene/ScenePanel';
import { layer } from '../scene/draw';
import { createParticles } from '../scene/particles';
import { tones } from '../scene/tones';
import { useAutoPause } from '../scene/useAutoPause';
import { useSceneColors } from '../scene/useSceneColors';
import { useSceneCanvas, type SceneFrame } from '../scene/useSceneCanvas';
import { bestScore, isButtonTarget, GameStatus } from '../shared/chrome';
import { FIXED_DT } from '../shared/useGameLoop';
import { buzz } from '../shared/sound';
import { useRun } from '../leaderboard/useRun';
import { RunResult, BoardSheet } from '../leaderboard/Leaderboard';
import { SLAB_H, WORLD_W, createStacker, drop, tick, top, type StackerState } from './logic';
import {
  cityShift, idleFrame, overFrame, paintCity, paintClouds, paintCrane, paintDebris, paintSky, paintStars,
  paintTower, paintTree, playFrame, daylight, farShore, cityTop, type Frame, type Look, type TowerView,
} from './scene';

type Status = 'idle' | 'playing' | 'paused' | 'over';

const HS_KEY = 'devos-stacker-hs';
/** Seconds the tower shakes after a miss before the result. */
const DEATH_T = 1.1;
const DEATH_T_REDUCED = 0.5;
const CALLOUT_T = 1.2;
/** A Space still being mashed as the floor misses should not skip the result. */
const RESTART_GUARD_MS = 400;
const PANEL = 'stacker-panel';

interface Result {
  missed: boolean;
  newBest: boolean;
}

function freshTower(reduced: boolean): StackerState {
  const g = createStacker({ reduced });
  // With reduced motion the start screen holds still, so show the floor on the jib.
  if (reduced) g.mover!.x = top(g).x - 36;
  return g;
}

const plural = (n: number) => (n === 1 ? 'floor' : 'floors');

export default function StackerGame({ onBack, isMobile }: { onBack: () => void; isMobile: boolean }) {
  const reduced = useReducedMotion() === true;
  const { colors, mono, key: themeKey } = useSceneColors();
  const run = useRun('stacker');

  const [status, setStatus] = useState<Status>('idle');
  const [score, setScore] = useState(0);
  const [perfects, setPerfects] = useState(0);
  const [best, setBest] = useState(() => bestScore(HS_KEY));
  const [result, setResult] = useState<Result>({ missed: true, newBest: false });
  const [showBoard, setShowBoard] = useState(false);
  /** A phone on its side: the start panel drops its text so Start stays in view. */
  const [short, setShort] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<Status>('idle');
  const gameRef = useRef<StackerState>(null!);
  if (!gameRef.current) gameRef.current = freshTower(reduced);
  const looksRef = useRef<(Look | undefined)[]>([]);
  const particlesRef = useRef<ReturnType<typeof createParticles>>(null!);
  if (!particlesRef.current) particlesRef.current = createParticles();
  const calloutRef = useRef({ text: '', age: CALLOUT_T });
  const deathRef = useRef(-1);
  const overAtRef = useRef(0);
  const overAgeRef = useRef(0);
  const accRef = useRef(0);
  const frameRef = useRef<Frame | null>(null);
  const sizeRef = useRef('');
  const levelRef = useRef(0);
  const panelTopRef = useRef<number | null>(null);
  const cache = useRef<{
    city?: HTMLCanvasElement; cityKey: string;
    sky?: HTMLCanvasElement; skyKey: string;
    stars?: HTMLCanvasElement; starsKey: string;
    font: string;
  }>({ cityKey: '', skyKey: '', starsKey: '', font: '' });

  const colorsRef = useRef(colors);
  colorsRef.current = colors;
  const themeRef = useRef({ mono, key: themeKey });
  themeRef.current = { mono, key: themeKey };
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  // Reduced motion holds every screen still except the round itself.
  const animate = reduced ? status === 'playing' : status !== 'paused';
  const animateRef = useRef(animate);
  animateRef.current = animate;

  const setStat = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);
  const refocus = useCallback(() => rootRef.current?.focus({ preventScroll: true }), []);

  // Take focus on open so Space works at once.
  useEffect(() => { refocus(); }, [refocus]);
  useEffect(() => { gameRef.current.reduced = reduced; }, [reduced]);

  // ── Round flow ────────────────────────────────────────────────────────────

  const finish = useCallback((missed: boolean) => {
    const floors = gameRef.current.floors;
    const before = bestScore(HS_KEY);
    const next = Math.max(before, floors);
    try { localStorage.setItem(HS_KEY, String(next)); } catch { /* private mode */ }
    setBest(b => Math.max(b, next));
    setResult({ missed, newBest: floors > before });
    overAtRef.current = performance.now();
    overAgeRef.current = 0;
    calloutRef.current.age = CALLOUT_T;
    setStat('over');
    // A focused Pause button is about to disappear; keep Space working.
    const active = document.activeElement;
    if (active === document.body || rootRef.current?.contains(active)) refocus();
  }, [setStat, refocus]);

  const update = useCallback((dt: number) => {
    const g = gameRef.current;
    tick(g, dt);
    particlesRef.current.step(dt);
    calloutRef.current.age += dt;
    if (statusRef.current === 'over') overAgeRef.current += dt;
    if (deathRef.current >= 0) {
      deathRef.current += dt;
      if (deathRef.current >= (reducedRef.current ? DEATH_T_REDUCED : DEATH_T)) {
        deathRef.current = -1;
        finish(true);
      }
    }
  }, [finish]);

  // ── Drawing ───────────────────────────────────────────────────────────────

  const draw = useCallback(({ ctx, w, h, dpr, dt }: SceneFrame) => {
    const still = statusRef.current === 'paused' || (reducedRef.current && statusRef.current !== 'playing');
    if (!still) {
      accRef.current += Math.max(0, dt);
      while (accRef.current >= FIXED_DT) {
        update(FIXED_DT);
        accRef.current -= FIXED_DT;
      }
    }

    const c = colorsRef.current;
    const { mono, key } = themeRef.current;
    const reduced = reducedRef.current;
    const now = statusRef.current;
    const g = gameRef.current;

    // Camera.
    const panelTop = panelTopRef.current ?? h * 0.6;
    const target = now === 'over' ? overFrame(g.stack.length, w, h, panelTop)
      : now === 'idle' ? idleFrame(w, h, panelTop)
      : playFrame(g.stack.length, w, h);
    const sizeKey = `${w}x${h}x${dpr}`;
    const snap = reduced || !animateRef.current || !frameRef.current || sizeRef.current !== sizeKey;
    sizeRef.current = sizeKey;
    const ease = snap ? 1 : 1 - Math.exp(-dt * (now === 'over' ? 4.5 : 7));
    const from = frameRef.current ?? target;
    const frame = { k: from.k + (target.k - from.k) * ease, ground: from.ground + (target.ground - from.ground) * ease };
    frameRef.current = frame;
    levelRef.current = snap ? g.floors : levelRef.current + (g.floors - levelRef.current) * (1 - Math.exp(-dt * 3));
    const level = levelRef.current;

    // Sky, stars and clouds, then the city across the river.
    const held = cache.current;
    const step = Math.round(level * 4) / 4;
    // Stars are baked into the sky at its own step, so a frame blits it once.
    const skyKey = `${sizeKey}/${key}/${step}`;
    if (held.skyKey !== skyKey) {
      held.skyKey = skyKey;
      const starsKey = `${sizeKey}/${key}`;
      if (held.starsKey !== starsKey) {
        held.starsKey = starsKey;
        held.stars = layer(w, h, dpr, x => paintStars(x, c, w, h), held.stars);
      }
      held.sky = layer(w, h, dpr, x => {
        paintSky(x, c, w, h, step, mono);
        x.globalAlpha = daylight(step).stars;
        x.drawImage(held.stars!, 0, 0, w, h);
        x.globalAlpha = 1;
      }, held.sky);
    }
    ctx.drawImage(held.sky!, 0, 0, w, h);
    paintClouds(ctx, c, w, h, frame);
    const cityKey = `${sizeKey}/${key}`;
    if (held.cityKey !== cityKey) {
      held.cityKey = cityKey;
      held.city = layer(w, h, dpr, x => paintCity(x, c, w, h), held.city);
    }
    // Climbing, the far bank drops away. Pulling back, it flattens so the
    // bridge's towers stay in the sky above yours.
    const shift = cityShift(h, frame);
    // Only the painted part is copied: the sky above the bridge is empty.
    const top0 = cityTop(h);
    const city = (y: number, squash: number) =>
      ctx.drawImage(held.city!, 0, top0 * dpr, w * dpr, (h - top0) * dpr, 0, y + top0 * squash, w, (h - top0) * squash);
    if (shift >= 0) {
      if (top0 + shift < h) city(shift, 1);
    } else {
      const squash = Math.max(0.4, 1 + shift / farShore(h));
      city(0, squash);
      ctx.fillStyle = c.water;
      ctx.fillRect(0, h * squash - 1, w, h * (1 - squash) + 1);
    }

    // The site.
    const view: TowerView = { w, h, frame, mono, time: g.time, reduced };
    ctx.save();
    const death = deathRef.current;
    if (death >= 0 && !reduced) {
      ctx.translate(w / 2, h);
      ctx.rotate(0.03 * Math.sin(death * 16) * Math.exp(-death * 2.4));
      ctx.translate(-w / 2, -h);
    }
    if (now !== 'over') {
      const m = g.mover;
      const lead = m && now !== 'paused' && !still ? m.dir * m.speed * accRef.current : 0;
      paintCrane(ctx, c, view, g.stack.length, m, m ? m.x + lead : 0);
    }
    paintDebris(ctx, c, view, g.debris);
    paintTower(ctx, c, view, g.stack, looksRef.current);
    if (now === 'over') {
      paintTree(ctx, c, view, top(g), g.stack.length, reduced ? 1 : Math.min(1, Math.max(0, overAgeRef.current - 0.3) * 2.5));
    }
    ctx.restore();
    particlesRef.current.draw(ctx, c);

    // The count, big, where the eyes already are.
    if (now === 'playing' || now === 'paused') {
      if (!held.font) held.font = getComputedStyle(document.body).fontFamily || 'system-ui';
      const size = Math.round(Math.min(56, Math.max(26, h * 0.085)));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = c.ink;
      ctx.font = `600 ${size}px ${held.font}`;
      ctx.fillText(String(g.floors), w / 2, size * 0.3);
      const callout = calloutRef.current;
      if (callout.age < CALLOUT_T) {
        ctx.globalAlpha = reduced ? 1 : Math.min(1, (CALLOUT_T - callout.age) * 3);
        ctx.font = `600 ${Math.max(13, Math.round(size * 0.28))}px ${held.font}`;
        ctx.fillText(callout.text, w / 2, size * 1.45);
        ctx.globalAlpha = 1;
      }
    }
  }, [update]);

  const { canvasRef, redraw } = useSceneCanvas(draw, animate);

  // The camera frames the tower above whichever panel is up.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const panel = stage.querySelector<HTMLElement>(`[data-testid="${PANEL}"]`);
    const measure = () => {
      if (statusRef.current !== 'paused') panelTopRef.current = panel ? panel.offsetTop : null;
      setShort(stage.clientHeight > 0 && stage.clientHeight < 300);
      redraw();
    };
    measure();
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [status, redraw]);
  useEffect(() => { redraw(); }, [redraw, themeKey, reduced]);

  // ── Playing ───────────────────────────────────────────────────────────────

  const startGame = useCallback(() => {
    gameRef.current = createStacker({ reduced: reducedRef.current });
    looksRef.current = [];
    particlesRef.current.clear();
    calloutRef.current = { text: '', age: CALLOUT_T };
    deathRef.current = -1;
    accRef.current = 0;
    levelRef.current = 0;
    setScore(0);
    setPerfects(0);
    setShowBoard(false);
    setStat('playing');
    run.begin();
    tones.tick();
    refocus();
  }, [setStat, run, refocus]);

  const pause = useCallback(() => {
    if (statusRef.current === 'playing' && deathRef.current < 0) setStat('paused');
  }, [setStat]);

  const resume = useCallback(() => {
    if (statusRef.current === 'paused') setStat('playing');
    refocus();
  }, [setStat, refocus]);

  const endRun = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    gameRef.current.over = true;
    gameRef.current.mover = null;
    tones.end();
    finish(false);
  }, [finish]);

  useAutoPause(rootRef, pause);

  /** One call, one floor. Ignored outside play and while the tower shakes. */
  const dropFloor = useCallback(() => {
    if (statusRef.current !== 'playing' || deathRef.current >= 0) return;
    const g = gameRef.current;
    if (!g.mover) return;
    const dropped = { x: g.mover.x, w: g.mover.w };
    const e = drop(g);
    if (!e) return;

    if (e.kind === 'miss') {
      deathRef.current = 0;
      tones.end();
      buzz([40, 60, 80]);
      return;
    }

    const full = e.kind === 'perfect';
    const side = e.x > dropped.x + 1e-6 ? -1 : 1;
    looksRef.current[e.row] = {
      full, side, at: g.time, grew: e.grew, cut: full ? 0 : (dropped.w - e.w) / dropped.w,
    };
    setScore(e.floors);
    if (full) setPerfects(g.perfects);

    const callout = e.milestone ? `${e.milestone} floors up`
      : e.grew ? `${e.combo} in a row, wider floor`
      : e.combo >= 2 ? `${e.combo} in a row`
      : full ? 'Dead on' : '';
    if (callout) calloutRef.current = { text: callout, age: 0 };

    const frame = frameRef.current;
    const stage = stageRef.current;
    if (frame && stage && !reducedRef.current) {
      const x = (world: number) => stage.clientWidth / 2 + (world - WORLD_W / 2) * frame.k;
      const y = frame.ground - (e.row + 1) * SLAB_H * frame.k;
      if (full) {
        for (const at of [e.x, e.x + e.w]) particlesRef.current.burst(x(at), y, { count: 8, speed: 95, life: 0.45, size: 5 });
      } else {
        // Dust off the edge that broke.
        particlesRef.current.burst(x(side < 0 ? e.x : e.x + e.w), y + (SLAB_H * frame.k) / 2, {
          count: 10, speed: 55, life: 0.5, size: 8, color: colorsRef.current.stoneHi,
        });
      }
    }

    if (e.milestone) { tones.rise(); buzz([20, 40, 20]); }
    else if (full) { tones.chime(e.combo - 1 + (e.grew ? 3 : 0)); buzz(12); }
    else { tones.tick(e.floors); buzz(6); }
  }, []);

  // The whole scene is the tap target. pointerdown, not click, so the floor
  // drops the instant the finger does.
  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(`button, input, a, label, form, [role="dialog"], [data-testid="${PANEL}"]`)) return;
    const now = statusRef.current;
    if (now === 'over') return;
    e.preventDefault();
    refocus();
    if (now === 'playing') dropFloor();
    // The tap that starts or resumes the round never also drops a floor.
    else if (now === 'idle') startGame();
    else resume();
  }, [dropFloor, startGame, resume, refocus]);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const now = statusRef.current;
    if (e.key === ' ' || e.key === 'Enter') {
      if (isButtonTarget(e)) return;
      e.preventDefault();
      if (e.repeat || showBoard) return;
      if (now === 'playing') dropFloor();
      else if (now === 'paused') resume();
      else if (now === 'idle' || performance.now() - overAtRef.current > RESTART_GUARD_MS) startGame();
      return;
    }
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (now === 'playing') { e.preventDefault(); pause(); }
      else if (now === 'paused' && e.key !== 'Escape') { e.preventDefault(); resume(); }
    }
  }, [dropFloor, resume, startGame, pause, showBoard]);

  // ── Words ─────────────────────────────────────────────────────────────────

  const stats: SceneStat[] = [
    { label: 'Perfect', value: perfects, wideOnly: true },
    { label: 'Best', value: Math.max(best, score) },
  ];
  const announce =
    status === 'playing' ? 'Topping Out started.' :
    status === 'paused' ? 'Paused.' :
    status === 'over' ? `Run over. ${score} ${plural(score)}.` : '';
  const unit = [
    `${plural(score)}.`,
    perfects > 0 ? `${perfects} perfect.` : '',
    result.newBest ? 'A new best.' : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="group"
      aria-label="Topping Out"
      onKeyDown={onKeyDown}
      data-testid="stacker-root"
      data-no-focus-ring
      className="flex h-full select-none flex-col overflow-hidden overscroll-contain"
    >
      <GameStatus>{announce}</GameStatus>
      <SceneHeader
        title="Topping Out"
        stats={stats}
        onBack={onBack}
        onRestart={status === 'idle' ? undefined : startGame}
        onPause={status === 'playing' || status === 'paused'
          ? () => { if (statusRef.current === 'playing') pause(); else resume(); refocus(); }
          : undefined}
        paused={status === 'paused'}
      />

      <div
        ref={stageRef}
        data-testid="stacker-play"
        onPointerDown={onPointerDown}
        onContextMenu={e => e.preventDefault()}
        className={`relative min-h-0 flex-1 cursor-pointer select-none overflow-hidden overscroll-contain
          [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]
          ${status === 'playing' ? 'touch-none' : 'touch-manipulation'}`}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Topping Out, ${score} ${plural(score)} stacked`}
          className="absolute inset-0 h-full w-full"
        />

        {status === 'idle' && (
          <ScenePanel
            key="idle"
            testId={PANEL}
            title="Build the tower."
            actions={
              <>
                <PanelButton primary onClick={startGame}>Start building</PanelButton>
                <PanelButton onClick={() => setShowBoard(true)}>See the board</PanelButton>
              </>
            }
          >
            {short ? undefined : (
              <>
                <p>
                  Drop each floor on the last one. Whatever hangs over falls off. Land it dead on and every window
                  lights up.
                </p>
                <p className="mt-2 text-ui">
                  {isMobile ? 'Tap to drop each floor.' : 'Space or click drops a floor. P pauses.'}
                </p>
              </>
            )}
          </ScenePanel>
        )}

        {status === 'paused' && (
          <ScenePanel
            key="paused"
            testId={PANEL}
            title="Crane’s on hold."
            actions={
              <>
                <PanelButton primary onClick={resume}>Resume</PanelButton>
                <PanelButton onClick={endRun}>End run</PanelButton>
              </>
            }
          >
            {score} {plural(score)} up. {isMobile ? 'Tap to keep building.' : 'Space keeps building.'}
          </ScenePanel>
        )}

        {status === 'over' && (
          <ScenePanel
            key="over"
            testId={PANEL}
            title={result.missed ? 'That floor missed.' : 'You called it there.'}
            score={score}
            unit={unit}
          >
            {/* The leaderboard card, lined up with the panel, with one amber button. */}
            <div
              // Posting removes the name field; bring the keys back to the game.
              onSubmit={() => setTimeout(() => { if (document.activeElement === document.body) refocus(); })}
              className="[&>div]:max-w-none [&>div]:items-stretch [&>div>div]:justify-start [&>div>button]:self-start [&>div>button]:px-0
                         [&_[aria-live]]:min-h-0 [&_[aria-live]]:items-start [&_[aria-live]]:text-left [&_[aria-live]:empty]:-mb-3
                         [&_[type=button].text-white]:bg-accent-fill [&_[type=button].text-white]:!text-on-accent [&_[type=button].text-white:hover]:opacity-90
                         [&_[type=submit]]:border [&_[type=submit]]:border-border [&_[type=submit]]:!bg-transparent [&_[type=submit]]:!text-text"
            >
              <RunResult
                game="stacker"
                score={score}
                getToken={run.token}
                onPlayAgain={startGame}
                onShowBoard={() => setShowBoard(true)}
                mono={mono}
                playAgainLabel="Run it again"
              />
            </div>
          </ScenePanel>
        )}

        {showBoard && <BoardSheet game="stacker" onClose={() => { setShowBoard(false); refocus(); }} />}
      </div>
    </div>
  );
}
