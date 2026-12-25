/**
 * One ride on the Amber Line: the snake rules (logic.ts) plus what the night
 * scene adds on top of them. A ring of time around the waiting rider, the
 * streak it keeps alive, why a run ended, and the self-driving train that
 * plays behind the start panel. None of it changes the score: one rider, one
 * point, same grid and same speeds.
 */

import { rng } from '../scene/draw';
import {
  SNAKE_GRID, createSnake, enqueueTurn, randomCell, step, tickMs,
  type Cell, type Dir, type SnakeSpeed, type SnakeState,
} from './logic';

/** Reach the next rider inside this and the streak carries on. */
export const RING_SECONDS = 5;
/** Cells of faint track left behind the last car. */
const TRAIL = 14;

export type Crash = 'wall' | 'train';

export interface Ride {
  snake: SnakeState;
  /** Milliseconds banked toward the next move. */
  acc: number;
  /** Seconds left on the ring, as of the last move. */
  ring: number;
  streak: number;
  bestStreak: number;
  crash: Crash | null;
  /** Cells the train has just left, newest first. */
  trail: Cell[];
}

export type RideEvent =
  | { type: 'rider'; cell: Cell; streak: number; score: number }
  | { type: 'crash'; reason: Crash; cell: Cell };

type Pick = () => Cell;

const MOVES: Record<Dir, [number, number]> = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
const DIRS = Object.keys(MOVES) as Dir[];
const BACK: Record<Dir, Dir> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };

export function newRide(pick: Pick = randomCell): Ride {
  return { snake: createSnake(pick), acc: 0, ring: RING_SECONDS, streak: 0, bestStreak: 0, crash: null, trail: [] };
}

export function turn(ride: Ride, dir: Dir): Ride {
  return { ...ride, snake: enqueueTurn(ride.snake, dir) };
}

/** Move the train once. */
export function move(ride: Ride, ms: number, pick: Pick = randomCell): { ride: Ride; event: RideEvent | null } {
  const before = ride.snake;
  if (before.over) return { ride, event: null };
  const snake = step(before, pick);
  const ring = Math.max(0, ride.ring - ms / 1000);

  if (snake.over) {
    const [dx, dy] = MOVES[snake.dir];
    const x = before.body[0].x + dx;
    const y = before.body[0].y + dy;
    const reason: Crash = x < 0 || x >= SNAKE_GRID || y < 0 || y >= SNAKE_GRID ? 'wall' : 'train';
    return {
      ride: { ...ride, snake, ring, crash: reason },
      event: { type: 'crash', reason, cell: before.body[0] },
    };
  }

  const trail = snake.ate ? ride.trail : [before.body[before.body.length - 1], ...ride.trail].slice(0, TRAIL);
  if (!snake.ate) return { ride: { ...ride, snake, ring, trail }, event: null };

  const streak = ring > 0 ? ride.streak + 1 : 1;
  return {
    ride: { ...ride, snake, trail, streak, bestStreak: Math.max(ride.bestStreak, streak), ring: RING_SECONDS },
    event: { type: 'rider', cell: snake.body[0], streak, score: snake.score },
  };
}

/** Run the clock forward: as many moves as `ms` pays for at this speed. */
export function advance(ride: Ride, ms: number, speed: SnakeSpeed, pick: Pick = randomCell): { ride: Ride; events: RideEvent[] } {
  let next = { ...ride, acc: ride.acc + ms };
  const events: RideEvent[] = [];
  let tick = tickMs(speed, next.snake.score);
  while (next.acc >= tick && !next.snake.over) {
    const moved = move({ ...next, acc: next.acc - tick }, tick, pick);
    next = moved.ride;
    if (moved.event) events.push(moved.event);
    tick = tickMs(speed, next.snake.score);
  }
  return { ride: next, events };
}

/**
 * The self-driving train: the first step of the shortest way to the rider,
 * or any safe step when there is no way through.
 */
export function autopilot(s: SnakeState): Dir {
  const blocked = new Set(s.body.slice(0, -1).map(b => b.x + b.y * SNAKE_GRID));
  const free = (x: number, y: number) =>
    x >= 0 && x < SNAKE_GRID && y >= 0 && y < SNAKE_GRID && !blocked.has(x + y * SNAKE_GRID);
  const seen = new Set([s.body[0].x + s.body[0].y * SNAKE_GRID]);
  const queue: { x: number; y: number; first: Dir }[] = [];
  const visit = (x: number, y: number, first: Dir) => {
    if (!free(x, y) || seen.has(x + y * SNAKE_GRID)) return;
    seen.add(x + y * SNAKE_GRID);
    queue.push({ x, y, first });
  };

  for (const d of DIRS) {
    if (d !== BACK[s.dir]) visit(s.body[0].x + MOVES[d][0], s.body[0].y + MOVES[d][1], d);
  }
  const fallback = queue[0]?.first ?? s.dir;
  for (let i = 0; i < queue.length; i++) {
    const { x, y, first } = queue[i];
    if (x === s.food.x && y === s.food.y) return first;
    for (const d of DIRS) visit(x + MOVES[d][0], y + MOVES[d][1], first);
  }
  return fallback;
}

export function autoSteer(ride: Ride): Ride {
  return { ...ride, snake: { ...ride.snake, queue: [], dir: autopilot(ride.snake) } };
}

/** The self-driving run behind the start panel. It starts over before it gets crowded. */
export function attract(ride: Ride, ms: number, pick: Pick = randomCell): Ride {
  const tick = tickMs('classic', ride.snake.score);
  const acc = ride.acc + ms;
  if (acc < tick) return { ...ride, acc };
  const next = move(autoSteer(ride), tick, pick).ride;
  if (next.snake.over || next.snake.score >= 16) return posedRide();
  // A long stall is one move, never a burst to catch up.
  return { ...next, acc: Math.min(acc - tick, tick) };
}

/** A seeded source of cells, so the posed train looks the same every visit. */
export function seededPick(seed: number): Pick {
  const r = rng(seed);
  return () => ({ x: Math.floor(r() * SNAKE_GRID), y: Math.floor(r() * SNAKE_GRID) });
}

/**
 * A train already under way with `riders` aboard: what shows behind the start
 * panel, and what holds still there under reduced motion.
 */
export function posedRide(riders = 7, seed = 41): Ride {
  const pick = seededPick(seed);
  let ride = newRide(pick);
  for (let i = 0; i < 600 && ride.snake.score < riders && !ride.snake.over; i++) {
    ride = move(autoSteer(ride), 0, pick).ride;
  }
  return { ...ride, ring: RING_SECONDS * 0.7 };
}
