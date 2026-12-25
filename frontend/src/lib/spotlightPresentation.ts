/**
 * Spotlight presentation maps, shared by the desktop command surface
 * (os/Spotlight.tsx) and the mobile one (mobile/MobileSpotlight.tsx).
 *
 * The index in `spotlightIndex.ts` carries the data; these maps carry how each
 * category reads in the editorial-mono command surface (label, action tag,
 * glyph) plus the curated idle "Jump to" set. Keeping them here means the two
 * surfaces can never drift out of sync.
 */

import type { AppType } from '../../../shared/types';
import type { SpotlightAction, SpotlightCategory } from './spotlightIndex';

export const CATEGORY_LABEL: Record<SpotlightCategory, string> = {
  app: 'Apps', project: 'Projects', skill: 'Skills', writing: 'Writing', command: 'Commands',
};

export const CATEGORY_TAG: Record<SpotlightCategory, string> = {
  app: 'Open', project: 'Open', skill: 'View', writing: 'Read', command: 'Run',
};

export const GLYPH: Record<SpotlightCategory, string> = {
  app: '▸', project: '▸', skill: '▸', writing: '▸', command: '›',
};

/**
 * The app whose tile leads a result row: the app itself, or the app the
 * result opens in. Pages (writing) return null and get a document glyph.
 */
export function leadingAppType(action: SpotlightAction): AppType | null {
  switch (action.type) {
    case 'openApp': return action.appType;
    case 'openProject': return 'projects';
    case 'openPost': return 'writing';
    case 'openGame': return 'games';
    case 'openTerminal': return 'terminal';
    case 'openPage': return null;
  }
}

/**
 * Curated idle suggestions, looked up from the live index by id. Recruiter
 * first: who he is, the work, the resume, how to reach him.
 */
export const SUGGESTED_IDS = [
  'app:about-me',
  'app:projects',
  'app:resume',
  'app:contact',
  'cmd:hire devanshu',
];
