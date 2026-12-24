/**
 * Canvas pieces every night scene shares: offscreen layers, one cached glow
 * sprite, sky, stars, moon, skyline and water. Everything is drawn in code.
 */

import type { SceneColors } from './palette';

/** A seeded generator, so a repaint puts every star and window back. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

/** An offscreen layer drawn in CSS pixels. Static scenery is painted once. */
export function layer(
  w: number,
  h: number,
  dpr: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
  into?: HTMLCanvasElement,
): HTMLCanvasElement {
  const canvas = into ?? document.createElement('canvas');
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(ctx);
  }
  return canvas;
}

const sprites = new Map<string, HTMLCanvasElement>();

function sprite(color: string): HTMLCanvasElement {
  let s = sprites.get(color);
  if (!s) {
    s = layer(64, 64, 1, ctx => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, color);
      g.addColorStop(0.25, `${color}88`);
      g.addColorStop(1, `${color}00`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    sprites.set(color, s);
  }
  return s;
}

/** A lamp glow. One cached sprite per color: shadowBlur is too slow on phones. */
export function glow(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  color: string = c.amber,
) {
  // A lamp can't give off darkness: by day, the mono palette's dark lamps have no glow.
  if (!c.dark && parseInt(color.slice(1, 3), 16) < 0x60) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha * (c.dark ? 1 : 0.6);
  ctx.drawImage(sprite(color), x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = before;
}

/** Blend two #rrggbb colors, for skies that change as a game goes on. */
export function mix(from: string, to: string, t: number): string {
  const k = Math.min(1, Math.max(0, t));
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map(i => Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * k).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** The sky from the top down to `horizon`. Pass blended colors to move from dusk to dawn. */
export function sky(
  ctx: CanvasRenderingContext2D,
  c: Pick<SceneColors, 'skyTop' | 'skyMid' | 'skyLow'>,
  w: number,
  h: number,
  horizon: number,
) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, c.skyTop);
  g.addColorStop(0.58, c.skyMid);
  g.addColorStop(1, c.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function stars(ctx: CanvasRenderingContext2D, c: SceneColors, w: number, h: number, seed: number) {
  if (!c.dark) return;
  const r = rng(seed);
  const count = Math.round((w * h) / 2600);
  ctx.fillStyle = c.ink;
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.12 + r() * 0.5;
    const s = r() < 0.1 ? 1.8 : 1;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

export function moon(ctx: CanvasRenderingContext2D, c: SceneColors, x: number, y: number, radius: number) {
  glow(ctx, c, x, y, radius * 5, 0.2, c.moon);
  ctx.fillStyle = c.moon;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** A row of flat towers along `base`. `lit` is the share of windows that are on. */
export function skyline(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  o: { width: number; base: number; maxHeight: number; seed: number; color: string; lit?: number },
) {
  const r = rng(o.seed);
  let x = 0;
  while (x < o.width) {
    const bw = 14 + r() * 30;
    const bh = o.maxHeight * (0.25 + r() * r() * 0.75);
    ctx.fillStyle = o.color;
    ctx.fillRect(x, o.base - bh, bw + 1, bh);
    if (r() < 0.18) ctx.fillRect(x + bw / 2 - 1, o.base - bh - 10, 2, 10);
    if (o.lit) {
      for (let y = o.base - bh + 6; y < o.base - 5; y += 8) {
        for (let wx = x + 4; wx < x + bw - 4; wx += 7) {
          if (r() >= o.lit) continue;
          ctx.fillStyle = c.window;
          ctx.globalAlpha = 0.25 + r() * 0.35;
          ctx.fillRect(wx, y, 2.5, 3);
          ctx.globalAlpha = 1;
        }
      }
    }
    x += bw;
  }
}

/** The river, with faint ripples. */
export function water(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  y: number,
  w: number,
  h: number,
  seed: number,
) {
  ctx.fillStyle = c.water;
  ctx.fillRect(0, y, w, h);
  const r = rng(seed);
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1;
  const count = Math.round((w * h) / 1400);
  for (let i = 0; i < count; i++) {
    const yy = y + 4 + r() * Math.max(0, h - 8);
    const xx = r() * w;
    ctx.globalAlpha = 0.03 + r() * 0.06;
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.lineTo(xx + 6 + r() * 22, yy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
