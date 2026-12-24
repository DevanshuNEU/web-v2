/**
 * A small still of the bridge scene, for the launcher. SVG rather than canvas:
 * it is a few dozen shapes, sharp at any density, and follows the theme.
 */

import { bridgeGeometry, deckPosition, pylonShapes } from './bridge';
import { rng } from './draw';
import type { SceneColors } from './palette';

const W = 200;
const H = 96;
const DECK = 66;
const BRIDGE = bridgeGeometry({ width: W, top: 10, deck: DECK, water: 80, fan: 10 });
/** The picture shows a run part way across. */
const PROGRESS = 0.62;

const points = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function cityBlocks() {
  const r = rng(4);
  const blocks: { x: number; w: number; h: number }[] = [];
  for (let x = 0; x < W;) {
    const w = 8 + r() * 14;
    blocks.push({ x, w: w + 0.5, h: 6 + r() * r() * 24 });
    x += w;
  }
  return blocks;
}
const CITY = cityBlocks();

export default function BridgeThumb({ colors: c, className }: { colors: SceneColors; className?: string }) {
  const lit = Math.round(BRIDGE.cables.length * PROGRESS);
  const car = deckPosition(BRIDGE, PROGRESS);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden data-testid="bridge-thumb">
      <defs>
        <linearGradient id={c.dark ? 'thumb-sky-dark' : 'thumb-sky-light'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.skyTop} />
          <stop offset="0.58" stopColor={c.skyMid} />
          <stop offset="1" stopColor={c.skyLow} />
        </linearGradient>
      </defs>
      <rect width={W} height={DECK + 4} fill={`url(#${c.dark ? 'thumb-sky-dark' : 'thumb-sky-light'})`} />
      <circle cx={W / 2} cy={16} r={4.5} fill={c.moon} />
      {CITY.map(b => <rect key={b.x} x={b.x} y={DECK + 4 - b.h} width={b.w} height={b.h} fill={c.far} />)}
      <rect y={DECK + 4} width={W} height={H - DECK - 4} fill={c.water} />
      {BRIDGE.cables.map((cable, i) => (
        <line
          key={i}
          x1={cable.towerX} y1={cable.towerY} x2={cable.x} y2={DECK}
          stroke={i < lit ? c.amberLine : c.cable}
          strokeWidth={i < lit ? 1 : 0.6}
        />
      ))}
      {BRIDGE.pylons.map(p => {
        const shape = pylonShapes(p);
        return (
          <g key={p.x}>
            {shape.legs.map((leg, i) => <polygon key={i} points={points(leg)} fill={c.stone} />)}
            <polygon points={points(shape.mast)} fill={c.stone} />
            <polygon points={points(shape.face)} fill={c.stoneHi} />
          </g>
        );
      })}
      <rect y={DECK} width={W} height={3} fill={c.near} />
      <rect y={DECK} width={W} height={1} fill={c.stoneHi} />
      {Array.from({ length: Math.floor((car - BRIDGE.start) / 9) }, (_, i) => (
        <rect key={i} x={BRIDGE.start + i * 9} y={DECK + 9 + ((i * 7) % 9)} width={5} height={1} fill={c.amber} opacity={0.6} />
      ))}
      <polygon points={`${car + 9},${DECK - 4} ${car + 27},${DECK - 7} ${car + 27},${DECK} ${car + 9},${DECK - 2}`} fill={c.amber} opacity={0.22} />
      <rect x={car - 10} y={DECK - 7} width={20} height={6} rx={2.5} fill={c.amber} stroke={c.dark ? 'none' : c.amberLine} />
      <path d={`M ${car - 6} ${DECK - 6} v -3 a 3 3 0 0 1 3 -3 h 6 a 3 3 0 0 1 3 3 v 3 z`} fill={c.amber} stroke={c.dark ? 'none' : c.amberLine} />
      <circle cx={car - 5} cy={DECK - 1} r={2} fill={c.amberInk} />
      <circle cx={car + 5} cy={DECK - 1} r={2} fill={c.amberInk} />
    </svg>
  );
}
