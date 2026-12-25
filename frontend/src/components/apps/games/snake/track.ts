/**
 * Where each car sits between two moves. The train runs along a track from
 * the engine to the tail, one car a cell apart, and takes corners as a curve
 * instead of jumping. Everything is in cell units, with whole numbers at cell
 * corners.
 */

import type { Cell, Dir, SnakeState } from './logic';

export interface Pose {
  x: number;
  y: number;
  /** Which way the car faces, in radians. */
  angle: number;
}

export const HEADING: Record<Dir, number> = { RIGHT: 0, DOWN: Math.PI / 2, LEFT: Math.PI, UP: -Math.PI / 2 };

interface Point {
  x: number;
  y: number;
}

const centre = (c: Cell): Point => ({ x: c.x + 0.5, y: c.y + 0.5 });
const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** The line the train is on, engine first, `alpha` of the way through a move. */
export function trackPoints(s: SnakeState, alpha: number): Point[] {
  const at = (i: number) => between(centre(s.prev[i] ?? s.body[i]), centre(s.body[i]), alpha);
  const n = s.body.length;
  const raw = n === 1 ? [at(0)] : [at(0), ...s.body.slice(1).map(centre), at(n - 1)];
  return raw.filter((p, i) => i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 1e-6);
}

/** Every car's place and heading, engine first. */
export function carPoses(s: SnakeState, alpha: number): Pose[] {
  const points = trackPoints(s, alpha);
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  const starts = [0];
  lengths.forEach(l => starts.push(starts[starts.length - 1] + l));
  const total = starts[starts.length - 1];
  // Unit direction of segment i, walking from the engine to the tail.
  const dir = (i: number) => ({
    x: (points[i + 1].x - points[i].x) / lengths[i],
    y: (points[i + 1].y - points[i].y) / lengths[i],
  });

  const poses: Pose[] = [];
  let seg = 0;
  for (let car = 0; car < s.body.length; car++) {
    if (points.length < 2) {
      poses.push({ ...points[0], angle: HEADING[s.dir] });
      continue;
    }
    const d = Math.min(car, total);
    while (seg < lengths.length - 1 && d > starts[seg + 1]) seg++;
    const along = dir(seg);
    let p: Point = { x: points[seg].x + along.x * (d - starts[seg]), y: points[seg].y + along.y * (d - starts[seg]) };
    let face = along;

    // A car within half a cell of a corner rides the curve through it.
    for (const v of [seg, seg + 1]) {
      if (v <= 0 || v >= points.length - 1) continue;
      const r = Math.min(0.5, lengths[v - 1], lengths[v]);
      const t = (d - (starts[v] - r)) / (2 * r);
      if (t <= 0 || t >= 1) continue;
      const into = dir(v - 1);
      const out = dir(v);
      const a = { x: points[v].x - into.x * r, y: points[v].y - into.y * r };
      const b = { x: points[v].x + out.x * r, y: points[v].y + out.y * r };
      p = between(between(a, points[v], t), between(points[v], b, t), t);
      face = { x: into.x * (1 - t) + out.x * t, y: into.y * (1 - t) + out.y * t };
    }
    // The car faces the engine, which is back along the walk.
    poses.push({ x: p.x, y: p.y, angle: Math.atan2(-face.y, -face.x) });
  }

  // The engine swings into a turn over the first half of the move.
  poses[0] = { ...poses[0], angle: engineAngle(s, alpha) };
  return poses;
}

function engineAngle(s: SnakeState, alpha: number): number {
  const to = HEADING[s.dir];
  const [head, neck] = [s.prev[0], s.prev[1]];
  if (!head || !neck) return to;
  const from = Math.atan2(head.y - neck.y, head.x - neck.x);
  const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + turn * Math.min(1, alpha * 2);
}
