/**
 * One run across the bridge, as plain data: what has been typed, how long it
 * took and how it compares with the best. No DOM, so it is all testable.
 */

export interface Run {
  text: string;
  /** Characters done, including indentation that typed itself. */
  pos: number;
  /** Right keys the player pressed. */
  keys: number;
  misses: number;
  /** For each right key, milliseconds since the first key, pauses left out. */
  times: number[];
  /** Milliseconds counted before the last pause. */
  banked: number;
  /** When the clock last started, or null while it is stopped. */
  since: number | null;
  done: boolean;
}

export type KeyResult = 'hit' | 'miss' | 'finish' | 'ignored';

export function newRun(text: string): Run {
  return { text, pos: 0, keys: 0, misses: 0, times: [], banked: 0, since: null, done: false };
}

export function elapsed(run: Run, now: number): number {
  return run.banked + (run.since === null ? 0 : Math.max(0, now - run.since));
}

/** Stop the clock (the player looked away). The next key starts it again. */
export function pauseRun(run: Run, now: number): Run {
  if (run.since === null || run.done) return run;
  return { ...run, banked: elapsed(run, now), since: null };
}

/** Spaces after a new line type themselves. */
function skipIndent(text: string, from: number): number {
  let i = from;
  while (text[i] === ' ') i++;
  return i;
}

export function pressKey(run: Run, ch: string, now: number): { run: Run; result: KeyResult } {
  if (run.done || run.pos >= run.text.length) return { run, result: 'ignored' };
  const going: Run = run.since === null ? { ...run, since: now } : run;
  if (ch !== going.text[going.pos]) {
    return { run: { ...going, misses: going.misses + 1 }, result: 'miss' };
  }
  const ms = Math.round(elapsed(going, now));
  const pos = ch === '\n' ? skipIndent(going.text, going.pos + 1) : going.pos + 1;
  const done = pos >= going.text.length;
  return {
    run: {
      ...going,
      pos,
      keys: going.keys + 1,
      times: [...going.times, ms],
      banked: done ? ms : going.banked,
      since: done ? null : going.since,
      done,
    },
    result: done ? 'finish' : 'hit',
  };
}

/** Right keys a text takes: everything but the indentation. */
export function keyCount(text: string): number {
  return text.replace(/\n +/g, '\n').length;
}

/**
 * The first key starts the clock and takes no time, so it is not counted.
 * Five characters make a word.
 */
function wordsPerMinute(keys: number, ms: number): number {
  if (keys < 2 || ms <= 0) return 0;
  return Math.round(((keys - 1) / 5) / (ms / 60_000));
}

/** While typing, a short run is counted as at least five seconds, so the number climbs instead of spiking. */
export const SETTLE_MS = 5000;
export function liveWpm(keys: number, ms: number): number {
  return wordsPerMinute(keys, Math.max(ms, SETTLE_MS));
}

export function finalWpm(keys: number, ms: number): number {
  return wordsPerMinute(keys, ms);
}

export function accuracy(keys: number, misses: number): number {
  return keys + misses === 0 ? 100 : Math.floor((keys / (keys + misses)) * 100);
}

// ---------------------------------------------------------------------------
// The ghost and the best scores
// ---------------------------------------------------------------------------

export type Mode = 'code' | 'prose';

/**
 * Where the best score lives. Code keeps the key Type Racer used, so a score
 * saved there is still the one to beat. Plain sentences are quicker to type
 * than code, so they keep their own.
 */
export const BEST_KEY: Record<Mode, string> = {
  code: 'devos-typeracer-hs',
  prose: 'devos-bridge-prose-hs',
};

const GHOST_KEY = 'devos-bridge-ghosts';

/** Nobody types this fast. Type Racer accepted a paste, which could save thousands. */
export const MAX_WPM = 300;

export interface Ghost {
  wpm: number;
  /** Milliseconds at which each right key landed. */
  times: number[];
}

const plausible = (wpm: unknown): wpm is number => typeof wpm === 'number' && wpm > 0 && wpm <= MAX_WPM;

export function readBest(mode: Mode): number {
  try {
    const n = parseInt(localStorage.getItem(BEST_KEY[mode]) ?? '', 10);
    return plausible(n) ? n : 0;
  } catch {
    return 0;
  }
}

function readGhosts(): Record<string, Ghost> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(GHOST_KEY) ?? '{}');
    return all && typeof all === 'object' ? (all as Record<string, Ghost>) : {};
  } catch {
    return {};
  }
}

/** The recorded best run on one line, if its keys still match the line's. */
export function readGhost(lineId: string, keys: number): Ghost | null {
  const g = readGhosts()[lineId];
  return g && plausible(g.wpm) && Array.isArray(g.times) && g.times.length === keys ? g : null;
}

export function saveRun(mode: Mode, lineId: string, wpm: number, times: number[]): void {
  if (!plausible(wpm)) return;
  try {
    if (wpm > readBest(mode)) localStorage.setItem(BEST_KEY[mode], String(wpm));
    const ghosts = readGhosts();
    if (!plausible(ghosts[lineId]?.wpm) || wpm > ghosts[lineId].wpm || ghosts[lineId].times?.length !== times.length) {
      localStorage.setItem(GHOST_KEY, JSON.stringify({ ...ghosts, [lineId]: { wpm, times } }));
    }
  } catch {
    /* storage blocked: the run still counts for this visit */
  }
}

/**
 * How far the ghost car is, 0 to 1. A recorded run replays key by key; with
 * only a best number from another line, it drives at that pace.
 */
export function ghostProgress(o: { ghost: Ghost | null; best: number; keys: number; ms: number }): number | null {
  const { ghost, best, keys, ms } = o;
  if (ghost) {
    const t = ghost.times;
    let i = 0;
    while (i < t.length && t[i] <= ms) i++;
    if (i >= t.length) return 1;
    const from = i === 0 ? 0 : t[i - 1];
    const part = t[i] > from ? (ms - from) / (t[i] - from) : 0;
    return (i + part) / t.length;
  }
  if (!best || keys < 2) return null;
  const total = (((keys - 1) / 5) / best) * 60_000;
  return Math.min(1, ms / total);
}
