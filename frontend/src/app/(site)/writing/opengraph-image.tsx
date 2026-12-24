import { renderOgCard, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og';
import { PERSON_NAME } from '@/lib/site';
import { getAllPosts } from '@/data/posts';

const SUBTITLE = 'Write-ups of real findings from my projects, mistakes included.';

// The three newest posts, in their short card form.
const latest = getAllPosts().slice(0, 3);

export const alt = `Writing by ${PERSON_NAME}: ${latest.map(p => p.title).join(' ')}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    kicker: 'writing',
    title: 'Writing',
    subtitle: SUBTITLE,
    items: latest.map(p => ({ title: p.card.title, detail: p.card.subtitle })),
  });
}
