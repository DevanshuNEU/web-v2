/**
 * Deep links: one URL for every window and the item inside it.
 *
 *   /?app=projects&item=overhear       Projects, on Overhear
 *   /?app=writing&post=rerankers-...   Writing, on that post
 *   /?app=arcade&game=light-the-bridge the Arcade, on that game
 *   /?app=arcade                       any app, by its short name
 *
 * Pure module, no DOM: the desktop and phone sync hooks, the window's Copy
 * link button, the plain pages' "Open in devOS" link and the metadata route
 * at app/open all build and read links here, so they agree.
 *
 * Items use the public slug, the one in the plain page's URL
 * (/projects/saar, not the projectMeta key "lco"). Apps that have no items
 * ignore an item param. In the Arcade the item is a game.
 *
 * Parsing is forgiving: `app` takes a short name or the AppType itself,
 * `item`, `post` and `project` all mean the item, and the audit's form
 * `?open=projects/overhear` works too. Anything unknown parses to null, so a
 * bad link lands on the plain desktop instead of an error.
 */

import type { AppType } from '../../../shared/types';
import { projectMeta } from '@/data/projectMeta';
import { getPostBySlug } from '@/data/posts';
import { gameBySlug } from '@/components/apps/games/registry';

export interface DeepLink {
  app: AppType;
  /** Public slug of the item inside the app, when the app has items. */
  item?: string;
}

/** Short name in the URL for each app. The first word a visitor would type. */
export const APP_ALIAS: Record<AppType, string> = {
  'about-me': 'about',
  projects: 'projects',
  writing: 'writing',
  resume: 'resume',
  contact: 'contact',
  terminal: 'terminal',
  games: 'arcade',
  'skills-dashboard': 'skills',
  'github-activity': 'activity',
  'dev-ai': 'devai',
  'display-options': 'settings',
  changelog: 'changelog',
  browser: 'browser',
  help: 'help',
  analytics: 'analytics',
};

const ALIAS_TO_APP: Record<string, AppType> = Object.fromEntries([
  ...(Object.keys(APP_ALIAS) as AppType[]).map(app => [app, app]),
  ...(Object.entries(APP_ALIAS) as [AppType, string][]).map(([app, alias]) => [alias, app]),
]);

/** The query key an app's item goes under when we build a link. */
const ITEM_KEY: Partial<Record<AppType, string>> = {
  projects: 'item',
  writing: 'post',
  games: 'game',
};

/**
 * Names from games that have been replaced or taken down, so old links still
 * land somewhere: Type Racer became Light the Bridge, Tetris is gone.
 */
const OLD_GAME_SLUGS: Record<string, string> = {
  typeracer: 'light-the-bridge',
  'type-racer': 'light-the-bridge',
};
const OLD_GAME_APPS = ['typeracer', 'type-racer', 'tetris'];

/** Apps whose items are addressable. */
export function appHasItems(app: AppType): boolean {
  return app in ITEM_KEY;
}

// ---------------------------------------------------------------------------
// Items: public slug <-> the id the app uses internally
// ---------------------------------------------------------------------------

/** Projects: public slug to projectMeta key. Null when no project has that slug. */
export function projectKeyFromSlug(slug: string): string | null {
  return Object.keys(projectMeta).find(k => projectMeta[k].slug === slug) ?? null;
}

/** Projects: projectMeta key to public slug. Null for a repo with no meta entry. */
export function projectSlugFromKey(key: string): string | null {
  return projectMeta[key]?.slug ?? null;
}

/** True when the item exists in that app. */
export function isKnownItem(app: AppType, item: string): boolean {
  if (app === 'projects') return projectKeyFromSlug(item) !== null;
  if (app === 'writing') return getPostBySlug(item) !== null;
  if (app === 'games') return gameBySlug(item) !== undefined;
  return false;
}

// ---------------------------------------------------------------------------
// Parse and build
// ---------------------------------------------------------------------------

const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/;

/** Resolve a short name or AppType. Null for anything else. */
export function appFromAlias(alias: string | null | undefined): AppType | null {
  if (!alias) return null;
  return ALIAS_TO_APP[alias.toLowerCase()] ?? null;
}

/**
 * Read a deep link from a query string ("?app=projects&item=overhear") or
 * URLSearchParams. Unknown apps give null; unknown or malformed items are
 * dropped, keeping the app.
 */
export function parseDeepLink(search: string | URLSearchParams): DeepLink | null {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  let appParam = params.get('app');
  // || not ??: an empty key ("item=&post=x") should fall through to the next.
  let itemParam = params.get('item') || params.get('post') || params.get('project') || params.get('game') || null;

  // The audit's form: ?open=projects/overhear
  const open = params.get('open');
  if (!appParam && open) {
    const [a, i] = open.split('/');
    appParam = a;
    itemParam = itemParam ?? (i || null);
  }

  const name = appParam?.toLowerCase() ?? '';
  if (OLD_GAME_APPS.includes(name)) {
    const slug = OLD_GAME_SLUGS[name];
    return slug ? { app: 'games', item: slug } : { app: 'games' };
  }

  const app = appFromAlias(appParam);
  if (!app) return null;
  let item = itemParam?.toLowerCase();
  if (app === 'games' && item) item = OLD_GAME_SLUGS[item] ?? item;
  if (item && SLUG.test(item) && appHasItems(app) && isKnownItem(app, item)) {
    return { app, item };
  }
  return { app };
}

/** The path and query for a deep link: "/?app=projects&item=overhear". */
export function buildDeepLink(link: DeepLink): string {
  const params = new URLSearchParams({ app: APP_ALIAS[link.app] });
  const key = ITEM_KEY[link.app];
  if (key && link.item) params.set(key, link.item);
  return `/?${params.toString()}`;
}

/** Two links point at the same thing. */
export function sameDeepLink(a: DeepLink | null, b: DeepLink | null): boolean {
  return (a?.app ?? null) === (b?.app ?? null) && (a?.item ?? null) === (b?.item ?? null);
}

// ---------------------------------------------------------------------------
// The plain static pages (the "twins")
// ---------------------------------------------------------------------------

const TWIN_ROOT: Partial<Record<AppType, string>> = {
  'about-me': '/about',
  projects: '/projects',
  resume: '/resume',
  writing: '/writing',
};

/** The plain page for a deep link, or null when the app has none. */
export function twinPathFor(link: DeepLink | null): string | null {
  if (!link) return null;
  const root = TWIN_ROOT[link.app];
  if (!root) return null;
  return link.item && appHasItems(link.app) ? `${root}/${link.item}` : root;
}

/** The deep link for a plain page's path ("/writing/x"), or null for other paths. */
export function deepLinkForPath(pathname: string): DeepLink | null {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts.length === 0 || parts.length > 2) return null;
  const app = (Object.entries(TWIN_ROOT) as [AppType, string][]).find(([, root]) => root === `/${parts[0]}`)?.[0];
  if (!app) return null;
  if (parts.length === 1) return { app };
  if (!appHasItems(app) || !isKnownItem(app, parts[1])) return { app };
  return { app, item: parts[1] };
}
