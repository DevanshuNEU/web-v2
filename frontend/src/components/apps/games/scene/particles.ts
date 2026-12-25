/**
 * Short bursts: sparks on a pickup, dust off a broken floor. Call step and
 * draw from the scene's draw function; skip burst under reduced motion.
 */

import { glow } from './draw';
import type { SceneColors } from './palette';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color?: string;
}

export function createParticles() {
  let list: Particle[] = [];
  return {
    burst(x: number, y: number, o: { count?: number; speed?: number; life?: number; size?: number; color?: string } = {}) {
      const { count = 12, speed = 80, life = 0.6, size = 6, color } = o;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random();
        const v = speed * (0.4 + Math.random() * 0.6);
        list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life, size, color });
      }
    },
    step(dt: number, gravity = 90) {
      for (const p of list) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += gravity * dt;
      }
      list = list.filter(p => p.age < p.life);
    },
    draw(ctx: CanvasRenderingContext2D, c: SceneColors) {
      for (const p of list) glow(ctx, c, p.x, p.y, p.size, 1 - p.age / p.life, p.color ?? c.amber);
    },
    clear() {
      list = [];
    },
    get size() {
      return list.length;
    },
  };
}
