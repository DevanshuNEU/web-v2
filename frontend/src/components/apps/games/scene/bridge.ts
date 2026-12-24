/**
 * The Zakim: two inverted-Y towers, each with a fan of cables to the deck.
 * The geometry is pure, so the canvas scene and the launcher's small picture
 * are the same bridge.
 */

export interface Cable {
  /** Where the cable meets the pylon. */
  towerX: number;
  towerY: number;
  /** Where it meets the deck. */
  x: number;
}

export interface Pylon {
  x: number;
  top: number;
  deck: number;
  water: number;
  /** Half width of the mast. */
  width: number;
  /** Half spread of the legs at the deck. */
  leg: number;
  /** Where the legs meet. */
  join: number;
}

export interface Bridge {
  pylons: Pylon[];
  /** Left to right along the deck, so progress runs the way the car drives. */
  cables: Cable[];
  deck: number;
  /** Where the car starts and where it ends up. */
  start: number;
  end: number;
}

/** Wide windows keep the towers together, so the cables never go flat. */
export const MAX_BRIDGE_WIDTH = 900;

export function bridgeGeometry(o: {
  width: number;
  top: number;
  deck: number;
  water: number;
  /** Cables per tower before the ones behind the legs are dropped. */
  fan: number;
}): Bridge {
  const span = Math.min(o.width, MAX_BRIDGE_WIDTH);
  const left = (o.width - span) / 2;
  const height = Math.max(1, o.deck - o.top);
  const reach = span * 0.225;
  const pylons: Pylon[] = [0.27, 0.73].map(at => ({
    x: left + span * at,
    top: o.top,
    deck: o.deck,
    water: o.water,
    width: Math.max(3, height * 0.045),
    leg: Math.min(height * 0.17, reach * 0.35),
    join: o.deck - height * 0.34,
  }));

  const cables: Cable[] = [];
  for (const p of pylons) {
    for (let i = 0; i < o.fan; i++) {
      const dx = -reach + (i / (o.fan - 1)) * reach * 2;
      if (Math.abs(dx) < p.leg * 1.1) continue;
      // Outer cables hang from higher up the mast, as on the real bridge.
      const out = Math.abs(dx) / reach;
      cables.push({ towerX: p.x, towerY: o.top + height * 0.08 + (1 - out) * height * 0.42, x: p.x + dx });
    }
  }
  return {
    pylons,
    cables,
    deck: o.deck,
    start: left + span * 0.035,
    end: left + span * 0.965,
  };
}

/** The car's x at progress 0 to 1: it keeps pace with the cable being lit. */
export function deckPosition(bridge: Bridge, progress: number): number {
  const n = bridge.cables.length;
  const p = Math.min(1, Math.max(0, progress));
  if (n === 0) return bridge.start + (bridge.end - bridge.start) * p;
  const at = p * n;
  const i = Math.min(n - 1, Math.floor(at));
  const from = i === 0 ? bridge.start : bridge.cables[i - 1].x;
  const to = i === n - 1 ? bridge.end : bridge.cables[i].x;
  return from + (to - from) * (at - i);
}

/** The pylon's outline: two legs and the mast, as point lists. */
export function pylonShapes(p: Pylon): { legs: [number, number][][]; mast: [number, number][]; face: [number, number][] } {
  const { x, top, deck, water, width: w, leg, join } = p;
  return {
    legs: [-1, 1].map(s => [
      [x + s * leg, water],
      [x + s * (leg + w * 1.3), water],
      [x + s * (leg + w * 0.9), deck],
      [x + s * w, join],
      [x, join + w],
      [x + s * (leg - w * 0.3), deck],
    ]),
    mast: [
      [x - w, join + 2],
      [x - w * 0.55, top + w * 2],
      [x, top],
      [x + w * 0.55, top + w * 2],
      [x + w, join + 2],
    ],
    face: [
      [x, top],
      [x + w * 0.55, top + w * 2],
      [x + w, join],
      [x, join + w],
    ],
  };
}
