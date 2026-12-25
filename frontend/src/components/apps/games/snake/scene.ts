/**
 * The Amber Line, seen from above: rooftops, parks and a lamp at each
 * crossing, the river and the Zakim below on a tall screen, the waiting rider
 * and the train. Everything that holds still is painted once into a layer.
 */

import { bridgeGeometry } from '../scene/bridge';
import { paintReflections } from '../scene/city';
import { glow, layer, mix, rng, skyline, water } from '../scene/draw';
import { drawBridge } from '../scene/drawBridge';
import type { SceneColors } from '../scene/palette';
import { SNAKE_GRID, type Cell } from './logic';
import type { Pose } from './track';

/** Cells between streets. */
const BLOCK = 4;

export interface Layout {
  w: number;
  h: number;
  /** One cell, in CSS pixels. */
  cs: number;
  ox: number;
  oy: number;
  /** The board's side. */
  size: number;
}

/** The biggest board that fits. A tall screen keeps it high and gives the rest to the river. */
export function sceneLayout(w: number, h: number): Layout {
  const cs = Math.max(4, Math.floor((Math.min(w, h) - 8) / SNAKE_GRID));
  const size = cs * SNAKE_GRID;
  const ox = Math.round((w - size) / 2);
  const tall = h - size > 140;
  const oy = tall ? Math.min(12, ox + 4) : Math.round((h - size) / 2);
  return { w, h, cs, ox, oy, size };
}

export const px = (L: Layout, cellX: number) => L.ox + cellX * L.cs;
export const py = (L: Layout, cellY: number) => L.oy + cellY * L.cs;

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ── Still scenery ────────────────────────────────────────────────────────────

export function paintMap(ctx: CanvasRenderingContext2D, c: SceneColors, L: Layout) {
  const { w, h, cs, ox, oy, size } = L;
  ctx.fillStyle = c.dark ? mix(c.ground, '#000000', 0.35) : mix(c.ground, c.far, 0.3);
  ctx.fillRect(0, 0, w, h);
  const river = h - (oy + size) > 140;
  // On a tall screen the city ends just past the board, so the bank stays clean.
  rooftops(ctx, c, L, river ? oy + size + 6 : h);
  if (river) riverside(ctx, c, L);

  ctx.fillStyle = c.ground;
  box(ctx, ox, oy, size, size, 8);
  ctx.fill();
  blocks(ctx, c, L);

  // A lamp at each crossing. Pale, so amber stays the player's.
  for (let gy = BLOCK; gy < SNAKE_GRID; gy += BLOCK) {
    for (let gx = BLOCK; gx < SNAKE_GRID; gx += BLOCK) {
      const x = ox + gx * cs;
      const y = oy + gy * cs;
      glow(ctx, c, x, y, cs, 0.16, c.window);
      ctx.fillStyle = c.window;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(x - 1, y - 1, 2, 2);
      ctx.globalAlpha = 1;
    }
  }

  // A dot per cell, to line up a turn.
  ctx.fillStyle = c.cable;
  for (let y = 0; y < SNAKE_GRID; y++) {
    for (let x = 0; x < SNAKE_GRID; x++) ctx.fillRect(ox + (x + 0.5) * cs - 1, oy + (y + 0.5) * cs - 1, 2, 2);
  }

  // The wall. It ends runs, so it is the brightest line on the map.
  ctx.strokeStyle = c.stoneHi;
  ctx.lineWidth = 2;
  box(ctx, ox - 1, oy - 1, size + 2, size + 2, 9);
  ctx.stroke();
}

function rooftops(ctx: CanvasRenderingContext2D, c: SceneColors, L: Layout, floor: number) {
  const { w, cs, ox, oy, size } = L;
  const r = rng(17);
  const unit = Math.max(30, cs * 1.7);
  for (let y = -unit / 2; y < floor; y += unit) {
    for (let x = -unit / 3; x < w; x += unit) {
      const bw = unit - 7 - r() * 8;
      const bh = unit - 7 - r() * 8;
      const lit = r();
      if (x + bw > ox - 6 && x < ox + size + 6 && y + bh > oy - 6 && y < oy + size + 6) continue;
      ctx.fillStyle = c.block;
      box(ctx, x, y, bw, bh, 2);
      ctx.fill();
      ctx.strokeStyle = c.blockEdge;
      ctx.lineWidth = 1;
      box(ctx, x + 3.5, y + 3.5, bw - 7, bh - 7, 1);
      ctx.stroke();
      if (lit < 0.3) {
        ctx.fillStyle = c.window;
        ctx.globalAlpha = c.dark ? 0.35 : 0.9;
        ctx.fillRect(x + 7 + r() * (bw - 18), y + 7 + r() * (bh - 18), 4, 4);
        ctx.globalAlpha = 1;
      }
    }
  }
}

/** The far bank, the Charles and the Zakim, under the board on a tall screen. */
function riverside(ctx: CanvasRenderingContext2D, c: SceneColors, L: Layout) {
  const { w, h, oy, size } = L;
  const bank = oy + size + 36;
  skyline(ctx, c, { width: w, base: bank, maxHeight: 24, seed: 9, color: c.far, lit: 0.1 });
  water(ctx, c, bank, w, h - bank, 8);
  const room = h - bank;
  if (room < 90) return;
  const bridge = bridgeGeometry({
    width: w,
    top: bank + room * 0.24,
    deck: h - room * 0.24,
    water: h - room * 0.14,
    fan: 13,
  });
  // Held back, so the board stays the brightest thing on the screen.
  ctx.globalAlpha = 0.8;
  drawBridge(ctx, c, bridge, w, { progress: 0 });
  ctx.globalAlpha = 1;
  paintReflections(ctx, c, bridge, h);
}

function blocks(ctx: CanvasRenderingContext2D, c: SceneColors, L: Layout) {
  const { cs, ox, oy } = L;
  const r = rng(23);
  const lawn = mix(c.park, c.dark ? '#3d5b48' : '#8fae92', 0.35);
  for (let gy = 0; gy < SNAKE_GRID; gy += BLOCK) {
    for (let gx = 0; gx < SNAKE_GRID; gx += BLOCK) {
      const park = r() < 0.14;
      const x = ox + gx * cs + cs * 0.2;
      const y = oy + gy * cs + cs * 0.2;
      const side = BLOCK * cs - cs * 0.4;
      ctx.fillStyle = park ? c.park : c.block;
      box(ctx, x, y, side, side, cs * 0.3);
      ctx.fill();

      if (park) {
        ctx.fillStyle = lawn;
        for (let i = 0; i < 9; i++) disc(ctx, x + cs * 0.5 + r() * (side - cs), y + cs * 0.5 + r() * (side - cs), cs * (0.16 + r() * 0.22));
        continue;
      }

      // Two roofs to a block, split one way or the other.
      const cut = 0.35 + r() * 0.3;
      const tall = r() < 0.5;
      const roofs = tall ? [[0, 0, cut, 1], [cut, 0, 1 - cut, 1]] : [[0, 0, 1, cut], [0, cut, 1, 1 - cut]];
      for (const [rx, ry, rw, rh] of roofs) {
        const bx = x + rx * side;
        const by = y + ry * side;
        const bw = rw * side;
        const bh = rh * side;
        ctx.strokeStyle = c.blockEdge;
        ctx.lineWidth = 1;
        box(ctx, bx + 3.5, by + 3.5, bw - 7, bh - 7, 3);
        ctx.stroke();
        if (r() < 0.65) {
          ctx.fillStyle = c.blockEdge;
          ctx.fillRect(bx + 8 + r() * Math.max(0, bw - 30), by + 8 + r() * Math.max(0, bh - 28), cs * 0.5, cs * 0.35);
        }
        if (r() < 0.4) {
          ctx.fillStyle = c.window;
          ctx.globalAlpha = c.dark ? 0.26 : 0.9;
          ctx.fillRect(bx + 7 + r() * Math.max(0, bw - 20), by + 7 + r() * Math.max(0, bh - 22), cs * 0.2, cs * 0.3);
          ctx.globalAlpha = 1;
        }
      }
    }
  }
}

// ── The train ────────────────────────────────────────────────────────────────

export interface Sprites {
  car: HTMLCanvasElement;
  engine: HTMLCanvasElement;
  darkCar: HTMLCanvasElement;
  darkEngine: HTMLCanvasElement;
  /** The headlight's cone, pointing right from its left edge. */
  beam: HTMLCanvasElement;
  /** A sprite's side, in CSS pixels. */
  side: number;
}

export function trainSprites(c: SceneColors, mono: boolean, cs: number, dpr: number): Sprites {
  const side = Math.ceil(cs * 1.3);
  const mid = side / 2;
  const edge = Math.max(1, cs * 0.08);
  // The lit strip on each roof. Under Mono at night the train is already white.
  const strip = mono && c.dark ? '#8f969c' : c.window;

  const car = (dark: boolean) => layer(side, side, dpr, ctx => {
    const long = cs * 0.84;
    const wide = cs * 0.66;
    ctx.fillStyle = dark ? c.stone : c.amber;
    box(ctx, mid - long / 2, mid - wide / 2, long, wide, cs * 0.16);
    ctx.fill();
    ctx.strokeStyle = dark ? c.near : c.amberInk;
    ctx.lineWidth = edge;
    ctx.stroke();
    ctx.fillStyle = dark ? c.near : strip;
    box(ctx, mid - cs * 0.2, mid - cs * 0.08, cs * 0.4, cs * 0.16, cs * 0.08);
    ctx.fill();
  });

  const engine = (dark: boolean) => layer(side, side, dpr, ctx => {
    const back = mid - cs * 0.46;
    const nose = mid + cs * 0.52;
    const half = cs * 0.36;
    ctx.beginPath();
    ctx.moveTo(back + cs * 0.14, mid - half);
    ctx.lineTo(nose - cs * 0.34, mid - half);
    ctx.quadraticCurveTo(nose, mid - half, nose, mid);
    ctx.quadraticCurveTo(nose, mid + half, nose - cs * 0.34, mid + half);
    ctx.lineTo(back + cs * 0.14, mid + half);
    ctx.quadraticCurveTo(back, mid + half, back, mid + half - cs * 0.14);
    ctx.lineTo(back, mid - half + cs * 0.14);
    ctx.quadraticCurveTo(back, mid - half, back + cs * 0.14, mid - half);
    ctx.closePath();
    ctx.fillStyle = dark ? c.stone : c.amber;
    ctx.fill();
    ctx.strokeStyle = dark ? c.near : c.amberInk;
    ctx.lineWidth = edge * 1.3;
    ctx.stroke();
    // Windscreen, then the two headlamps at the nose.
    ctx.fillStyle = dark ? c.near : c.amberInk;
    box(ctx, mid + cs * 0.08, mid - cs * 0.23, cs * 0.17, cs * 0.46, cs * 0.06);
    ctx.fill();
    ctx.fillStyle = dark ? c.near : strip;
    for (const s of [-1, 1]) disc(ctx, mid + cs * 0.36, mid + s * cs * 0.14, cs * 0.07);
    box(ctx, back + cs * 0.14, mid - cs * 0.07, cs * 0.26, cs * 0.14, cs * 0.07);
    ctx.fill();
  });

  const beam = layer(cs * 4, cs * 3, dpr, ctx => {
    const fade = ctx.createLinearGradient(0, 0, cs * 4, 0);
    fade.addColorStop(0, `${c.amber}${c.dark ? '6b' : '80'}`);
    fade.addColorStop(1, `${c.amber}00`);
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(0, cs * 1.25);
    ctx.lineTo(cs * 4, 0);
    ctx.lineTo(cs * 4, cs * 3);
    ctx.lineTo(0, cs * 1.75);
    ctx.closePath();
    ctx.fill();
  });

  return { car: car(false), engine: engine(false), darkCar: car(true), darkEngine: engine(true), beam, side };
}

/** `dark` is how many cars, from the front, have lost their light. */
export function drawTrain(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  L: Layout,
  sprites: Sprites,
  poses: Pose[],
  dark = 0,
) {
  const { cs, ox, oy, size } = L;
  const head = poses[0];

  if (dark === 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, size, size);
    ctx.clip();
    ctx.translate(px(L, head.x), py(L, head.y));
    ctx.rotate(head.angle);
    ctx.drawImage(sprites.beam, cs * 0.4, -cs * 1.5, cs * 4, cs * 3);
    ctx.restore();
  }

  // Couplings, under the cars.
  if (poses.length > 1) {
    ctx.strokeStyle = c.stoneHi;
    ctx.lineWidth = Math.max(2, cs * 0.18);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    poses.forEach((p, i) => (i === 0 ? ctx.moveTo(px(L, p.x), py(L, p.y)) : ctx.lineTo(px(L, p.x), py(L, p.y))));
    ctx.stroke();
  }

  const half = sprites.side / 2;
  for (let i = poses.length - 1; i >= 0; i--) {
    const p = poses[i];
    const out = i < dark;
    const image = i === 0 ? (out ? sprites.darkEngine : sprites.engine) : out ? sprites.darkCar : sprites.car;
    ctx.save();
    ctx.translate(px(L, p.x), py(L, p.y));
    ctx.rotate(p.angle);
    ctx.drawImage(image, -half, -half, sprites.side, sprites.side);
    ctx.restore();
  }
}

/** Faint marks where the line has just been. */
export function drawTrail(ctx: CanvasRenderingContext2D, c: SceneColors, L: Layout, trail: Cell[]) {
  ctx.fillStyle = c.amberLine;
  trail.forEach((cell, i) => {
    ctx.globalAlpha = 0.4 * (1 - i / trail.length);
    ctx.fillRect(px(L, cell.x + 0.5) - 2, py(L, cell.y + 0.5) - 2, 4, 4);
  });
  ctx.globalAlpha = 1;
}

// ── The rider ────────────────────────────────────────────────────────────────

/**
 * A rider on a platform under a lamp. `ring` is the share of time left to
 * keep the streak, 0 to 1; leave it out for a rider already stepping aboard.
 */
export function drawRider(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  L: Layout,
  cell: Cell,
  { ring, alpha = 1 }: { ring?: number; alpha?: number } = {},
) {
  const { cs } = L;
  const x = px(L, cell.x + 0.5);
  const y = py(L, cell.y + 0.5);
  ctx.globalAlpha = alpha;
  if (ring !== undefined) glow(ctx, c, x, y, cs * 2.4, 0.55);

  ctx.fillStyle = c.stoneHi;
  box(ctx, x - cs * 0.46, y + cs * 0.3, cs * 0.92, cs * 0.17, 2);
  ctx.fill();
  ctx.fillStyle = c.ink;
  disc(ctx, x, y - cs * 0.27, cs * 0.17);
  ctx.beginPath();
  ctx.moveTo(x - cs * 0.24, y + cs * 0.3);
  ctx.lineTo(x - cs * 0.2, y);
  ctx.quadraticCurveTo(x, y - cs * 0.18, x + cs * 0.2, y);
  ctx.lineTo(x + cs * 0.24, y + cs * 0.3);
  ctx.closePath();
  ctx.fill();

  if (ring !== undefined) {
    const r = cs * 0.86;
    ctx.lineWidth = Math.max(2, cs * 0.13);
    ctx.lineCap = 'round';
    ctx.strokeStyle = c.cable;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    if (ring > 0) {
      ctx.strokeStyle = c.amberLine;
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ring));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
  ctx.globalAlpha = 1;
}

/** "4 in a row", rising from the train. */
export function drawCallout(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  L: Layout,
  o: { text: string; x: number; y: number; alpha: number; font: string },
) {
  const size = Math.max(13, Math.round(L.cs * 0.75));
  ctx.font = `600 ${size}px ${o.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const x = Math.min(L.ox + L.size - size * 2.6, Math.max(L.ox + size * 2.6, o.x));
  const y = Math.max(L.oy + size + 2, o.y);
  ctx.globalAlpha = o.alpha;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = c.ground;
  ctx.strokeText(o.text, x, y);
  ctx.fillStyle = c.ink;
  ctx.fillText(o.text, x, y);
  ctx.globalAlpha = 1;
}
