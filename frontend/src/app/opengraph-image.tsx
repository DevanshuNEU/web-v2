import { renderOgCard, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og';
import { PERSON_NAME, ROLE_LINE } from '@/lib/site';
import { results } from '@/data/aboutMe';

// The About window as a first-time visitor sees it: the name, the role and
// the three measured results with their caveats, word for word from data.
export const alt = `${PERSON_NAME}, ${ROLE_LINE} in Boston, MA. ${results
  .map(r => `${r.project}: ${r.figure}, ${r.caption}.`)
  .join(' ')}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    windowTitle: 'About Me',
    title: PERSON_NAME,
    subtitle: `${ROLE_LINE}, Boston, MA`,
    stats: results.map(r => ({ metric: r.figure, label: r.project, note: r.caption })),
  });
}
