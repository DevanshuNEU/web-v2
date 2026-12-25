// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { buildDeepLink, parseDeepLink } from '@/lib/deepLink';
import { searchSpotlight } from '@/lib/spotlightIndex';
import { buildLlmsTxt } from '@/lib/llmsTxt';
import { buildGrounding } from '@/lib/conciergeContext';
import { commandRegistry, OPEN_GAME_ALIASES } from '@/lib/terminalCommands';
import { matchLocalIntent } from '@/lib/devaiActions';
import { GAMES } from '@/components/apps/games/registry';
import { vi } from 'vitest';

describe('links to a game', () => {
  it('builds and reads one link per game', () => {
    for (const g of GAMES) {
      const url = buildDeepLink({ app: 'games', item: g.slug });
      expect(url).toBe(`/?app=arcade&game=${g.slug}`);
      expect(parseDeepLink(url.slice(1))).toEqual({ app: 'games', item: g.slug });
    }
  });

  it('sends Type Racer links to Light the Bridge', () => {
    const bridge = { app: 'games', item: 'light-the-bridge' };
    expect(parseDeepLink('?app=typeracer')).toEqual(bridge);
    expect(parseDeepLink('?app=type-racer')).toEqual(bridge);
    expect(parseDeepLink('?app=arcade&game=typeracer')).toEqual(bridge);
    expect(parseDeepLink('?open=arcade/typeracer')).toEqual(bridge);
  });

  it('sends Tetris links to the Arcade launcher', () => {
    for (const q of ['?app=tetris', '?app=arcade&game=tetris', '?open=arcade/tetris', '?app=games&item=tetris']) {
      expect(parseDeepLink(q), q).toEqual({ app: 'games' });
    }
  });
});

describe('the rest of the site knows the line-up', () => {
  it('search finds Light the Bridge by its name and by the old one', () => {
    for (const q of ['light the bridge', 'type racer', 'typing']) {
      expect(searchSpotlight(q)[0]?.action, q).toEqual({ type: 'openGame', slug: 'light-the-bridge' });
    }
    expect(searchSpotlight('tetris')).toEqual([]);
  });

  it('the terminal opens it', () => {
    const openGame = vi.fn();
    const ctx = { openGame, openWindow: vi.fn(), toggleTheme: vi.fn(), currentTheme: 'dark' as const };
    for (const name of ['light-the-bridge', 'bridge', 'typeracer']) commandRegistry.open([name], ctx);
    expect(openGame.mock.calls).toEqual([['light-the-bridge'], ['light-the-bridge'], ['light-the-bridge']]);
    expect(OPEN_GAME_ALIASES.tetris).toBeUndefined();
  });

  it('llms.txt and DevAI list the four games and no others', () => {
    for (const text of [buildLlmsTxt(), buildGrounding()]) {
      for (const g of GAMES) expect(text).toContain(g.title);
      expect(text).not.toMatch(/tetris|type racer/i);
    }
    expect(matchLocalIntent('play light the bridge')).toEqual({ kind: 'open_app', app: 'games' });
  });
});
