/**
 * Title, description and preview card for a deep link (/?app=projects&item=saar).
 *
 * next.config.ts rewrites a deep link to app/open/[app]/[[...item]], which
 * renders the same desktop as "/" with this metadata. A link to a window that
 * has a plain twin page borrows that page's title, description and Open Graph
 * image and names the twin as canonical, so the desktop never competes with it
 * in search. Other windows get their app name and canonical "/".
 *
 * Server only: it reads the same data the twin pages do.
 */

import type { Metadata } from 'next';
import { fillMetadataSegment } from 'next/dist/lib/metadata/get-metadata-route';
import { twinPathFor, type DeepLink } from '@/lib/deepLink';
import { getProjectBySlug } from '@/data/projectMeta';
import { getPostBySlug } from '@/data/posts';
import { appLabels } from '@/data/copy';
import { gameBySlug } from '@/components/apps/games/registry';
import { SITE_PAGES, projectDescription } from '@/lib/seoContent';
import { PERSON_NAME } from '@/lib/site';

/** lib/og.ts OG_SIZE. Not imported: that module pulls in node:fs for its fonts. */
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

/**
 * The URL Next gives a twin's opengraph-image.tsx. The twins sit in the (site)
 * route group, and Next appends a short hash of the folder to image routes
 * under a group, so the path comes from Next's own helper.
 */
export function twinImageUrl(link: DeepLink): string | null {
  const twin = twinPathFor(link);
  if (!twin) return null;
  const root = twinPathFor({ app: link.app })!;
  return link.item
    ? fillMetadataSegment(`/(site)${root}/[slug]`, { slug: link.item }, 'opengraph-image')
    : fillMetadataSegment(`/(site)${root}`, {}, 'opengraph-image');
}

interface TwinCopy {
  title: string;
  description: string;
  ogTitle: string;
  type: 'website' | 'article';
}

/** The words the twin page uses for itself. */
function twinCopy(link: DeepLink, twin: string): TwinCopy | null {
  if (link.app === 'projects' && link.item) {
    const meta = getProjectBySlug(link.item)?.meta;
    if (!meta) return null;
    // Same rule as /projects/[slug]: the template appends the name.
    const withTagline = `${meta.displayName}: ${meta.tagline}`;
    return {
      title: withTagline.length <= 48 ? withTagline : meta.displayName,
      description: projectDescription(meta),
      ogTitle: `${meta.displayName}, by ${PERSON_NAME}`,
      type: 'article',
    };
  }
  if (link.app === 'writing' && link.item) {
    const post = getPostBySlug(link.item);
    if (!post) return null;
    return { title: post.card.title, description: post.description, ogTitle: post.title, type: 'article' };
  }
  const page = SITE_PAGES.find(p => p.path === twin);
  if (!page) return null;
  return { title: page.title, description: page.description, ogTitle: `${page.title} | ${PERSON_NAME}`, type: 'website' };
}

export function deepLinkMetadata(link: DeepLink | null): Metadata {
  if (!link) return { alternates: { canonical: '/' } };

  const twin = twinPathFor(link);
  const copy = twin ? twinCopy(link, twin) : null;
  const image = twin ? twinImageUrl(link) : null;

  if (!twin || !copy || !image) {
    const game = link.app === 'games' && link.item ? gameBySlug(link.item) : undefined;
    const label = game ? { title: game.title, description: game.subtitle } : appLabels[link.app];
    if (!label) return { alternates: { canonical: '/' } };
    return {
      title: label.title,
      description: label.description,
      alternates: { canonical: '/' },
      openGraph: { url: '/', title: `${label.title} | ${PERSON_NAME}`, description: label.description },
    };
  }

  const images = [{ url: image, width: OG_WIDTH, height: OG_HEIGHT, alt: copy.ogTitle }];
  return {
    title: copy.title,
    description: copy.description,
    alternates: { canonical: twin },
    openGraph: { type: copy.type, url: twin, title: copy.ogTitle, description: copy.description, images },
    twitter: { card: 'summary_large_image', title: copy.ogTitle, description: copy.description, images },
  };
}
