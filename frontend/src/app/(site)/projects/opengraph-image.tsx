import { renderOgCard, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og';
import { PERSON_NAME } from '@/lib/site';
import { results } from '@/data/aboutMe';

const SUBTITLE = 'What I shipped, with the numbers and the caveats.';

export const alt = `Projects by ${PERSON_NAME}. ${results
  .map(r => `${r.project}: ${r.figure}, ${r.caption}.`)
  .join(' ')}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    kicker: 'projects',
    title: 'Projects',
    subtitle: SUBTITLE,
    stats: results.map(r => ({ metric: r.figure, label: r.project, note: r.caption })),
  });
}
