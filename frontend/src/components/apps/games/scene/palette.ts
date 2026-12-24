/**
 * Colors for the night-in-Boston scenes. Dark is the bridge after sunset,
 * light is the same view in early morning. Lamp amber is the only warm light
 * and it always means the player. Under the Mono palette amber turns
 * near-white (near-black in the morning) and the warm horizon goes grey.
 */

export interface SceneColors {
  dark: boolean;
  skyTop: string;
  skyMid: string;
  skyLow: string;
  far: string;
  near: string;
  water: string;
  stone: string;
  stoneHi: string;
  /** Cables that are not lit yet. */
  cable: string;
  ink: string;
  /** The player's light: glows and fills. */
  amber: string;
  /** The player's light on thin lines, which need more contrast by day. */
  amberLine: string;
  amberInk: string;
  window: string;
  moon: string;
  beacon: string;
  miss: string;
  /** A window that is not lit. */
  windowOff: string;
  /** The city seen from above: streets, rooftops, their edges and a park. */
  ground: string;
  block: string;
  blockEdge: string;
  park: string;
}

const DARK: SceneColors = {
  dark: true,
  skyTop: '#0d1418', skyMid: '#1b282f', skyLow: '#55483d',
  far: '#26343b', near: '#12191d', water: '#111a1e',
  stone: '#3b4b53', stoneHi: '#566871', cable: 'rgba(243,238,228,0.2)',
  ink: '#f3eee4', amber: '#ffb964', amberLine: '#ffb964', amberInk: '#2a1a06',
  window: '#e9c9a0', moon: '#f3eee4', beacon: '#cfe0ff', miss: '#ff8f75',
  windowOff: 'rgba(243,238,228,0.07)', ground: '#141c20', block: '#1b262b', blockEdge: '#243137', park: '#16251f',
};

const LIGHT: SceneColors = {
  dark: false,
  skyTop: '#aabdc5', skyMid: '#c9d3d2', skyLow: '#e6c9a6',
  far: '#9cafb6', near: '#647880', water: '#aec0c5',
  stone: '#55676f', stoneHi: '#7d8e95', cable: 'rgba(23,34,42,0.24)',
  ink: '#17222a', amber: '#ffa836', amberLine: '#a85d0a', amberInk: '#2a1a06',
  window: '#fdf0d8', moon: '#fdf6e8', beacon: '#fdf6e8', miss: '#b13a22',
  windowOff: 'rgba(255,255,255,0.16)', ground: '#dde4e3', block: '#ced8d8', blockEdge: '#bcc9ca', park: '#bfd0c0',
};

export function sceneColors(mode: 'light' | 'dark', mono: boolean): SceneColors {
  const base = mode === 'light' ? LIGHT : DARK;
  if (!mono) return base;
  return base.dark
    ? { ...base, park: '#1c2326', skyLow: '#3a4246', amber: '#f4f4f5', amberLine: '#f4f4f5', amberInk: '#111214', window: '#d4d4d8' }
    : { ...base, park: '#c8cfcf', skyLow: '#dadfe0', amber: '#17222a', amberLine: '#17222a', amberInk: '#f8fafa' };
}
