/**
 * The launcher's picture: one night in Boston with a place for each game.
 * Main Character is a billboard on a rooftop, Light the Bridge is the Zakim,
 * Amber Line is a station on the elevated track and Topping Out is a tower
 * going up.
 *
 * The launcher measures where each game's button landed and passes those boxes
 * in, so the picture and the words always line up. A wide window puts the four
 * in columns with the words on the river. A narrow one stacks them in rows with
 * the words on the left.
 */

import { bridgeGeometry, deckPosition } from './scene/bridge';
import { paintReflections } from './scene/city';
import { glow, moon, rng, sky, skyline, stars, water } from './scene/draw';
import { drawBridge } from './scene/drawBridge';
import type { SceneColors } from './scene/palette';
import type { PlayableId } from './registry';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Top of the words. In columns they sit on the river under the picture. */
  words: number;
  /** Right edge of the words. Stacked, the picture keeps clear of it. */
  wordsRight: number;
}

export interface Layout {
  w: number;
  h: number;
  columns: boolean;
  /** Bottom of the headline. */
  header: number;
  places: Record<PlayableId, Box>;
}

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** Where each place stands, worked out from its box. */
function plan({ columns, places, w, h, header }: Layout) {
  const { platformer: main, bridge, snake, stacker } = places;
  if (columns) {
    const horizon = main.words - 10;
    const top = main.y;
    const area = Math.max(80, horizon - top);
    // Everything grows with the window, so a maximized one isn't a tiny city.
    const scale = clamp(Math.min(main.w / 170, area / 370), 0.75, 2);
    const boardW = Math.min(main.w - 20, area * 0.6, 340);
    const roof = horizon - area * 0.26;
    const span = Math.min(bridge.w * 1.85, w * 0.52);
    const deck = horizon - Math.min(46 * scale, area * 0.2);
    return {
      horizon,
      river: horizon,
      top,
      area,
      scale,
      moon: { x: snake.x + snake.w * 0.45, y: top + Math.max(14, area * 0.11), r: 11 * Math.min(scale, 1.4) },
      board: { x: main.x + (main.w - boardW) / 2, y: roof - boardW * 0.625 - 16, w: boardW, h: boardW * 0.625 },
      roof,
      bridge: {
        x: bridge.x + bridge.w / 2 - span / 2,
        width: span,
        top: deck - Math.min(area * 0.62, 250 * scale),
        deck,
        water: horizon + 12,
      },
      track: horizon - 13 * scale,
      station: snake.x + snake.w / 2,
      tower: {
        x: stacker.x + stacker.w * 0.14,
        w: Math.min(stacker.w * 0.52, 120 * scale),
        floor: 11 * Math.min(scale, 1.5),
        base: horizon,
        mast: stacker.x + stacker.w - Math.max(14, stacker.w * 0.1),
        jib: horizon - area * 0.84,
        left: stacker.x + 6,
      },
    };
  }
  const picture = (box: Box) => ({ x: box.x + box.w * 0.55, w: box.w * 0.45 - 12 });
  const p = { main: picture(main), bridge: picture(bridge), snake: picture(snake), stacker: picture(stacker) };
  // The billboard fits between the words and the edge. Its lamp rail sticks
  // out 8px each side, and 12px of sky stays between the rail and the words.
  const room = { left: main.wordsRight + 20, right: w - 16 };
  const boardW = Math.min(room.right - room.left, (main.h - 34) * 1.6, 220);
  const board = { x: (room.left + room.right - boardW) / 2, y: main.y + Math.max(8, (main.h - boardW * 0.625) / 2 - 6), w: boardW, h: boardW * 0.625 };
  const deck = bridge.y + bridge.h - 16;
  return {
    horizon: deck,
    river: deck,
    top: main.y,
    area: main.h,
    scale: 1,
    // Halfway between the headline and the first words, clear of both.
    moon: { x: main.x + main.w * 0.46, y: (header + main.words) / 2, r: 9 },
    board,
    roof: board.y + board.h + 24,
    bridge: { x: p.bridge.x - 22, width: p.bridge.w + 30, top: bridge.y + 8, deck, water: deck + 14 },
    track: snake.y + snake.h - 20,
    station: p.snake.x + p.snake.w / 2,
    tower: {
      x: p.stacker.x + 2,
      w: p.stacker.w * 0.55,
      floor: 11,
      base: Math.min(h - 8, stacker.y + stacker.h - 12),
      mast: stacker.x + stacker.w - 16,
      jib: stacker.y + 24,
      left: p.stacker.x - 8,
    },
  };
}

/** A lamp on a short arm, pointing back up at what it lights. */
function lamp(ctx: CanvasRenderingContext2D, c: SceneColors, x: number, y: number) {
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(x - 1, y - 6, 2, 8);
  ctx.fillStyle = c.amber;
  ctx.fillRect(x - 3, y - 8, 6, 3);
  glow(ctx, c, x, y - 8, 15, 0.8);
}

/** One floor of the tower, with its row of windows. */
function floor(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  lit: (i: number) => boolean,
  body: string,
) {
  ctx.fillStyle = body;
  ctx.fillRect(x, y, w, h - 1.5);
  const count = Math.max(2, Math.floor((w - 6) / 10));
  const step = (w - 6) / count;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = lit(i) ? c.window : c.windowOff;
    ctx.fillRect(x + 3 + i * step + 1.5, y + 3, step - 3, h - 7);
  }
}

/** How many floors stand before the crane adds more. */
function baseFloors(tower: ReturnType<typeof plan>['tower']) {
  return Math.max(2, Math.min(18, Math.floor((tower.base - tower.jib - 46) / tower.floor) - 3));
}

/** What holds still behind the bridge. Painted once per size and theme. */
export function paintSkyline(ctx: CanvasRenderingContext2D, c: SceneColors, layout: Layout) {
  const { w, h, columns } = layout;
  const at = plan(layout);
  sky(ctx, c, w, h, at.horizon);
  stars(ctx, c, w, at.horizon * 0.85, 21);
  moon(ctx, c, at.moon.x, at.moon.y, at.moon.r);

  const tall = columns ? Math.min(74 * at.scale, at.area * 0.2) : 30;
  skyline(ctx, c, { width: w, base: at.river, maxHeight: tall, seed: 4, color: c.far, lit: 0.05 });
  skyline(ctx, c, { width: w, base: at.river, maxHeight: tall * 0.42, seed: 11, color: c.near, lit: 0.08 });
  water(ctx, c, at.river, w, Math.max(0, h - at.river), 6);

  // Stacked, the billboard stands on a tall building downtown, behind the bridge.
  if (!columns) block(ctx, c, at.board.x + at.board.w * 0.08, at.roof, at.board.w * 0.84, at.river - at.roof, c.far);

  // The road runs on past both ends of the bridge.
  ctx.fillStyle = c.near;
  ctx.fillRect(0, at.bridge.deck, w, 5);
  ctx.fillStyle = c.stone;
  ctx.fillRect(0, at.bridge.deck, w, 1.5);
}

/** A building with a few windows on. */
function block(ctx: CanvasRenderingContext2D, c: SceneColors, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c.stone;
  ctx.fillRect(x - 3, y, w + 6, 3);
  const r = rng(8);
  ctx.globalAlpha = 0.75;
  for (let row = y + 12; row < y + h - 8; row += 13) {
    for (let col = x + 9; col < x + w - 9; col += 14) {
      ctx.fillStyle = r() < 0.2 ? c.window : c.windowOff;
      ctx.fillRect(col, row, 5, 6);
    }
  }
  ctx.globalAlpha = 1;
}

/** What holds still in front of the bridge: the billboard and the track. */
export function paintStreet(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  layout: Layout,
  billboard: HTMLImageElement | null,
  mono: boolean,
) {
  const { w, h, columns } = layout;
  const at = plan(layout);

  // ── Main Character: a billboard up on a rooftop ───────────────────────────
  const b = at.board;
  ctx.fillStyle = c.stone;
  for (const k of [0.22, 0.78]) ctx.fillRect(b.x + b.w * k - 2, b.y + b.h, 4, Math.max(0, at.roof - b.y - b.h));
  if (columns) block(ctx, c, b.x + b.w * 0.08, at.roof, b.w * 0.84, at.horizon - at.roof, c.near);
  // The screen throws a little cool light on the night around it.
  glow(ctx, c, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.85, 0.22, c.beacon);
  ctx.fillStyle = c.stone;
  ctx.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
  ctx.fillStyle = '#0d0a1a';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  if (billboard?.complete && billboard.naturalWidth > 0) {
    ctx.drawImage(billboard, b.x, b.y, b.w, b.h);
    if (mono) {
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = '#000';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }
  }
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(b.x - 8, b.y + b.h + 8, b.w + 16, 2);
  for (const k of [0.16, 0.5, 0.84]) lamp(ctx, c, b.x + b.w * k, b.y + b.h + 16);

  // Stacked, the tower goes up on the near bank.
  if (!columns) {
    ctx.fillStyle = c.near;
    ctx.fillRect(at.tower.left, at.tower.base, w - at.tower.left, Math.max(0, h - at.tower.base));
    ctx.fillStyle = c.stone;
    ctx.fillRect(at.tower.left, at.tower.base, w - at.tower.left, 2);
  }

  // ── Amber Line: the elevated track ────────────────────────────────────────
  const s = at.scale;
  ctx.strokeStyle = c.stone;
  ctx.lineWidth = 3 * Math.min(s, 1.5);
  const foot = columns ? at.horizon + 10 : at.track + 30;
  for (let x = 18; x < w; x += 46 * s) {
    ctx.beginPath();
    ctx.moveTo(x, foot);
    ctx.lineTo(x, at.track + 9 * s);
    ctx.moveTo(x - 9 * s, at.track + 2);
    ctx.lineTo(x, at.track + 10 * s);
    ctx.lineTo(x + 9 * s, at.track + 2);
    ctx.stroke();
  }
  ctx.fillStyle = c.stone;
  ctx.fillRect(0, at.track, w, 4);
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(0, at.track, w, 1.5);
}

/** The train's head, `t` seconds into its run: across, a stop at the station, and on. */
export function trainHead(t: number, width: number, station: number, length: number) {
  const speed = 62;
  const stop = station + length / 2;
  const arrive = (stop + 10) / speed;
  const wait = 1.8;
  const leave = (width + length + 20 - stop) / speed;
  const at = t % (arrive + wait + leave);
  if (at < arrive) return -10 + at * speed;
  if (at < arrive + wait) return stop;
  return stop + (at - arrive - wait) * speed;
}

interface Moment {
  /** Seconds into each place's own loop. */
  phase: Record<PlayableId, number>;
  active: PlayableId | null;
  /** Reduced motion: every place shows its finished state. */
  still: boolean;
}

/** The lamp light on the picked place, and the bridge. Drawn over the skyline. */
export function paintBridgePlace(ctx: CanvasRenderingContext2D, c: SceneColors, layout: Layout, { phase, active, still }: Moment) {
  const { h, columns, places } = layout;
  const at = plan(layout);

  if (active) {
    const box = places[active];
    if (columns) {
      const g = ctx.createLinearGradient(0, box.y, 0, at.horizon);
      g.addColorStop(0, `${c.amber}00`);
      g.addColorStop(1, `${c.amber}30`);
      ctx.fillStyle = g;
      ctx.fillRect(box.x, box.y, box.w, at.horizon - box.y);
    } else {
      glow(ctx, c, box.x + box.w * 0.78, box.y + box.h / 2, box.h * 0.9, 0.22);
    }
  }

  // The cables light up one at a time.
  const b = at.bridge;
  const bridge = bridgeGeometry({ width: b.width, top: b.top, deck: b.deck, water: b.water, fan: columns ? 13 : 9 });
  const cycle = phase.bridge % 8;
  const progress = still ? 1 : cycle < 6 ? cycle / 6 : 1;
  ctx.save();
  ctx.translate(b.x, 0);
  drawBridge(ctx, c, bridge, b.width, { progress, done: progress === 1 });
  ctx.beginPath();
  ctx.rect(0, columns ? b.water : b.deck + 9, b.width, columns ? 16 : 56);
  ctx.clip();
  paintReflections(ctx, c, bridge, h);
  ctx.restore();
  const carX = b.x + deckPosition(bridge, progress);
  ctx.fillStyle = c.amber;
  ctx.fillRect(carX - 6, b.deck - 6, 12, 5);
  ctx.fillRect(carX - 3, b.deck - 9, 7, 3);
  glow(ctx, c, carX, b.deck - 4, 13, 0.7);
}

/** The train and the crane, over the street. */
export function paintLife(ctx: CanvasRenderingContext2D, c: SceneColors, layout: Layout, { phase, still }: Moment) {
  const { w, columns } = layout;
  const at = plan(layout);

  // ── Amber Line: riders wait, the train pulls in ───────────────────────────
  const s = columns ? at.scale : 0.85;
  const car = 24 * s;
  const length = car * 3 + 6;
  const sx = at.station;
  const head = still ? sx + length / 2 : trainHead(phase.snake, w, sx, length);
  const stopped = Math.abs(head - (sx + length / 2)) < 1;
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(sx - 36 * s, at.track - 30 * s, 72 * s, 3);
  ctx.fillRect(sx - 31 * s, at.track - 30 * s, 2, 30 * s);
  ctx.fillRect(sx + 29 * s, at.track - 30 * s, 2, 30 * s);
  glow(ctx, c, sx, at.track - 22 * s, 34 * s, 0.6);
  if (!stopped || still) {
    ctx.fillStyle = c.ink;
    for (const dx of [-10, 5]) {
      ctx.beginPath();
      ctx.arc(sx + dx * s, at.track - 14 * s, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx + (dx - 2.7) * s, at.track - 10 * s, 5.4 * s, 10 * s);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = head - (i + 1) * car - i * 3;
    const y = at.track - 14 * s;
    ctx.fillStyle = c.amber;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, car, 13 * s, i === 0 ? [3, 8 * s, 2, 3] : 3);
    else ctx.rect(x, y, car, 13 * s);
    ctx.fill();
    ctx.fillStyle = c.amberInk;
    const pane = (car - 6) / 3;
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 3 + k * pane, y + 3 * s, pane - 2, 4.5 * s);
  }
  glow(ctx, c, head, at.track - 7 * s, 20 * s, 0.8);

  // ── Topping Out: floors ride the jib out and drop ─────────────────────────
  const t = at.tower;
  const base = baseFloors(t);
  const beat = 2.2;
  const turn = still ? 2 : Math.floor(phase.stacker / beat) % 4;
  const u = still ? 0.55 : (phase.stacker % beat) / beat;
  const standing = base + Math.min(turn + (u > 0.92 ? 1 : 0), 3);
  const lit = rng(12);
  for (let i = 0; i < standing; i++) {
    const on = Array.from({ length: 24 }, () => lit() < 0.45);
    // A finished tower turns every window on.
    floor(ctx, c, { x: t.x, y: t.base - (i + 1) * t.floor, w: t.w, h: t.floor }, k => turn === 3 || on[k], c.stone);
  }
  // The crane: a lattice mast, the jib, and the floor on its cable.
  ctx.strokeStyle = c.stoneHi;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(t.mast - 4, t.base);
  ctx.lineTo(t.mast - 4, t.jib);
  ctx.moveTo(t.mast + 4, t.base);
  ctx.lineTo(t.mast + 4, t.jib);
  for (let y = t.base; y - 14 > t.jib; y -= 14) {
    ctx.moveTo(t.mast - 4, y);
    ctx.lineTo(t.mast + 4, y - 14);
  }
  ctx.moveTo(t.left, t.jib);
  ctx.lineTo(t.mast + 10, t.jib);
  ctx.moveTo(t.mast - 4, t.jib - 12);
  ctx.lineTo(t.left + 20, t.jib);
  ctx.moveTo(t.mast - 4, t.jib);
  ctx.lineTo(t.mast - 4, t.jib - 12);
  ctx.stroke();
  glow(ctx, c, t.mast - 4, t.jib - 12, 8, 0.8, c.beacon);
  if (turn < 3) {
    const from = t.mast - t.w - 4;
    const travel = Math.min(1, u / 0.55);
    const x = from + (t.x - from) * (1 - (1 - travel) ** 2);
    const rest = t.base - (base + turn + 1) * t.floor;
    const hang = t.jib + 16;
    const fall = u < 0.66 ? 0 : Math.min(1, (u - 0.66) / 0.26);
    const y = hang + (rest - hang) * fall * fall;
    if (fall === 0) {
      ctx.strokeStyle = c.stoneHi;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + t.w / 2, t.jib);
      ctx.lineTo(x + t.w / 2, y);
      ctx.stroke();
    }
    glow(ctx, c, x + t.w / 2, y + t.floor / 2, t.w * 0.7, 0.35);
    floor(ctx, c, { x, y, w: t.w, h: t.floor }, () => false, c.amber);
  }
}
