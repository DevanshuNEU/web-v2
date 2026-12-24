/**
 * Paint the Zakim from its geometry (bridge.ts): cables, lit as far as
 * `progress`, then the towers, then the deck.
 */

import { pylonShapes, type Bridge } from './bridge';
import { glow } from './draw';
import type { SceneColors } from './palette';

export interface BridgeLights {
  /** 0 to 1: how many cables are lit, left to right. 1 lights them all. */
  progress: number;
  /** Mark the next cable as a mistake. */
  miss?: boolean;
  /** Turn the tower-top beacons amber. */
  done?: boolean;
}

export function polygon(ctx: CanvasRenderingContext2D, points: [number, number][]) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

export function drawBridge(
  ctx: CanvasRenderingContext2D,
  c: SceneColors,
  bridge: Bridge,
  width: number,
  { progress, miss = false, done = false }: BridgeLights,
) {
  const { deck } = bridge;
  const lit = progress * bridge.cables.length;
  const full = Math.floor(lit + 1e-6);
  const part = Math.max(0, lit - full);

  const line = (x1: number, y1: number, x2: number, y2: number, color: string, thickness: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  // By day a thin amber line washes out, so it gets a dark core over a warm halo.
  const lamp = (x1: number, y1: number, x2: number, y2: number) => {
    if (c.dark) return line(x1, y1, x2, y2, c.amberLine, 1.6);
    ctx.globalAlpha = 0.6;
    line(x1, y1, x2, y2, c.amber, 4);
    ctx.globalAlpha = 1;
    line(x1, y1, x2, y2, c.amberLine, 1.2);
  };

  bridge.cables.forEach((cable, i) => {
    const missed = miss && i === full;
    if (i < full) {
      lamp(cable.towerX, cable.towerY, cable.x, deck);
      return;
    }
    line(cable.towerX, cable.towerY, cable.x, deck, missed ? c.miss : c.cable, missed ? 2 : 1);
    // The next cable fills from the deck up, so every step shows.
    if (i === full && part > 0 && !missed) {
      lamp(cable.x, deck, cable.x + (cable.towerX - cable.x) * part, deck + (cable.towerY - deck) * part);
    }
  });
  for (let i = 0; i < full; i++) glow(ctx, c, bridge.cables[i].x, deck, 9, 0.85);

  for (const p of bridge.pylons) {
    const shape = pylonShapes(p);
    ctx.fillStyle = c.stone;
    shape.legs.forEach(leg => polygon(ctx, leg));
    polygon(ctx, shape.mast);
    ctx.fillStyle = c.stoneHi;
    polygon(ctx, shape.face);
    glow(ctx, c, p.x, p.top, done ? 22 : 10, done ? 1 : 0.7, done ? c.amber : c.beacon);
  }

  ctx.fillStyle = c.near;
  ctx.fillRect(0, deck, width, 8);
  ctx.fillStyle = c.stoneHi;
  ctx.fillRect(0, deck, width, 2);
}
