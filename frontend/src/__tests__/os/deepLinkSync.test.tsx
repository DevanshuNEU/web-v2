// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { startDesktopSync, startPhoneSync, isDeepLinkVisit } from '@/hooks/useDeepLinkSync';
import { useOSStore } from '@/store/osStore';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import { useHandoffStore } from '@/store/handoffStore';
import { useMobileStore } from '@/store/mobileStore';
import { openAppWindow } from '@/lib/windowFocus';

/**
 * The URL sync against real stores and jsdom's history: what a deep link
 * opens, which changes push and which replace, and what Back and Forward do.
 */

const url = () => window.location.pathname + window.location.search;
const popped = () => new Promise<void>(r => window.addEventListener('popstate', () => setTimeout(r, 0), { once: true }));
const appTypes = () => useOSStore.getState().windows.map(w => w.appType);
const actAsUser = () => window.dispatchEvent(new Event('pointerdown'));

let stop: () => void = () => {};
/** History entries added since the test began (jsdom's length is shared across tests). */
let pushes = () => 0;

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  localStorage.clear();
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1, isBooted: true });
  useDeepLinkStore.setState({ items: {} });
  useHandoffStore.setState({ pendingProject: null, pendingPost: null, pendingPath: null, pendingGame: null });
  useMobileStore.setState({ locked: false, openAppType: null, openApps: [] });
  const spy = vi.spyOn(window.history, 'pushState');
  pushes = () => spy.mock.calls.length;
});

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

describe('desktop', () => {
  it('opens the window a deep link names, hands off its item and shows the canonical URL', () => {
    window.history.replaceState(null, '', '/?open=projects/saar');
    expect(isDeepLinkVisit()).toBe(true);
    stop = startDesktopSync({ handleLoad: true });
    expect(appTypes()).toEqual(['projects']);
    expect(useHandoffStore.getState().pendingProject).toBe('lco');
    expect(url()).toBe('/?app=projects&item=saar');
    expect(window.history.state).toMatchObject({ devosDesk: true, opened: 'projects' });
  });

  it('sends an unknown app to "/"', () => {
    window.history.replaceState(null, '', '/?app=nope');
    expect(isDeepLinkVisit()).toBe(false);
    stop = startDesktopSync({ handleLoad: true });
    expect(url()).toBe('/');
    expect(appTypes()).toEqual([]);
  });

  it('pushes a window the visitor opens and replaces when focus moves', () => {
    stop = startDesktopSync({ handleLoad: true });
    actAsUser();
    const start = pushes();

    openAppWindow('games');
    expect(url()).toBe('/?app=arcade');
    expect(pushes()).toBe(start + 1);

    openAppWindow('about-me');
    expect(url()).toBe('/?app=about');
    expect(pushes()).toBe(start + 2);

    // Arcade is already open: focusing it rewrites the entry.
    openAppWindow('games');
    expect(url()).toBe('/?app=arcade');
    expect(pushes()).toBe(start + 2);
  });

  it('replaces for the first item an app reports, pushes for the next', () => {
    stop = startDesktopSync({ handleLoad: true });
    actAsUser();
    openAppWindow('projects');
    const length = pushes();
    useDeepLinkStore.getState().setItem('projects', 'opencodeintel');
    expect(url()).toBe('/?app=projects&item=opencodeintel');
    expect(pushes()).toBe(length);
    useDeepLinkStore.getState().setItem('projects', 'saar');
    expect(url()).toBe('/?app=projects&item=saar');
    expect(pushes()).toBe(length + 1);
  });

  it('does not push for a window that opens before the visitor acts', () => {
    stop = startDesktopSync({ handleLoad: true });
    const length = pushes();
    openAppWindow('about-me');
    expect(url()).toBe('/?app=about');
    expect(pushes()).toBe(length);
  });

  it('goes to "/" when the last window closes, and forgets its item', () => {
    stop = startDesktopSync({ handleLoad: true });
    actAsUser();
    openAppWindow('projects');
    useDeepLinkStore.getState().setItem('projects', 'saar');
    const id = useOSStore.getState().windows[0].id;
    useOSStore.getState().closeWindow(id);
    expect(url()).toBe('/');
    expect(useDeepLinkStore.getState().items).toEqual({});
  });

  it('closes a window on Back and opens it again on Forward', async () => {
    stop = startDesktopSync({ handleLoad: true });
    actAsUser();
    openAppWindow('about-me');
    openAppWindow('games');
    expect(appTypes()).toEqual(['about-me', 'games']);

    let landed = popped();
    window.history.back();
    await landed;
    expect(url()).toBe('/?app=about');
    expect(appTypes()).toEqual(['about-me']);

    landed = popped();
    window.history.forward();
    await landed;
    expect(url()).toBe('/?app=arcade');
    expect(appTypes()).toEqual(['about-me', 'games']);
  });

  it('hands the item to an open app on Back, without pushing an echo', async () => {
    stop = startDesktopSync({ handleLoad: true });
    actAsUser();
    openAppWindow('projects');
    useDeepLinkStore.getState().setItem('projects', 'opencodeintel');
    useDeepLinkStore.getState().setItem('projects', 'saar');
    const length = pushes();

    const landed = popped();
    window.history.back();
    await landed;
    expect(url()).toBe('/?app=projects&item=opencodeintel');
    expect(appTypes()).toEqual(['projects']);
    expect(useHandoffStore.getState().pendingProject).toBe('opencodeintel');
    // The app lands on it and reports: no new entry.
    useDeepLinkStore.getState().setItem('projects', 'opencodeintel');
    expect(pushes()).toBe(length);
  });
});

describe('phone', () => {
  it('opens the app a deep link names over a "/" base entry, then follows its item', async () => {
    window.history.replaceState(null, '', '/?app=projects&item=saar');
    const base = pushes();
    stop = startPhoneSync({ handleLoad: true });

    const mobile = useMobileStore.getState();
    expect(mobile.locked).toBe(false);
    expect(mobile.openAppType).toBe('projects');
    expect(useHandoffStore.getState().pendingProject).toBe('lco');
    expect(pushes()).toBe(base + 1);
    expect(window.history.state).toMatchObject({ devosApp: true, devosDepth: 1 });
    expect(url()).toBe('/?app=projects');

    useDeepLinkStore.getState().setItem('projects', 'saar');
    expect(url()).toBe('/?app=projects&item=saar');
    expect(pushes()).toBe(base + 1);

    // Done steps back to the base entry, which reads "/".
    const landed = popped();
    useMobileStore.getState().closeApp();
    await landed;
    expect(url()).toBe('/');
    expect(useDeepLinkStore.getState().items.projects).toBeUndefined();
  });

  it('opens the app again on Forward from home', async () => {
    stop = startPhoneSync({ handleLoad: true });
    useMobileStore.setState({ locked: false });
    useMobileStore.getState().openApp('games');
    expect(url()).toBe('/?app=arcade');

    let landed = popped();
    window.history.back();
    await landed;
    // PhoneShell's own listener closes the app; stand in for it here.
    useMobileStore.getState().closeAppFromPopstate();
    expect(url()).toBe('/');

    landed = popped();
    window.history.forward();
    await landed;
    expect(useMobileStore.getState().openAppType).toBe('games');
    expect(url()).toBe('/?app=arcade');
  });

  it('asks the Arcade for the same game on Forward', async () => {
    stop = startPhoneSync({ handleLoad: true });
    useMobileStore.setState({ locked: false });
    useMobileStore.getState().openApp('games');
    useDeepLinkStore.getState().setItem('games', 'amber-line');
    expect(url()).toBe('/?app=arcade&game=amber-line');

    let landed = popped();
    window.history.back();
    await landed;
    useMobileStore.getState().closeAppFromPopstate();

    landed = popped();
    window.history.forward();
    await landed;
    expect(useHandoffStore.getState().pendingGame).toBe('amber-line');
  });
});

describe('a game request whose Arcade closes before loading it', () => {
  it('is dropped with the desktop window', () => {
    useHandoffStore.getState().setPendingGame('amber-line');
    useOSStore.getState().openWindow('games');
    useOSStore.getState().closeWindow(useOSStore.getState().windows[0].id);
    expect(useHandoffStore.getState().pendingGame).toBeNull();
  });

  it('is dropped with the phone app, by Done or by Back', () => {
    for (const close of ['closeApp', 'closeAppFromPopstate'] as const) {
      useHandoffStore.getState().setPendingGame('amber-line');
      useMobileStore.getState().openApp('games');
      useMobileStore.getState()[close]();
      expect(useHandoffStore.getState().pendingGame).toBeNull();
    }
  });
});
