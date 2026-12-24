/**
 * The decisions behind keeping the URL in step with devOS, kept pure so they
 * can be tested without a browser. hooks/useDeepLinkSync.ts does the wiring:
 * store subscriptions, history calls and popstate.
 *
 * The rule of thumb: a new history entry is something the visitor would want
 * Back to undo (opening a window, picking another item). Everything else
 * (focusing a window that is already open, an app saying where it landed,
 * the last window closing) rewrites the current entry.
 */

import type { AppType, WindowState } from '../../../shared/types';
import { appHasItems, sameDeepLink, type DeepLink } from '@/lib/deepLink';

export type HistoryOp = 'push' | 'replace' | 'none';

export interface ChangeContext {
  /** The window for next.app was opened by this change. */
  opened: boolean;
  /** next.app opened moments ago, so an item it reports is where it landed, not a pick. */
  fresh: boolean;
  /** A back, forward or deep-link load is still settling: only rewrite. */
  settling: boolean;
  /** The visitor has clicked or typed. Before that (the first-visit About), only rewrite. */
  user: boolean;
}

/** Push, replace or leave history alone when the shown link moves from prev to next. */
export function decideHistoryOp(
  prev: DeepLink | null,
  next: DeepLink | null,
  ctx: ChangeContext
): HistoryOp {
  if (sameDeepLink(prev, next)) return 'none';
  if (ctx.settling || !ctx.user || !next) return 'replace';
  if (!prev || prev.app !== next.app) return ctx.opened ? 'push' : 'replace';
  // Same app, another item: one item to another is a pick. From or to the
  // list it is a pick too, unless the app only just opened and is landing.
  if (prev.item && next.item) return 'push';
  return ctx.fresh ? 'replace' : 'push';
}

/** The link the desktop shows: the active, visible window and its item. */
export function desktopLink(
  windows: WindowState[],
  activeWindowId: string | null,
  items: Partial<Record<AppType, string | null>>
): DeepLink | null {
  const w = windows.find(x => x.id === activeWindowId && x.isOpen && !x.isMinimized);
  if (!w) return null;
  return withItem(w.appType, items);
}

/** The link the phone shows: the open app and its item. */
export function phoneLink(
  openAppType: AppType | null,
  items: Partial<Record<AppType, string | null>>
): DeepLink | null {
  return openAppType ? withItem(openAppType, items) : null;
}

function withItem(app: AppType, items: Partial<Record<AppType, string | null>>): DeepLink {
  const item = appHasItems(app) ? items[app] : null;
  return item ? { app, item } : { app };
}

// ---------------------------------------------------------------------------
// Desktop history entries
// ---------------------------------------------------------------------------

/**
 * What the desktop keeps in history.state. `opened` is the app whose window
 * this entry opened, so Back can close it again; `index` tells Back from
 * Forward on popstate.
 */
export interface DeskHistoryState {
  devosDesk: true;
  link: DeepLink | null;
  opened: AppType | null;
  index: number;
}

export function isDeskHistoryState(state: unknown): state is DeskHistoryState {
  return !!state && typeof state === 'object' && (state as { devosDesk?: unknown }).devosDesk === true;
}

/**
 * On popstate: the window to close, if any. Back out of an entry that opened
 * a window closes it, unless the entry we land on shows that same app.
 * Forward never closes anything.
 */
export function windowToClose(
  leaving: Pick<DeskHistoryState, 'opened' | 'index'>,
  target: DeepLink | null,
  targetIndex: number
): AppType | null {
  const back = targetIndex < leaving.index;
  if (!back || !leaving.opened) return null;
  return target?.app === leaving.opened ? null : leaving.opened;
}

/** True when a query string asks for a deep link at all, known or not. */
export function hasLinkParams(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has('app') || params.has('open');
}

/**
 * history.state minus Next's own keys. Next's patched pushState and
 * replaceState skip their router sync when the state already carries __NA,
 * so state passed back to them has to be ours alone (they add theirs again).
 */
export function ownHistoryState<T>(state: T): T {
  if (!state || typeof state !== 'object') return state;
  const own = { ...(state as Record<string, unknown>) };
  delete own.__NA;
  delete own.__PRIVATE_NEXTJS_INTERNALS_TREE;
  return own as T;
}
