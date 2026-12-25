/**
 * The arcade's game list. The launcher renders it in this order and the root
 * routes by `id`. `board` names the global leaderboard a game posts to.
 */

import type { ArcadeGame } from './leaderboard/api';

export type GameId = 'launcher' | 'boards' | 'platformer' | 'snake' | 'stacker' | 'bridge';
export type PlayableId = Exclude<GameId, 'launcher' | 'boards'>;

export interface GameCard {
  id: PlayableId;
  /** The name in a deep link: /?app=arcade&game=<slug>. */
  slug: string;
  title: string;
  /** One plain line in the launcher. Each game shows its own controls once it's open. */
  subtitle: string;
  /** localStorage key for the best score on this device. */
  hsKey: string;
  hsLabel: string;
  board?: ArcadeGame;
}

export const GAMES: readonly GameCard[] = [
  {
    id: 'platformer',
    slug: 'main-character',
    title: 'Main Character',
    subtitle: 'Four chapters, from a night run across Austin to Boston.',
    hsKey: 'devos-platformer-hs',
    hsLabel: 'points',
    board: 'platformer',
  },
  {
    id: 'snake',
    slug: 'amber-line',
    title: 'Amber Line',
    subtitle: "Drive the night train and pick up riders. Don't hit your own cars.",
    hsKey: 'devos-snake-hs',
    hsLabel: 'riders',
    board: 'snake',
  },
  {
    id: 'stacker',
    slug: 'topping-out',
    title: 'Topping Out',
    subtitle: 'Drop each floor on the last. Whatever hangs over falls off.',
    hsKey: 'devos-stacker-hs',
    hsLabel: 'floors',
    board: 'stacker',
  },
  {
    id: 'bridge',
    slug: 'light-the-bridge',
    title: 'Light the Bridge',
    subtitle: 'Type a line and light up the Zakim, one cable at a time.',
    // Type Racer's key, so a best saved there still stands.
    hsKey: 'devos-typeracer-hs',
    hsLabel: 'WPM',
  },
];

export const BOARD_GAMES = GAMES.filter((g): g is GameCard & { board: ArcadeGame } => !!g.board);

export function gameBySlug(slug: string): GameCard | undefined {
  return GAMES.find(g => g.slug === slug);
}
