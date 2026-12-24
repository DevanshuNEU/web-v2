import type { Metadata } from 'next';
import { APP_ALIAS, parseDeepLink } from '@/lib/deepLink';
import { deepLinkMetadata } from '@/lib/deepLinkMetadata';
import { projectMeta, getAllProjectKeys } from '@/data/projectMeta';
import { posts } from '@/data/posts';
import { GAMES } from '@/components/apps/games/registry';

/**
 * Deep links (/?app=projects&item=saar) land here through a rewrite in
 * next.config.ts. The page is the desktop at "/"; only the metadata differs,
 * so a shared link previews the window it opens. The browser keeps the
 * /?app= URL, and the desktop reads it from there.
 */
export { default } from '../../../page';

type Params = { app: string; item?: string[] };

// An unknown item still renders the desktop, with the app's own metadata.
export const dynamicParams = true;

export function generateStaticParams(): Params[] {
  return [
    ...Object.values(APP_ALIAS).map(app => ({ app, item: [] })),
    ...getAllProjectKeys().map(key => ({ app: 'projects', item: [projectMeta[key].slug] })),
    ...posts.map(post => ({ app: 'writing', item: [post.slug] })),
    ...GAMES.map(game => ({ app: 'arcade', item: [game.slug] })),
  ];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { app, item } = await params;
  const query = new URLSearchParams({ app });
  if (item?.[0]) query.set('item', item[0]);
  return deepLinkMetadata(parseDeepLink(query));
}
