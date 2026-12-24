import { renderOgCard, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og';
import { PERSON_NAME, ROLE_LINE } from '@/lib/site';

const SUBTITLE = 'How I got here, what I build, and the opinions I will argue about.';

export const alt = `About ${PERSON_NAME}, ${ROLE_LINE} in Boston, MA: ${SUBTITLE}`;
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

// No list here: the byline with the portrait fills the window.
export default function Image() {
  return renderOgCard({
    kicker: 'about',
    windowTitle: 'About Me',
    title: 'About',
    subtitle: SUBTITLE,
  });
}
