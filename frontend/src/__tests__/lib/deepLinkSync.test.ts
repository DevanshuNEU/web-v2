import { describe, it, expect } from 'vitest';
import {
  decideHistoryOp,
  desktopLink,
  hasLinkParams,
  isDeskHistoryState,
  ownHistoryState,
  phoneLink,
  windowToClose,
  type ChangeContext,
} from '@/lib/deepLinkSync';
import type { WindowState } from '../../../../shared/types';

const ctx = (over: Partial<ChangeContext> = {}): ChangeContext => ({
  opened: false,
  fresh: false,
  settling: false,
  user: true,
  ...over,
});

describe('decideHistoryOp', () => {
  it('does nothing when the link stays the same', () => {
    expect(decideHistoryOp({ app: 'projects', item: 'saar' }, { app: 'projects', item: 'saar' }, ctx())).toBe('none');
    expect(decideHistoryOp(null, null, ctx())).toBe('none');
  });

  it('pushes when the visitor opens a window', () => {
    expect(decideHistoryOp(null, { app: 'projects' }, ctx({ opened: true }))).toBe('push');
    expect(decideHistoryOp({ app: 'about-me' }, { app: 'games' }, ctx({ opened: true }))).toBe('push');
  });

  it('replaces when focus moves to a window that is already open', () => {
    expect(decideHistoryOp({ app: 'about-me' }, { app: 'games' }, ctx())).toBe('replace');
    expect(decideHistoryOp(null, { app: 'games' }, ctx())).toBe('replace');
  });

  it('replaces when the last window closes or hides', () => {
    expect(decideHistoryOp({ app: 'games' }, null, ctx())).toBe('replace');
  });

  it('pushes when the item changes from one to another', () => {
    expect(decideHistoryOp({ app: 'projects', item: 'saar' }, { app: 'projects', item: 'overhear' }, ctx())).toBe('push');
    // Even while fresh: two items in a row are two picks.
    expect(
      decideHistoryOp({ app: 'projects', item: 'saar' }, { app: 'projects', item: 'overhear' }, ctx({ fresh: true }))
    ).toBe('push');
  });

  it('replaces when a fresh app first reports its item', () => {
    expect(decideHistoryOp({ app: 'projects' }, { app: 'projects', item: 'saar' }, ctx({ fresh: true }))).toBe('replace');
  });

  it('pushes when a settled app goes from its list to an item and back', () => {
    expect(decideHistoryOp({ app: 'writing' }, { app: 'writing', item: 'x' }, ctx())).toBe('push');
    expect(decideHistoryOp({ app: 'writing', item: 'x' }, { app: 'writing' }, ctx())).toBe('push');
  });

  it('only replaces while Back or a load settles, or before the visitor has acted', () => {
    const opened = ctx({ opened: true });
    expect(decideHistoryOp(null, { app: 'projects' }, { ...opened, settling: true })).toBe('replace');
    expect(decideHistoryOp(null, { app: 'about-me' }, { ...opened, user: false })).toBe('replace');
  });
});

describe('desktopLink and phoneLink', () => {
  const win = (id: string, appType: WindowState['appType'], over: Partial<WindowState> = {}): WindowState => ({
    id,
    appType,
    title: appType,
    isOpen: true,
    isMinimized: false,
    isMaximized: false,
    zIndex: 1,
    position: { x: 0, y: 0 },
    size: { width: 100, height: 100 },
    ...over,
  });

  it('names the active window and its item', () => {
    const windows = [win('projects-1', 'projects'), win('games-2', 'games')];
    expect(desktopLink(windows, 'projects-1', { projects: 'saar' })).toEqual({ app: 'projects', item: 'saar' });
    expect(desktopLink(windows, 'games-2', { games: 'sigma-snake' })).toEqual({ app: 'games', item: 'sigma-snake' });
    expect(desktopLink([win('contact-3', 'contact')], 'contact-3', { contact: 'x' })).toEqual({ app: 'contact' });
    expect(desktopLink(windows, 'projects-1', { projects: null })).toEqual({ app: 'projects' });
  });

  it('is null with no active or visible window', () => {
    const windows = [win('projects-1', 'projects', { isMinimized: true })];
    expect(desktopLink(windows, null, {})).toBeNull();
    expect(desktopLink(windows, 'projects-1', {})).toBeNull();
  });

  it('names the phone app and its item', () => {
    expect(phoneLink('writing', { writing: 'post' })).toEqual({ app: 'writing', item: 'post' });
    expect(phoneLink(null, { writing: 'post' })).toBeNull();
  });
});

describe('windowToClose', () => {
  const leaving = { opened: 'projects' as const, index: 3 };

  it('closes the window an entry opened when Back leaves it for another app', () => {
    expect(windowToClose(leaving, { app: 'about-me' }, 2)).toBe('projects');
    expect(windowToClose(leaving, null, 2)).toBe('projects');
  });

  it('keeps it when Back lands on the same app', () => {
    expect(windowToClose(leaving, { app: 'projects', item: 'saar' }, 2)).toBeNull();
  });

  it('never closes on Forward or for an entry that opened nothing', () => {
    expect(windowToClose(leaving, { app: 'about-me' }, 4)).toBeNull();
    expect(windowToClose({ opened: null, index: 3 }, null, 2)).toBeNull();
  });
});

describe('history state helpers', () => {
  it('spots desktop entries', () => {
    expect(isDeskHistoryState({ devosDesk: true, link: null, opened: null, index: 0 })).toBe(true);
    expect(isDeskHistoryState({ devosApp: true, devosDepth: 1 })).toBe(false);
    expect(isDeskHistoryState(null)).toBe(false);
  });

  it('spots a link query, known or not', () => {
    expect(hasLinkParams('?app=nope')).toBe(true);
    expect(hasLinkParams('?open=projects/saar')).toBe(true);
    expect(hasLinkParams('?utm_source=x')).toBe(false);
  });

  it("drops Next's keys so its patched history methods sync the router", () => {
    const state = { devosApp: true, devosDepth: 2, __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: [] };
    expect(ownHistoryState(state)).toEqual({ devosApp: true, devosDepth: 2 });
    expect(ownHistoryState(null)).toBeNull();
  });
});
