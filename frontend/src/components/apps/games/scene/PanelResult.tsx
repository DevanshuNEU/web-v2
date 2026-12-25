'use client';

/**
 * The leaderboard card inside a ScenePanel: the same RunResult every game
 * uses, lined up with the panel and dressed in its buttons (one amber, the
 * rest outlined).
 */

import { RunResult } from '../leaderboard/Leaderboard';
import type { ArcadeGame } from '../leaderboard/api';

export default function PanelResult({
  game, score, getToken, onPlayAgain, onShowBoard, mono, refocus,
}: {
  game: ArcadeGame;
  score: number;
  getToken: () => Promise<string | null>;
  onPlayAgain: () => void;
  onShowBoard: () => void;
  mono: boolean;
  /** Give the keys back to the game. */
  refocus: () => void;
}) {
  return (
    <div
      // Posting removes the name field, and focus would fall to the page.
      onSubmit={() => setTimeout(() => { if (document.activeElement === document.body) refocus(); })}
      className="[&>div]:max-w-none [&>div]:items-stretch [&>div>div]:justify-start [&>div>button]:self-start [&>div>button]:px-0
                 [&_[aria-live]]:min-h-0 [&_[aria-live]]:items-start [&_[aria-live]]:text-left [&_[aria-live]:empty]:-mb-3
                 [&_[type=button].text-white]:bg-accent-fill [&_[type=button].text-white]:!text-on-accent [&_[type=button].text-white:hover]:opacity-90
                 [&_[type=submit]]:border [&_[type=submit]]:border-border [&_[type=submit]]:!bg-transparent [&_[type=submit]]:!text-text
                 [&_div.pt-1>button:first-child]:flex-1 [&_div.pt-1]:sticky [&_div.pt-1]:-bottom-5 [&_div.pt-1]:z-10 [&_div.pt-1]:-mb-2 [&_div.pt-1]:bg-bg [&_div.pt-1]:pb-2"
    >
      <RunResult
        game={game}
        score={score}
        getToken={getToken}
        onPlayAgain={onPlayAgain}
        onShowBoard={onShowBoard}
        mono={mono}
        playAgainLabel="Run it again"
      />
    </div>
  );
}
