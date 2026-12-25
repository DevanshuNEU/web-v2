'use client';

/**
 * Light the Bridge: type a line, and every right key lights a cable on the
 * Zakim while a ghost car drives your best run.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import CodePanel from '../scene/CodePanel';
import SceneHeader, { type SceneStat } from '../scene/SceneHeader';
import ScenePanel, { PanelButton } from '../scene/ScenePanel';
import { layer } from '../scene/draw';
import { useAutoPause } from '../scene/useAutoPause';
import { useSceneColors } from '../scene/useSceneColors';
import { tones } from '../scene/tones';
import { useKeyboardInset } from '../scene/useKeyboardInset';
import { useSceneCanvas, type SceneFrame } from '../scene/useSceneCanvas';
import {
  accuracy, elapsed, finalWpm, ghostProgress, keyCount, liveWpm, newRun, pauseRun, pressKey,
  readBest, readGhost, saveRun, MAX_WPM, type Ghost, type Mode, type Run,
} from './run';
import { LINES } from './snippets';
import { paintBridge, paintLive, paintStill, sceneLayout, type SceneLayout } from './scene';

const MISS_MS = 450;
const PANEL_DELAY_MS = 700;

interface Result {
  wpm: number;
  acc: number;
  seconds: string;
  versus: string;
}

/** The best you had when this run started: what the ghost car drives. */
interface Rival {
  ghost: Ghost | null;
  best: number;
}

function loadRival(mode: Mode, index: number): Rival {
  const line = LINES[mode][index];
  return { ghost: readGhost(line.id, keyCount(line.text)), best: readBest(mode) };
}

export function versusBest(wpm: number, rival: Rival): string {
  const target = rival.ghost?.wpm ?? rival.best;
  if (!target) return 'Next time a ghost car drives this run.';
  const where = rival.ghost ? ' on this line' : '';
  const gap = wpm - target;
  if (gap > 0) return `${gap} WPM faster than your best${where}.`;
  if (gap < 0) return `${-gap} WPM behind your best${where}.`;
  return `Level with your best${where}.`;
}

function missHint(expected: string): string {
  if (expected === '\n') return 'That spot needs Enter.';
  if (expected === ' ') return 'That key should be a space.';
  return `That key should be ${expected}`;
}

export default function BridgeGame({ onBack, isMobile }: { onBack: () => void; isMobile: boolean }) {
  const mode: Mode = isMobile ? 'prose' : 'code';
  const lines = LINES[mode];
  const reduced = useReducedMotion() === true;
  const { colors, mono, key: themeKey } = useSceneColors();

  const [index, setIndex] = useState(0);
  const [run, setRun] = useState<Run>(() => newRun(lines[0].text));
  const [rival, setRival] = useState<Rival>(() => loadRival(mode, 0));
  const [best, setBest] = useState(() => readBest(mode));
  const [miss, setMiss] = useState(false);
  const [notice, setNotice] = useState<'paused' | 'rejected' | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [now, setNow] = useState(0);

  // Keys can arrive faster than renders, so the run is read from a ref.
  const runRef = useRef(run);
  const rivalRef = useRef(rival);
  rivalRef.current = rival;
  const missTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const panelTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const line = lines[index];
  const commit = useCallback((next: Run) => {
    runRef.current = next;
    setRun(next);
  }, []);

  // ── Layout ────────────────────────────────────────────────────────────────

  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const inset = useKeyboardInset(boxRef);
  const [size, setSize] = useState({ w: 0, h: 0, card: 170 });
  const compact = size.h > 0 && size.h < 300;
  // A phone on its side with the keyboard up: the game's own bar steps aside too.
  // Without the field in use there is no keyboard, and Back has to stay.
  const [typing, setTyping] = useState(false);
  const tight = isMobile && typing && inset.seen > 0 && inset.seen < 280;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;
    const measure = () => {
      const panel = card.firstElementChild as HTMLElement | null;
      const lines = panel?.querySelector('pre');
      // What the card would take with every line showing.
      const natural = panel
        ? panel.offsetHeight + (compact || !lines ? 0 : lines.scrollHeight - lines.clientHeight)
        : 0;
      const next = { w: stage.clientWidth, h: stage.clientHeight, card: natural || 170 };
      setSize(s => (s.w === next.w && s.h === next.h && s.card === next.card ? s : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    if (card.firstElementChild) observer.observe(card.firstElementChild);
    return () => observer.disconnect();
  }, [compact, tight, index, inset.top, inset.bottom]);

  // The bridge takes what the card leaves, so both are always on screen.
  const preferred = Math.round(size.w < 520 ? Math.min(260, size.h * 0.45) : size.h * 0.5);
  const roomy = size.h - size.card - 36 - 8;
  const deck = Math.max(tight ? 36 : 56, Math.min(preferred, roomy >= 140 ? roomy : size.h - size.card - 12 - 8));
  const cardTop = deck + (deck < 140 ? (tight ? 8 : 12) : 36);

  // ── Drawing ───────────────────────────────────────────────────────────────

  const cache = useRef<{ back?: HTMLCanvasElement; bridge?: HTMLCanvasElement; backKey: string; bridgeKey: string; layout?: SceneLayout; font: string }>(
    { backKey: '', bridgeKey: '', font: '' },
  );
  const shown = useRef(0);
  const doneAt = useRef(0);
  const missRef = useRef(miss);
  missRef.current = miss;
  const colorsRef = useRef(colors);
  colorsRef.current = colors;
  const deckRef = useRef(deck);
  deckRef.current = deck;
  const themeKeyRef = useRef(themeKey);
  themeKeyRef.current = themeKey;

  const draw = useCallback(({ ctx, w, h, dpr, dt, time }: SceneFrame) => {
    const c = colorsRef.current;
    const held = cache.current;
    const live = runRef.current;
    const backKey = `${w}x${h}x${dpr}/${deckRef.current}/${themeKeyRef.current}`;
    if (held.backKey !== backKey) {
      held.backKey = backKey;
      held.layout = sceneLayout(w, h, deckRef.current);
      held.back = layer(w, h, dpr, x => paintStill(x, c, held.layout!), held.back);
      held.bridgeKey = '';
    }
    const layout = held.layout!;
    const progress = live.pos / live.text.length;
    const bridgeKey = `${progress}/${missRef.current}/${live.done}`;
    if (held.bridgeKey !== bridgeKey) {
      held.bridgeKey = bridgeKey;
      held.bridge = layer(w, h, dpr, x => paintBridge(x, c, layout, { progress, miss: missRef.current, done: live.done }), held.bridge);
    }
    ctx.drawImage(held.back!, 0, 0, w, h);
    ctx.drawImage(held.bridge!, 0, 0, w, h);

    shown.current = reduced || progress < shown.current
      ? progress
      : shown.current + (progress - shown.current) * Math.min(1, dt * 12);
    const ms = elapsed(live, performance.now());
    const started = live.keys + live.misses > 0;
    if (!held.font) held.font = getComputedStyle(document.body).fontFamily || 'system-ui';
    paintLive(ctx, c, layout, {
      progress: live.done ? 1 : shown.current,
      // With reduced motion the ghost waits where it was at the last key.
      ghost: started ? ghostProgress({ ...rivalRef.current, keys: keyCount(live.text), ms }) : null,
      done: live.done,
      sinceDone: live.done ? time - doneAt.current : 0,
      time: reduced ? 0 : time,
      label: 'Your best',
      font: held.font,
    });
  }, [reduced]);

  const { canvasRef, redraw } = useSceneCanvas(draw, !reduced);
  useEffect(() => { redraw(); }, [redraw, run, miss, themeKey, deck]);

  // The header's number moves while the clock runs.
  const running = run.since !== null && !run.done;
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(performance.now());
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [running]);

  // ── Playing ───────────────────────────────────────────────────────────────

  const focusInput = useCallback(() => inputRef.current?.focus({ preventScroll: true }), []);

  const load = useCallback((next: number) => {
    const i = (next + lines.length) % lines.length;
    clearTimeout(missTimer.current);
    clearTimeout(panelTimer.current);
    // Rendered before focusing: a phone only opens its keyboard if focus
    // moves inside the tap that asked for it.
    flushSync(() => {
      setIndex(i);
      commit(newRun(lines[i].text));
      setRival(loadRival(mode, i));
      setMiss(false);
      setNotice(null);
      setResult(null);
      setShowResult(false);
    });
    shown.current = 0;
    if (inputRef.current) {
      inputRef.current.readOnly = false;
      inputRef.current.value = '';
    }
    focusInput();
  }, [lines, mode, commit, focusInput]);

  const finish = useCallback((done: Run) => {
    const ms = done.banked;
    const wpm = finalWpm(done.keys, ms);
    const rivalNow = rivalRef.current;
    saveRun(mode, lines[index].id, wpm, done.times);
    // From the run itself: with storage blocked there is nothing to read back.
    if (wpm <= MAX_WPM) setBest(b => Math.max(b, wpm));
    setResult({ wpm, acc: accuracy(done.keys, done.misses), seconds: (ms / 1000).toFixed(1), versus: versusBest(wpm, rivalNow) });
    doneAt.current = performance.now() / 1000;
    tones.rise();
    // Drop the phone keyboard so it never covers the result.
    if (isMobile) inputRef.current?.blur();
    panelTimer.current = setTimeout(() => setShowResult(true), reduced ? 0 : PANEL_DELAY_MS);
  }, [mode, lines, index, isMobile, reduced]);

  const onChar = useCallback((ch: string) => {
    const { run: next, result: hit } = pressKey(runRef.current, ch, performance.now());
    if (hit === 'ignored') return;
    commit(next);
    setNotice(null);
    clearTimeout(missTimer.current);
    if (hit === 'miss') {
      setMiss(true);
      tones.miss();
      missTimer.current = setTimeout(() => setMiss(false), MISS_MS);
      return;
    }
    setMiss(false);
    if (hit === 'finish') finish(next);
    else tones.tick(next.keys);
  }, [commit, finish]);

  const pause = useCallback(() => {
    const live = runRef.current;
    if (live.since === null || live.done) return;
    commit(pauseRun(live, performance.now()));
    setNotice('paused');
  }, [commit]);

  useAutoPause(rootRef, pause);

  // On a computer the keyboard is ready at once. A phone waits for a tap.
  useEffect(() => {
    if (isMobile) return;
    const t = setTimeout(focusInput, 120);
    return () => clearTimeout(t);
  }, [isMobile, focusInput]);

  useEffect(() => () => { clearTimeout(missTimer.current); clearTimeout(panelTimer.current); }, []);

  // ── Words ─────────────────────────────────────────────────────────────────

  const started = run.keys + run.misses > 0;
  const liveNumber = run.done
    ? result?.wpm ?? 0
    : liveWpm(run.keys, elapsed(run, Math.max(now, run.since ?? 0)));
  const stats: SceneStat[] = [
    { label: 'WPM', value: liveNumber },
    { label: 'Accuracy', value: `${accuracy(run.keys, run.misses)}%` },
    ...(best > 0 ? [{ label: 'Best', value: best, wideOnly: true }] : []),
  ];

  let hint = '';
  if (run.done) hint = '';
  else if (notice === 'rejected') hint = "Pasting doesn't count. Type it out.";
  else if (miss) hint = missHint(run.text[run.pos]);
  else if (notice === 'paused') hint = isMobile ? 'Paused. Tap the card to keep going.' : 'Paused. Click the card to keep going.';
  else if (!started) hint = isMobile ? 'Tap the card and type. The clock starts on your first key.' : 'Start typing. The clock starts on your first key.';
  else if (!isMobile) hint = 'Esc starts this line over.';

  return (
    <div ref={rootRef} data-testid="bridge-root" data-no-focus-ring className="flex h-full flex-col overflow-hidden">
      {!tight && (
        <SceneHeader
          title="Light the Bridge"
          stats={stats}
          restartLabel="Start this line over"
          onBack={onBack}
          onRestart={() => load(index)}
        />
      )}
      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden">
        <div
          ref={stageRef}
          data-testid="bridge-stage"
          className="absolute inset-x-0 touch-manipulation select-none overflow-hidden"
          style={{ top: inset.top, bottom: inset.bottom }}
          onPointerUp={e => {
            if (!run.done && !(e.target as HTMLElement).closest('button')) focusInput();
          }}
        >
          <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />

          <div
            ref={cardRef}
            // Kept in place while the result shows, so "Next line" can focus
            // the field in the same tap.
            className={`absolute left-1/2 flex w-[min(600px,calc(100%-24px))] -translate-x-1/2 flex-col ${
              showResult ? 'pointer-events-none opacity-0' : ''
            }`}
            aria-hidden={showResult || undefined}
            style={{ top: cardTop, maxHeight: Math.max(tight ? 64 : 96, size.h - cardTop - (tight ? 4 : 8)) }}
          >
            <CodePanel
              text={run.text}
              pos={run.pos}
              miss={miss}
              from={line.from}
              count={`Line ${index + 1} of ${lines.length}`}
              hint={hint}
              mono={mono}
              compact={compact}
              tight={tight}
              done={run.done}
              inputRef={inputRef}
              onChar={onChar}
              onReject={() => setNotice('rejected')}
              onEscape={() => load(index)}
              onBlur={() => { setTyping(false); pause(); }}
              onFocus={() => { setTyping(true); setNotice(n => (n === 'paused' ? null : n)); }}
            />
          </div>

          {showResult && result && (
            <ScenePanel
              testId="bridge-result"
              title="Bridge is lit."
              score={result.wpm}
              unit="WPM"
              actions={
                <>
                  <PanelButton primary focusOnMount onClick={() => load(index + 1)}>Next line</PanelButton>
                  <PanelButton onClick={() => load(index)}>Same line again</PanelButton>
                </>
              }
            >
              {result.acc}% accuracy in {result.seconds} seconds. {result.versus}
            </ScenePanel>
          )}
          <p role="status" className="sr-only">
            {result ? `Bridge is lit. ${result.wpm} words per minute.` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
