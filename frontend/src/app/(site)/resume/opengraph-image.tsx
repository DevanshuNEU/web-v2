import { renderOgCard, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og';
import { PERSON_NAME } from '@/lib/site';
import { RESUME } from '@/data/resume';

const SUBTITLE = 'Experience, projects, education and skills. The PDF is one click away.';

// Two most recent roles, then the degree. A role's first clause is the title
// ("Graduate Teaching Assistant"); the rest names the course or the product.
const rows = [
  ...RESUME.experience.slice(0, 2).map(e => ({ title: e.role.split(',')[0], detail: `${e.company}, ${e.period}` })),
  ...RESUME.education.slice(0, 1).map(e => ({ title: e.degree, detail: `${e.institution}, ${e.period}` })),
];

export const alt = `Resume of ${PERSON_NAME}: ${rows.map(r => `${r.title}, ${r.detail}`).join('; ')}.`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    kicker: 'resume',
    title: 'Resume',
    subtitle: SUBTITLE,
    items: rows,
  });
}
