/**
 * The arcade's game list. The launcher renders it in this order and the root
 * routes by `id`. `board` names the global leaderboard a game posts to.
 */

import type { ArcadeGame } from './leaderboard/api';

export type GameId = 'launcher' | 'boards' | 'platformer' | 'snake' | 'stacker' | 'tetris' | 'typeracer';
export type PlayableId = Exclude<GameId, 'launcher' | 'boards'>;

export interface GameCard {
  id: PlayableId;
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
    title: 'Main Character',
    subtitle: 'Four chapters, from a night run across Austin to Boston.',
    hsKey: 'devos-platformer-hs',
    hsLabel: 'points',
    board: 'platformer',
  },
  {
    id: 'snake',
    title: 'Sigma Snake',
    subtitle: "Eat to grow. Don't run into yourself.",
    hsKey: 'devos-snake-hs',
    hsLabel: 'points',
    board: 'snake',
  },
  {
    id: 'stacker',
    title: 'Aura Tower',
    subtitle: 'Drop each slab on the last. Whatever hangs over falls off.',
    hsKey: 'devos-stacker-hs',
    hsLabel: 'floors',
    board: 'stacker',
  },
  {
    id: 'tetris',
    title: 'Tetris',
    subtitle: 'Clear lines before the stack reaches the top.',
    hsKey: 'devos-tetris-hs',
    hsLabel: 'points',
  },
  {
    id: 'typeracer',
    title: 'Type Racer',
    subtitle: 'Type one of five code snippets. Scored in words per minute.',
    hsKey: 'devos-typeracer-hs',
    hsLabel: 'WPM',
  },
];

export const BOARD_GAMES = GAMES.filter((g): g is GameCard & { board: ArcadeGame } => !!g.board);
