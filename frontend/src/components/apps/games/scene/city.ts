/**
 * Boston at night from across the river: sky, stars, moon, two rows of
 * buildings and the water. Paint it once into an offscreen layer.
 */

import type { Bridge } from './bridge';
import { moon, rng, sky, skyline, stars, water } from './draw';
import type { SceneColors } from './palette';

export interface Backdrop {
  w: number;
  h: number;
  /** Where the buildings stand and the river starts. */
  shore: number;
  moon?: { x: number; y: number; r: number };
  /** Height of the tallest ordinary building. */
  tall?: number;
}

export function paintBackdrop(ctx: CanvasRenderingContext2D, c: SceneColors, o: Backdrop) {
  const { w, h, shore } = o;
  const tall = o.tall ?? Math.min(92, shore * 0.34);
  sky(ctx, c, w, h, shore);
  stars(ctx, c, w, shore * 0.78, 21);
  if (o.moon) moon(ctx, c, o.moon.x, o.moon.y, o.moon.r);

  skyline(ctx, c, { width: w, base: shore, maxHeight: tall, seed: 4, color: c.far, lit: 0.05 });
  // Two towers that stand above the rest of the city.
  ctx.fillStyle = c.far;
  ctx.fillRect(w * 0.115, shore - tall * 1.35, 16, tall * 1.35);
  ctx.fillRect(w * 0.115 + 7, shore - tall * 1.35 - 12, 2, 12);
  ctx.fillRect(w * 0.88, shore - tall * 1.12, 22, tall * 1.12);
  skyline(ctx, c, { width: w, base: shore, maxHeight: tall * 0.42, seed: 11, color: c.near, lit: 0.09 });

  water(ctx, c, shore, w, Math.max(0, h - shore), 6);
}

/** The bridge's towers in the river, broken up by the current. */
export function paintReflections(ctx: CanvasRenderingContext2D, c: SceneColors, bridge: Bridge, h: number) {
  const r = rng(31);
  ctx.fillStyle = c.stone;
  for (const p of bridge.pylons) {
    for (let y = p.water + 3, i = 0; y < Math.min(h, p.water + 80); y += 4 + r() * 5, i++) {
      ctx.globalAlpha = Math.max(0, 0.24 - i * 0.02);
      for (const side of [-1, 1]) {
        const width = p.width * (0.8 + r() * 2.2);
        ctx.fillRect(p.x + side * p.leg - width / 2 + (r() - 0.5) * 9, y, width, 1.5);
      }
    }
  }
  ctx.globalAlpha = 1;
}
