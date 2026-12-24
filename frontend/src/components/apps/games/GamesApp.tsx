'use client';

import { lazy, Suspense, useEffect, useState, useCallback, type ComponentType, type LazyExoticComponent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { CircleNotch } from '@phosphor-icons/react';
import { tween, withReduced } from '@/lib/motion';

import Launcher from './Launcher';
import BoardsScreen from './BoardsScreen';
import { gameBySlug, GAMES, type GameId, type PlayableId } from './registry';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import { useHandoffStore } from '@/store/handoffStore';

// Each game is its own chunk, fetched when the visitor picks it, so opening
// the Arcade downloads the launcher and nothing else.
type GameView = LazyExoticComponent<ComponentType<{ onBack: () => void; isMobile: boolean }>>;
const GAME_VIEWS: Record<PlayableId, GameView> = {
  platformer: lazy(() => import('./platformer/PlatformerGame')),
  snake: lazy(() => import('./snake/SnakeGame')),
  stacker: lazy(() => import('./stacker/StackerGame')),
  bridge: lazy(() => import('./bridge/BridgeGame')),
};

/**
 * While a game's chunk loads: the empty game surface. A spinner shows only if
 * the load passes 250 ms, so a fast load never flashes.
 */
function GameLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="h-full grid place-items-center" aria-busy="true">
      {slow && <CircleNotch size={20} aria-hidden className="animate-spin text-text-secondary motion-reduce:animate-none" />}
      <span className="sr-only">Loading the game</span>
    </div>
  );
}

/** Where a link, a search result or the terminal asked the Arcade to open. */
function requested(slug: string | null): GameId | null {
  if (!slug) return null;
  return slug === 'launcher' ? 'launcher' : gameBySlug(slug)?.id ?? null;
}

export default function GamesApp({ variant = 'desktop' }: { variant?: 'desktop' | 'mobile' }) {
  const pendingGame = useHandoffStore(s => s.pendingGame);
  const [game, setGame] = useState<GameId>(() => requested(useHandoffStore.getState().pendingGame) ?? 'launcher');
  // The game the visitor just left, so Back returns focus to its row.
  const [lastGame, setLastGame] = useState<GameId | null>(null);
  const back = useCallback(() => { setLastGame(game); setGame('launcher'); }, [game]);
  const reduced = useReducedMotion();
  const isMobile = variant === 'mobile';

  // An Arcade that is already open goes to the requested game.
  useEffect(() => {
    if (!pendingGame) return;
    useHandoffStore.getState().setPendingGame(null);
    const next = requested(pendingGame);
    if (next) setGame(next);
  }, [pendingGame]);

  // The address bar and the window's Copy link name the game on screen.
  useEffect(() => {
    useDeepLinkStore.getState().setItem('games', GAMES.find(g => g.id === game)?.slug ?? null);
  }, [game]);

  // Selector to game: one short slide on the system curve (tween.base), instant
  // under reduced motion. A game enters from the right; going back, the
  // selector fades in.
  const slideIn  = reduced ? { opacity: 0 } : { opacity: 0, x: 8 };
  const slideOut = reduced ? { opacity: 0 } : { opacity: 0, x: -8 };
  const tx = withReduced(tween.base, reduced);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <AnimatePresence mode="wait">
        {game === 'launcher'  && <motion.div key="launcher"  className="h-full"               initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={tx}><Launcher onSelect={setGame} lastGame={lastGame} isMobile={isMobile} /></motion.div>}
        {game === 'boards'     && <motion.div key="boards"     className="h-full flex flex-col" initial={slideIn} animate={{ opacity: 1, x: 0 }} exit={slideOut} transition={tx}><BoardsScreen   onBack={back} /></motion.div>}
        {game !== 'launcher' && game !== 'boards' && (
          <motion.div key={game} className="h-full flex flex-col" initial={slideIn} animate={{ opacity: 1, x: 0 }} exit={slideOut} transition={tx}>
            <Suspense fallback={<GameLoading />}>
              <GameScreen id={game} onBack={back} isMobile={isMobile} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function GameScreen({ id, onBack, isMobile }: { id: PlayableId; onBack: () => void; isMobile: boolean }) {
  const View = GAME_VIEWS[id];
  return <View onBack={onBack} isMobile={isMobile} />;
}
