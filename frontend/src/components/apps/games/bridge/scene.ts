/**
 * Light the Bridge's picture, in three parts so little is redrawn per frame:
 * the backdrop (once per size and theme), the bridge (when a key lands) and
 * what moves: reflections, the two cars and the sparks at the finish.
 */

import { bridgeGeometry, deckPosition, type Bridge } from '../scene/bridge';
import { paintBackdrop, paintReflections } from '../scene/city';
import { glow, rng } from '../scene/draw';
import { drawBridge, polygon, type BridgeLights } from '../scene/drawBridge';
import type { SceneColors } from '../scene/palette';

export interface SceneLayout {
  bridge: Bridge;
  w: number;
  h: number;
  deck: number;
}

export function sceneLayout(w: number, h: number, deck: number): SceneLayout {
  const low = deck < 140;
  return {
    w,
    h,
    deck,
    bridge: bridgeGeometry({
      width: w,
      deck,
      top: low ? 6 : 22,
      water: deck + (low ? 16 : 36),
      fan: w < 520 ? 14 : 22,
    }),
  };
}

export function paintStill(ctx: CanvasRenderingContext2D, c: SceneColors, { w, h, deck, bridge }: SceneLayout) {
  const low = deck < 140;
  paintBackdrop(ctx, c, {
    w,
    h,
    shore: deck + 12,
    tall: Math.min(92, deck * 0.34),
    moon: { x: w / 2, y: low ? 20 : Math.min(58, deck * 0.24), r: low ? 6 : w < 520 ? 10 : 13 },
  });
  paintReflections(ctx, c, bridge, h);
}

export function paintBridge(ctx: CanvasRenderingContext2D, c: SceneColors, { bridge, w }: SceneLayout, lights: BridgeLights) {
  drawBridge(ctx, c, bridge, w, lights);
}

function car(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 10, 28, 8.5, 3.5);
  ctx.roundRect(x - 8, y - 16, 16, 8, [6, 6, 0, 0]);
}

export interface LiveState {
  /** The player's car, 0 to 1. */
  progress: number;
  /** The best run's car, or null with nothing to race. */
  ghost: number | null;
  done: boolean;
  /** Seconds since the finish, for the sparks. */
  sinceDone: number;
  /** Seconds, or 0 to hold the water still. */
  time: number;
  label: string;
  font: string;
}

const SPARK_SECONDS = 2.6;

export function paintLive(ctx: CanvasRenderingContext2D, c: SceneColors, layout: SceneLayout, s: LiveState) {
  const { bridge, w, deck } = layout;
  const x = deckPosition(bridge, s.progress);

  // Reflections follow the lit part of the deck.
  ctx.fillStyle = c.amber;
  for (let rx = bridge.start; rx < x; rx += 13) {
    const sway = s.time ? Math.sin(s.time * 2 + rx * 0.7) * 3 : 0;
    ctx.globalAlpha = c.dark ? 0.55 : 0.75;
    ctx.fillRect(rx + sway, deck + 16 + ((rx * 7) % 19), 7, 1.5);
    ctx.globalAlpha = 0.25;
    ctx.fillRect(rx - sway, deck + 28 + ((rx * 3) % 11), 5, 1.5);
  }
  ctx.globalAlpha = 1;

  if (s.ghost !== null && !s.done) {
    const gx = deckPosition(bridge, s.ghost);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 1.25;
    car(ctx, gx, deck);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (Math.abs(gx - x) > 44) {
      ctx.fillStyle = c.ink;
      ctx.font = `600 11px ${s.font}`;
      ctx.textAlign = 'center';
      ctx.fillText(s.label, Math.min(w - 30, Math.max(30, gx)), deck - 22);
    }
  }

  // Headlight, then the car.
  const beam = ctx.createLinearGradient(x + 13, 0, x + 58, 0);
  beam.addColorStop(0, c.dark ? 'rgba(255,236,200,0.45)' : 'rgba(255,255,255,0.6)');
  beam.addColorStop(1, 'rgba(255,236,200,0)');
  ctx.fillStyle = beam;
  polygon(ctx, [[x + 13, deck - 7], [x + 58, deck - 14], [x + 58, deck], [x + 13, deck - 4]]);
  glow(ctx, c, x, deck - 6, 26, 0.7);
  ctx.fillStyle = c.amber;
  car(ctx, x, deck);
  ctx.fill();
  if (!c.dark) {
    ctx.strokeStyle = c.amberLine;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = c.amberInk;
  ctx.fillRect(x - 4.5, deck - 13.5, 4, 3.5);
  ctx.fillRect(x + 1, deck - 13.5, 4, 3.5);
  ctx.beginPath();
  ctx.arc(x - 7.5, deck - 1.5, 2.6, 0, Math.PI * 2);
  ctx.arc(x + 7.5, deck - 1.5, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // A short drift of sparks over the cables.
  if (s.done && s.time && s.sinceDone < SPARK_SECONDS) {
    const r = rng(77);
    const span = bridge.end - bridge.start;
    for (let i = 0; i < 70; i++) {
      const sx = bridge.start + r() * span;
      const sy = 14 + r() * Math.max(0, deck - 30);
      const born = r() * (SPARK_SECONDS - 1.1);
      const age = (s.sinceDone - born) / 1.1;
      if (age <= 0 || age >= 1) continue;
      glow(ctx, c, sx, sy - age * 22, 7, Math.sin(age * Math.PI));
    }
  }
}
