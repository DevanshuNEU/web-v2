/**
 * Topping Out, drawn: a tower going up on the near bank of the Charles, under
 * a crane jib, with the Zakim across the water. The sky runs from dusk to
 * night to dawn as the floor count climbs. Rules live in ./logic.ts; nothing
 * here changes where a floor lands.
 *
 * World units are logic.ts's: x across a WORLD_W column, y up, row i spanning
 * i * SLAB_H to (i + 1) * SLAB_H. A Frame maps them to the screen.
 */

import { bridgeGeometry } from '../scene/bridge';
import { paintReflections } from '../scene/city';
import { glow, mix, moon, rng, sky, skyline, stars, water } from '../scene/draw';
import { drawBridge } from '../scene/drawBridge';
import type { SceneColors } from '../scene/palette';
import { SLAB_H, WORLD_W, cameraTarget, type Debris, type Mover, type Slab } from './logic';

/** Rows tall the view always shows, so a wide window does not zoom in. */
export const VIEW_ROWS = 15;
/** How far above its row the sliding floor hangs. */
export const HOVER = 8;
/** Seconds a dropped floor takes to fall those units. */
export const FALL_T = 0.09;
/** Seconds for a perfect floor's windows to switch on, middle outward. */
export const LIGHT_T = 0.24;
export const FLASH_T = 0.6;

const PITCH = 16;
const WIN_W = 8;
const WIN_H = 11;
const WIN_INSET = 3;
/** Below this many screen pixels a floor is drawn as one lit band. */
const DETAIL_PX = 9;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ── Camera ────────────────────────────────────────────────────────────────

/** Screen pixels per world unit, and the screen y of the ground. */
export interface Frame {
  k: number;
  ground: number;
}

export function playScale(w: number, h: number): number {
  return Math.min(w / WORLD_W, h / (SLAB_H * VIEW_ROWS));
}

/** Where the ground sits before the tower is tall enough to move the camera. */
export function groundRest(h: number): number {
  return h - clamp(h * 0.3, 70, 230);
}

/** The camera while playing: it stays on the ground, then follows the top floor. */
export function playFrame(stackLen: number, w: number, h: number): Frame {
  const k = playScale(w, h);
  const cam = Math.max(cameraTarget(stackLen, h / k), (groundRest(h) - h) / k);
  return { k, ground: h + cam * k };
}

/** The start screen: the ground sits above the panel. */
export function idleFrame(w: number, h: number, panelTop: number): Frame {
  return { k: playScale(w, h), ground: Math.max(80, Math.min(groundRest(h), panelTop - 34)) };
}

/** The end of a run: the whole tower, and its tree, above the panel. */
export function overFrame(stackLen: number, w: number, h: number, panelTop: number): Frame {
  const ground = Math.max(72, panelTop - 20);
  const tall = stackLen * SLAB_H + 36;
  return { k: Math.min(playScale(w, h), (ground - 14) / tall), ground };
}

// ── Time of day ───────────────────────────────────────────────────────────

export type Sky = Pick<SceneColors, 'skyTop' | 'skyMid' | 'skyLow'>;

const s = (skyTop: string, skyMid: string, skyLow: string): Sky => ({ skyTop, skyMid, skyLow });

/** Dusk, night, dawn. */
const SKIES = {
  dark: [s('#1a2a38', '#43505a', '#a8704a'), s('#080d11', '#101a20', '#243138'), s('#24364c', '#6d6470', '#d9955f')],
  light: [s('#9fb0c2', '#cbc5c8', '#eab585'), s('#8799b0', '#a5b4c3', '#bfc6cd'), s('#b4cde0', '#efdccb', '#ffcd98')],
  darkMono: [s('#1d2326', '#3b4347', '#6a7073'), s('#090b0c', '#111517', '#262b2e'), s('#2b3236', '#62686c', '#aeb3b5')],
  lightMono: [s('#b0babf', '#cbd1d3', '#dadfe0'), s('#98a3a9', '#b0b9bd', '#c6cbcd'), s('#ccd5d9', '#e6e9ea', '#f4f4f2')],
};

/** Night is full by floor 18. The sun starts up after 40 and is up by 52. */
export function daylight(level: number) {
  return {
    dusk: clamp(level / 18, 0, 1),
    dawn: clamp((level - 40) / 12, 0, 1),
    stars: clamp(0.15 + (level / 18) * 0.85, 0, 1) * (1 - clamp((level - 40) / 9, 0, 1)),
    moon: clamp((level - 6) / 10, 0, 1) * (1 - clamp((level - 40) / 8, 0, 1)),
  };
}

export function skyAt(level: number, dark: boolean, mono: boolean): Sky {
  const [dusk, night, dawn] = SKIES[`${dark ? 'dark' : 'light'}${mono ? 'Mono' : ''}`];
  const t = daylight(level);
  const [from, to, k] = t.dawn > 0 ? [night, dawn, t.dawn] : [dusk, night, t.dusk];
  return s(mix(from.skyTop, to.skyTop, k), mix(from.skyMid, to.skyMid, k), mix(from.skyLow, to.skyLow, k));
}

// ── Far bank ──────────────────────────────────────────────────────────────

/** The far bank's waterline, in screen y, before the camera moves. */
export function farShore(h: number) {
  return groundRest(h) - clamp(h * 0.085, 20, 64);
}

/** Where the city layer stops being empty sky: nothing above this y is painted. */
export function cityTop(h: number) {
  const shore = farShore(h);
  return Math.max(0, shore - clamp(shore * 0.62, 60, 230) - 40);
}

/** The city across the river. Painted once; the camera only moves it. */
export function paintCity(ctx: CanvasRenderingContext2D, c: SceneColors, w: number, h: number) {
  const shore = farShore(h);
  const tall = clamp(shore * 0.26, 24, 100);
  skyline(ctx, c, { width: w, base: shore, maxHeight: tall, seed: 4, color: c.far, lit: 0.05 });

  // Wider than a phone, so its towers clear both sides of yours.
  const span = Math.min(900, Math.max(w * 1.04, 640));
  const height = clamp(shore * 0.62, 60, 230);
  const bridge = bridgeGeometry({ width: span, top: shore - height, deck: shore - 12, water: shore + 12, fan: 14 });
  ctx.save();
  ctx.translate((w - span) / 2, 0);
  drawBridge(ctx, c, bridge, span, { progress: 0 });
  ctx.restore();

  skyline(ctx, c, { width: w, base: shore, maxHeight: tall * 0.34, seed: 11, color: c.near, lit: 0.09 });
  water(ctx, c, shore, w, Math.max(0, h - shore), 6);
  ctx.save();
  ctx.translate((w - span) / 2, 0);
  paintReflections(ctx, c, { ...bridge, pylons: bridge.pylons }, h);
  ctx.restore();
}

/** How far the far bank has moved: with the tower on the way down, slower as you climb. */
export function cityShift(h: number, frame: Frame): number {
  const rise = frame.ground - groundRest(h);
  return rise > 0 ? rise * 0.32 : rise;
}

// ── Sky ───────────────────────────────────────────────────────────────────

export function paintSky(
  ctx: CanvasRenderingContext2D, c: SceneColors, w: number, h: number, level: number, mono: boolean,
) {
  const t = daylight(level);
  const colors = skyAt(level, c.dark, mono);
  sky(ctx, colors, w, h, h);
  if (t.moon > 0) {
    ctx.globalAlpha = t.moon;
    moon(ctx, c, w * 0.17, clamp(h * 0.24, 40, 190) - t.moon * 14, clamp(h * 0.022, 8, 14));
    ctx.globalAlpha = 1;
  }
  if (t.dawn > 0) {
    const sun = mono ? '#ffffff' : '#ffc27a';
    const y = h * (1.06 - t.dawn * 0.2);
    glow(ctx, c, w * 0.24, y, Math.max(w, h) * 0.55, 0.45 * t.dawn, sun);
    ctx.globalAlpha = t.dawn;
    ctx.fillStyle = mono ? '#e4e4e7' : '#ffe0b0';
    ctx.beginPath();
    ctx.arc(w * 0.13, y - h * 0.04, clamp(h * 0.035, 12, 24), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function paintStars(ctx: CanvasRenderingContext2D, c: SceneColors, w: number, h: number) {
  stars(ctx, c, w, h * 0.8, 47);
}

/** Thin cloud bands you climb past, so height still reads once the city is gone. */
const CLOUDS = (() => {
  const r = rng(77);
  return Array.from({ length: 14 }, (_, i) => ({ floor: 20 + i * 11 + r() * 6, x: r(), w: 70 + r() * 130 }));
})();

export function paintClouds(ctx: CanvasRenderingContext2D, c: SceneColors, w: number, h: number, frame: Frame) {
  const rise = frame.ground - groundRest(h);
  for (const cl of CLOUDS) {
    const y = (rise - cl.floor * SLAB_H * frame.k * 0.7) * 0.8 + h * 0.5;
    if (y < -30 || y > h + 30) continue;
    const x = cl.x * w;
    // A soft, flat wisp: two lamp glows pressed almost level.
    for (const [dx, size] of [[0, 1], [0.55, 0.7]]) {
      ctx.save();
      ctx.translate(x + cl.w * dx, y - dx * 6);
      ctx.scale(1, 0.11);
      glow(ctx, c, 0, 0, cl.w * size, c.dark ? 0.13 : 0.9, '#ffffff');
      ctx.restore();
    }
  }
}

// ── The tower ─────────────────────────────────────────────────────────────

/** How a floor landed, which decides its windows. */
export interface Look {
  /** Landed dead on: every window lights. */
  full: boolean;
  /** Share of the dropped floor that was cut off, 0 for a full one. */
  cut: number;
  /** The side it was cut on. */
  side: 1 | -1;
  /** Scene time it landed. */
  at: number;
  grew: boolean;
}

/** Window centres, in world x, on a floor spanning x to x + w. */
export function windowSlots(x: number, w: number, anchor: number): number[] {
  const out: number[] = [];
  let n = Math.ceil((x + WIN_INSET + WIN_W / 2 - anchor) / PITCH - 0.5);
  for (let cx = anchor + PITCH * (n + 0.5); cx + WIN_W / 2 <= x + w - WIN_INSET; cx = anchor + PITCH * (++n + 0.5)) {
    out.push(cx);
  }
  return out;
}

/** A sloppy floor leaves windows dark on the side that was cut: more for a worse drop. */
export function darkWindows(count: number, cut: number): number {
  if (count < 2 || cut <= 0) return 0;
  return clamp(Math.round(count * Math.min(0.75, cut * 2.5)), 1, count - 1);
}

function colorsFor(c: SceneColors, mono: boolean) {
  const lit = mono && !c.dark ? '#f8fafa' : c.amber;
  return {
    lit,
    mover: c.amber,
    moverHi: c.dark ? '#ffd9a6' : mono ? '#3d4b54' : '#ffc372',
    moverPane: c.amberInk,
    body: c.stone,
    edge: c.stoneHi,
  };
}

export interface TowerView {
  w: number;
  h: number;
  frame: Frame;
  mono: boolean;
  /** Scene time, for windows switching on and the lamp flash. */
  time: number;
  reduced: boolean;
}

const sx = (v: TowerView, x: number) => v.w / 2 + (x - WORLD_W / 2) * v.frame.k;
const sy = (v: TowerView, y: number) => v.frame.ground - y * v.frame.k;

/** How far a floor that landed at `at` still has to fall, in world units. */
export function fallOffset(age: number): number {
  if (age >= FALL_T) return 0;
  const t = Math.max(0, age) / FALL_T;
  return HOVER * (1 - t * t);
}

function paintFloor(ctx: CanvasRenderingContext2D, c: SceneColors, v: TowerView, slab: Slab, row: number, look?: Look) {
  const { k } = v.frame;
  const age = look && !v.reduced ? v.time - look.at : Infinity;
  const drop = look && !v.reduced ? fallOffset(age) : 0;
  const x = sx(v, slab.x);
  const y = sy(v, (row + 1) * SLAB_H + drop);
  const w = slab.w * k;
  const h = SLAB_H * k;
  const col = colorsFor(c, v.mono);

  ctx.fillStyle = col.body;
  ctx.fillRect(x, y, w, Math.max(1, h));
  if (h >= 4) {
    ctx.fillStyle = col.edge;
    ctx.fillRect(x, y, w, Math.max(1, h * 0.12));
    ctx.fillStyle = c.near;
    ctx.fillRect(x, y + h - 1, w, 1);
  }
  if (!look) return;

  if (h < DETAIL_PX) {
    ctx.fillStyle = col.lit;
    const share = look.full ? 1 : 1 - Math.min(0.75, look.cut * 2.5);
    const band = Math.max(0, w - 2) * share;
    ctx.globalAlpha = look.full ? 1 : 0.7;
    ctx.fillRect(look.side > 0 ? x + 1 : x + w - 1 - band, y + h * 0.3, band, Math.max(0.8, h * 0.45));
    ctx.globalAlpha = 1;
    return;
  }

  const slots = windowSlots(slab.x, slab.w, WORLD_W / 2);
  const dark = look.full ? 0 : darkWindows(slots.length, look.cut);
  const lampsOn = age >= FALL_T;
  const middle = slab.x + slab.w / 2;
  const top = y + (SLAB_H - WIN_H) * 0.56 * k;

  if (look.full && lampsOn) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(1, 0.24);
    glow(ctx, c, 0, 0, w * 0.64, 0.2, col.lit);
    ctx.restore();
  }

  for (let i = 0; i < slots.length; i++) {
    const cx = slots[i];
    const cutSide = look.side > 0 ? i >= slots.length - dark : i < dark;
    const wait = look.full ? FALL_T + (Math.abs(cx - middle) / (slab.w / 2 || 1)) * LIGHT_T : FALL_T;
    const on = !cutSide && age >= wait;
    ctx.fillStyle = on ? col.lit : c.windowOff;
    ctx.fillRect(sx(v, cx - WIN_W / 2), top, WIN_W * k, WIN_H * k);
  }

  // Three in a row widened the floor: every lamp on it flares once.
  if (look.grew && !v.reduced && age < FLASH_T) {
    for (const cx of slots) glow(ctx, c, sx(v, cx), y + h / 2, h * 0.9, 1 - age / FLASH_T, col.lit);
  }
}

/** The quay the tower stands on, and its lamps in the water. */
function paintQuay(ctx: CanvasRenderingContext2D, c: SceneColors, v: TowerView, lit: number) {
  const { ground, k } = v.frame;
  if (ground > v.h + 2) return;
  const x = sx(v, WORLD_W / 2 - 132);
  const w = 264 * k;
  const deck = Math.max(3, 9 * k);
  ctx.fillStyle = c.stone;
  for (let i = 0; i <= 4; i++) ctx.fillRect(x + 6 * k + (i * (w - 16 * k)) / 4, ground, 4 * k, 26 * k);
  ctx.fillRect(x, ground, w, deck);
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(x, ground, w, Math.max(1, deck * 0.25));

  const r = rng(19);
  ctx.fillStyle = v.mono && !c.dark ? c.stone : c.amber;
  const dashes = Math.min(26, lit * 3);
  for (let i = 0; i < dashes; i++) {
    const y = ground + deck + 8 + r() * 60 * k;
    const dx = WORLD_W / 2 + (r() - 0.5) * 190;
    ctx.globalAlpha = 0.1 + r() * 0.22;
    ctx.fillRect(sx(v, dx), y, (5 + r() * 14) * k, 1.5);
  }
  ctx.globalAlpha = 1;
}

/** Every floor on screen, from the lobby up. */
export function paintTower(
  ctx: CanvasRenderingContext2D, c: SceneColors, v: TowerView, stack: Slab[], looks: (Look | undefined)[],
) {
  const { k, ground } = v.frame;
  paintQuay(ctx, c, v, stack.length - 1);
  const first = Math.max(0, Math.floor((ground - v.h) / (SLAB_H * k)) - 1);
  const last = Math.min(stack.length - 1, Math.ceil(ground / (SLAB_H * k)) + 1);
  for (let i = first; i <= last; i++) paintFloor(ctx, c, v, stack[i], i, i === 0 ? undefined : looks[i]);

  // The lobby: a door with a light on.
  if (first === 0 && stack.length) {
    const base = stack[0];
    ctx.fillStyle = c.window;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(sx(v, base.x + base.w / 2 - 11), sy(v, 17), 22 * k, 17 * k);
    ctx.fillStyle = c.near;
    ctx.globalAlpha = 1;
    ctx.fillRect(sx(v, base.x + base.w / 2 - 0.75), sy(v, 17), Math.max(1, 1.5 * k), 17 * k);
    for (const cx of windowSlots(base.x, base.w, WORLD_W / 2)) {
      if (Math.abs(cx - WORLD_W / 2) < 20) continue;
      ctx.fillStyle = c.windowOff;
      ctx.fillRect(sx(v, cx - WIN_W / 2), sy(v, 19), WIN_W * k, 12 * k);
    }
  }
}

/** The overhang, or the whole floor on a miss, tumbling. */
export function paintDebris(ctx: CanvasRenderingContext2D, c: SceneColors, v: TowerView, debris: Debris[]) {
  const col = colorsFor(c, v.mono);
  const { k } = v.frame;
  for (const d of debris) {
    const w = d.w * k;
    const h = SLAB_H * k;
    const x = sx(v, d.x + d.w / 2);
    const y = sy(v, d.y + SLAB_H / 2 + (v.reduced ? 0 : fallOffset(d.age)));
    if (y - w > v.h) continue;
    ctx.save();
    ctx.globalAlpha = clamp((1 - d.age / d.life) * 2.2, 0, 1);
    ctx.translate(x, y);
    ctx.rotate(d.rot);
    ctx.fillStyle = col.mover;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = col.moverHi;
    ctx.fillRect(-w / 2, -h / 2, w, h * 0.12);
    ctx.fillStyle = col.moverPane;
    ctx.globalAlpha *= 0.55;
    for (const cx of windowSlots(d.x, d.w, d.x + d.w / 2)) {
      ctx.fillRect((cx - d.x - d.w / 2 - WIN_W / 2) * k, -h / 2 + (SLAB_H - WIN_H) * 0.56 * k, WIN_W * k, WIN_H * k);
    }
    ctx.restore();
  }
}

/**
 * The crane, and your floor hanging from its trolley. The floor slides in a
 * straight line and never swings.
 */
export function paintCrane(
  ctx: CanvasRenderingContext2D, c: SceneColors, v: TowerView, rows: number, mover: Mover | null, moverX: number,
) {
  const { k } = v.frame;
  const jib = Math.round(sy(v, (rows + 1) * SLAB_H + HOVER + 30));
  const mast = Math.round(Math.min(v.w - 16, sx(v, WORLD_W + 22)));
  const half = 7;
  const depth = 9;

  ctx.strokeStyle = c.stoneHi;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Mast: two uprights and their bracing, down to the quay or off the screen.
  const foot = Math.min(v.h + 20, v.frame.ground);
  ctx.moveTo(mast - half, foot);
  ctx.lineTo(mast - half, jib - 30);
  ctx.moveTo(mast + half, foot);
  ctx.lineTo(mast + half, jib - 30);
  for (let y = foot, i = 0; y > jib - 22; y -= 16, i++) {
    ctx.moveTo(mast + (i % 2 ? half : -half), y);
    ctx.lineTo(mast + (i % 2 ? -half : half), y - 16);
  }
  // Jib: a truss across the site, with its tie lines from the mast head.
  const left = 8;
  const right = Math.min(v.w - 2, mast + 34);
  ctx.moveTo(left, jib);
  ctx.lineTo(right, jib);
  ctx.moveTo(left, jib - depth);
  ctx.lineTo(mast, jib - depth);
  ctx.moveTo(left, jib);
  ctx.lineTo(left, jib - depth);
  for (let x = left, i = 0; x < mast - 14; x += 14, i++) {
    ctx.moveTo(x, i % 2 ? jib - depth : jib);
    ctx.lineTo(x + 14, i % 2 ? jib : jib - depth);
  }
  ctx.moveTo(mast, jib - 34);
  ctx.lineTo(left + (mast - left) * 0.3, jib - depth);
  ctx.moveTo(mast, jib - 34);
  ctx.lineTo(right, jib);
  ctx.moveTo(mast, jib - 34);
  ctx.lineTo(mast, jib - 24);
  ctx.stroke();
  ctx.fillStyle = c.stone;
  ctx.fillRect(right - 14, jib, 14, 10);
  glow(ctx, c, mast, jib - 34, 10, 0.8, c.beacon);

  if (!mover) return;
  const col = colorsFor(c, v.mono);
  const x = sx(v, moverX);
  const y = sy(v, (rows + 1) * SLAB_H + HOVER);
  const w = mover.w * k;
  const h = SLAB_H * k;
  const cx = x + w / 2;
  const trolley = clamp(cx, left + 9, mast - 9);

  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(trolley - 9, jib - 1, 18, 7);
  ctx.strokeStyle = c.ink;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const hook = jib + (y - jib) * 0.45;
  ctx.moveTo(trolley, jib + 6);
  ctx.lineTo(cx, hook);
  ctx.moveTo(x + w * 0.18, y);
  ctx.lineTo(cx, hook);
  ctx.lineTo(x + w * 0.82, y);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(cx, y + h / 2);
  ctx.scale(1, 0.4);
  glow(ctx, c, 0, 0, w * 0.72, 0.34, col.mover);
  ctx.restore();

  ctx.fillStyle = col.mover;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col.moverHi;
  ctx.fillRect(x, y, w, Math.max(1, h * 0.12));
  ctx.fillStyle = col.moverPane;
  ctx.globalAlpha = 0.6;
  for (const wx of windowSlots(moverX, mover.w, moverX + mover.w / 2)) {
    ctx.fillRect(sx(v, wx - WIN_W / 2), y + (SLAB_H - WIN_H) * 0.56 * k, WIN_W * k, WIN_H * k);
  }
  ctx.globalAlpha = 1;
}

/** An evergreen on the top beam, which is what ironworkers do at a topping out. */
export function paintTree(
  ctx: CanvasRenderingContext2D, c: SceneColors, v: TowerView, top: Slab, rows: number, alpha: number,
) {
  if (alpha <= 0) return;
  const x = sx(v, top.x + top.w / 2);
  const y = sy(v, rows * SLAB_H);
  const size = clamp(34 * v.frame.k, 18, 38);
  const green = v.mono ? (c.dark ? '#a1a1aa' : '#3f3f46') : c.dark ? '#5f9e74' : '#2f6b48';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(x - size * 0.7, y - 3, size * 1.4, 3);
  ctx.fillStyle = c.near;
  ctx.fillRect(x - size * 0.06, y - size * 0.3, size * 0.12, size * 0.28);
  ctx.fillStyle = green;
  for (let i = 0; i < 3; i++) {
    const base = y - size * (0.2 + i * 0.24);
    const spread = size * (0.36 - i * 0.075);
    ctx.beginPath();
    ctx.moveTo(x - spread, base);
    ctx.lineTo(x + spread, base);
    ctx.lineTo(x, base - size * 0.42);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
