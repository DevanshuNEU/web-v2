'use client';

/**
 * Keeps the address bar in step with devOS, both ways.
 *
 * Desktop: the URL names the window in front and what it shows. Opening a
 * window or picking another item adds a history entry, so Back closes the
 * window or returns to the last item, and Forward opens it again. A visit to
 * a deep link opens that window straight away.
 *
 * Phone: mobileStore already owns history (one entry per app, one per
 * drill-in), so this only rewrites the URL of the entry it is on. Closing an
 * app steps back to the base entry, which always reads "/".
 *
 * The decisions live in lib/deepLinkSync.ts; this file is the wiring.
 */

import { useEffect, useRef } from 'react';
import type { AppType } from '../../../shared/types';
import {
  buildDeepLink,
  parseDeepLink,
  projectKeyFromSlug,
  sameDeepLink,
  type DeepLink,
} from '@/lib/deepLink';
import {
  decideHistoryOp,
  desktopLink,
  hasLinkParams,
  isDeskHistoryState,
  ownHistoryState,
  phoneLink,
  windowToClose,
  type DeskHistoryState,
} from '@/lib/deepLinkSync';
import { openAppWindow } from '@/lib/windowFocus';
import { markVisited } from '@/lib/firstVisit';
import { useOSStore } from '@/store/osStore';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import { useHandoffStore } from '@/store/handoffStore';
import { useAnalyticsStore } from '@/store/analyticsStore';
import {
  isPhoneHistoryState,
  syncPhoneHistory,
  useMobileStore,
} from '@/store/mobileStore';

/** After a load, Back or Forward, the app may take a moment to land on its item. */
const SETTLE_MS = 800;
/** An app that opened this recently is still landing, not being browsed. */
const FRESH_MS = 1500;

/** Only the desktop page at "/" reads links (not /mobile-preview or /open/...). */
const onHome = () => typeof window !== 'undefined' && window.location.pathname === '/';

/** The page was opened from a deep link: skip the intro and the first-visit window. */
export function isDeepLinkVisit(): boolean {
  return onHome() && parseDeepLink(window.location.search) !== null;
}

/** Tell the app where to land before it opens. Apps consume this once. */
function handOff(link: DeepLink): void {
  if (!link.item) return;
  if (link.app === 'projects') {
    const known = projectKeyFromSlug(link.item);
    if (known) useHandoffStore.getState().setPendingProject(known);
  } else if (link.app === 'writing') {
    useHandoffStore.getState().setPendingPost(link.item);
  }
}

// ---------------------------------------------------------------------------
// Desktop
// ---------------------------------------------------------------------------

/**
 * Start syncing the desktop with the URL. Returns the stop function.
 * `handleLoad` opens the window the URL names (once per page load).
 */
export function startDesktopSync({ handleLoad }: { handleLoad: boolean }): () => void {
  if (!onHome()) return () => {};
  const history = window.history;

  const saved = isDeskHistoryState(history.state) ? history.state : null;
  let entry: DeskHistoryState = {
    devosDesk: true,
    link: parseDeepLink(window.location.search),
    opened: saved?.opened ?? null,
    // A reload keeps its place in the stack, so Back still reads as Back.
    index: saved?.index ?? 0,
  };
  let current = entry.link;
  let applying = false;
  let settleUntil = 0;
  let settleApp: AppType | null = null;
  const openedAt = new Map<AppType, number>();
  let user = false;

  const settle = (app: AppType | null) => {
    settleUntil = Date.now() + SETTLE_MS;
    settleApp = app;
  };
  const write = (op: 'push' | 'replace', url?: string) => {
    try {
      if (op === 'push') history.pushState({ ...entry }, '', url);
      else history.replaceState({ ...entry }, '', url);
    } catch {
      /* some sandboxed frames refuse history writes */
    }
  };

  /**
   * `openedApps`: windows this change opened. `firstReports`: apps reporting
   * an item for the first time since their window opened (a slow chunk can
   * land well after FRESH_MS).
   */
  const evaluate = (openedApps: AppType[], firstReports: AppType[] = []) => {
    if (applying) return;
    const { windows, activeWindowId } = useOSStore.getState();
    const next = desktopLink(windows, activeWindowId, useDeepLinkStore.getState().items);
    if (sameDeepLink(current, next)) return;
    const now = Date.now();
    const opened = !!next && openedApps.includes(next.app);
    const op = decideHistoryOp(current, next, {
      opened,
      fresh: !!next && (firstReports.includes(next.app) || (openedAt.get(next.app) ?? -Infinity) + FRESH_MS > now),
      // A window the visitor opens while a Back is settling is still theirs.
      settling: now < settleUntil && !(opened && next?.app !== settleApp),
      user,
    });
    if (op === 'none') return;
    current = next;
    const url = next ? buildDeepLink(next) : '/';
    if (op === 'push') {
      entry = { devosDesk: true, link: next, opened: opened ? next!.app : null, index: entry.index + 1 };
    } else {
      entry = { ...entry, link: next, opened: opened ? next!.app : entry.opened };
    }
    write(op, url);
  };

  // Load: open what the link names, then show its canonical form.
  if (handleLoad) {
    const link = entry.link;
    if (link) {
      applying = true;
      try {
        handOff(link);
        openAppWindow(link.app);
      } finally {
        applying = false;
      }
      settle(link.app);
      entry = { ...entry, opened: entry.opened ?? link.app };
      write('replace', buildDeepLink(link));
    } else {
      write('replace', hasLinkParams(window.location.search) ? '/' : undefined);
    }
  }

  const unsubWindows = useOSStore.subscribe((state, prev) => {
    if (state.windows === prev.windows && state.activeWindowId === prev.activeWindowId) return;
    const before = new Set(prev.windows.map(w => w.appType));
    const after = new Set(state.windows.map(w => w.appType));
    const openedApps = [...after].filter(a => !before.has(a));
    const now = Date.now();
    openedApps.forEach(a => openedAt.set(a, now));
    evaluate(openedApps);
    // A closed window forgets its item, so the next open starts clean.
    before.forEach(a => {
      if (!after.has(a)) useDeepLinkStore.getState().clearItem(a);
    });
  });
  const unsubItems = useDeepLinkStore.subscribe((state, prev) =>
    evaluate([], (Object.keys(state.items) as AppType[]).filter(a => prev.items[a] === undefined))
  );

  const onPop = (e: PopStateEvent) => {
    if (!onHome()) return;
    const state = isDeskHistoryState(e.state) ? e.state : null;
    const target = parseDeepLink(window.location.search);
    const index = state?.index ?? 0;
    const close = windowToClose(entry, target, index);
    applying = true;
    try {
      if (close) {
        const os = useOSStore.getState();
        const w = os.windows.find(x => x.appType === close);
        if (w) os.closeWindow(w.id);
      }
      if (target) {
        handOff(target);
        // Until the app lands on it, the store would still hold the item we
        // just left, and the check below would rewrite this entry to it.
        useDeepLinkStore.getState().setItem(target.app, target.item ?? null);
        openAppWindow(target.app);
      }
    } finally {
      applying = false;
    }
    entry = { devosDesk: true, link: target, opened: state?.opened ?? null, index };
    current = target;
    settle(target?.app ?? null);
    // What actually shows may differ (an unknown item, the next window in
    // front after a close). Rewrite this entry to match.
    evaluate([]);
  };

  const markUser = () => { user = true; };
  window.addEventListener('popstate', onPop);
  window.addEventListener('pointerdown', markUser, true);
  window.addEventListener('keydown', markUser, true);

  return () => {
    unsubWindows();
    unsubItems();
    window.removeEventListener('popstate', onPop);
    window.removeEventListener('pointerdown', markUser, true);
    window.removeEventListener('keydown', markUser, true);
  };
}

/** Desktop shell: call once in DesktopHome, enabled while the desktop shows. */
export function useDesktopDeepLinks(enabled: boolean): void {
  const loaded = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const stop = startDesktopSync({ handleLoad: !loaded.current });
    loaded.current = true;
    return stop;
  }, [enabled]);
}

// ---------------------------------------------------------------------------
// Phone
// ---------------------------------------------------------------------------

/** Start syncing the phone shell with the URL. Returns the stop function. */
export function startPhoneSync({ handleLoad }: { handleLoad: boolean }): () => void {
  if (!onHome()) return () => {};
  const history = window.history;

  const replaceUrl = (url: string) => {
    try {
      history.replaceState(ownHistoryState(history.state), '', url);
    } catch {
      /* some sandboxed frames refuse history writes */
    }
  };

  // Rewrite the URL of the entry we are on to match what shows. Only our app
  // entries: the base entry stays "/" so closing an app lands there.
  const sync = () => {
    if (!onHome() || !isPhoneHistoryState(history.state)) return;
    const { openAppType } = useMobileStore.getState();
    const next = phoneLink(openAppType, useDeepLinkStore.getState().items);
    if (!next || sameDeepLink(parseDeepLink(window.location.search), next)) return;
    replaceUrl(buildDeepLink(next));
  };

  if (handleLoad) {
    const link = parseDeepLink(window.location.search);
    if (link) {
      // The base entry reads "/", so Done or Back from the app lands home.
      try {
        history.replaceState(null, '', '/');
      } catch {
        /* see above */
      }
      const mobile = useMobileStore.getState();
      if (mobile.locked) mobile.unlock();
      markVisited();
      handOff(link);
      mobile.openApp(link.app);
    } else if (hasLinkParams(window.location.search)) {
      replaceUrl('/');
    }
  }
  sync();

  const unsubApps = useMobileStore.subscribe((state, prev) => {
    if (state.openAppType === prev.openAppType) return;
    if (prev.openAppType) useDeepLinkStore.getState().clearItem(prev.openAppType);
    // Switching apps from a drill-in steps history back to the app's root
    // entry, and that step lands later. Wait for its popstate rather than
    // writing this URL onto the entry we are leaving.
    const leaving = isPhoneHistoryState(history.state) && history.state.devosDepth > 1;
    if (state.openAppType && prev.openAppType && leaving) return;
    sync();
  });
  const unsubItems = useDeepLinkStore.subscribe(sync);

  const onPop = (e: PopStateEvent) => {
    if (!onHome()) return;
    const mobile = useMobileStore.getState();
    // Forward from home onto an app's entry: open that app again, without the
    // push openApp would add, since the entry already exists.
    if (isPhoneHistoryState(e.state) && !mobile.openAppType && !mobile.locked) {
      const link = parseDeepLink(window.location.search);
      if (link) {
        syncPhoneHistory(e.state);
        useMobileStore.setState(s => ({
          openAppType: link.app,
          openApps: [link.app, ...s.openApps.filter(a => a !== link.app)],
          spotlightOpen: false,
          immersive: false,
        }));
        useAnalyticsStore.getState().trackAppOpen(link.app);
      }
    }
    // The push view pops and the app reports its item in the same turn; match
    // the URL to the result after that.
    window.setTimeout(sync, 0);
  };
  window.addEventListener('popstate', onPop);

  return () => {
    unsubApps();
    unsubItems();
    window.removeEventListener('popstate', onPop);
  };
}

/** Phone shell: call once at the top of PhoneShell, before its own effects. */
export function usePhoneDeepLinks(): void {
  const loaded = useRef(false);
  useEffect(() => {
    const stop = startPhoneSync({ handleLoad: !loaded.current });
    loaded.current = true;
    return stop;
  }, []);
}
