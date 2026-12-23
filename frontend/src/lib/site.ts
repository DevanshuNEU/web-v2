/**
 * Site identity for SEO surfaces: metadata, sitemap, robots, llms.txt, OG
 * images and the server-rendered pages. One place for the canonical origin so
 * nothing ships the bare domain by accident (the bare domain redirects to www).
 */

export const SITE_URL = 'https://www.devanshuchicholikar.com';
export const SITE_NAME = 'Devanshu Chicholikar';
export const PERSON_NAME = 'Devanshu Chicholikar';
/** The one wording of the role: About, the phone, link previews and search all show it. */
export const ROLE_LINE = 'Software + AI Engineer';

export const HOME_TITLE = `${PERSON_NAME} | ${ROLE_LINE}`;

export const SITE_DESCRIPTION =
  `${ROLE_LINE} in Boston, MA. Ships AI to production end to end: MCP servers, RAG, LLM-as-a-judge evals and voice agents. Built OpenCodeIntel, a code-search platform for AI coding agents, and Overhear, a QA analyst for voice agents.`;

/**
 * Last time the content behind the pages changed. Sitemap lastmod reads this,
 * so bump it whenever data/ changes in a way a reader would notice. Search
 * engines stop trusting lastmod that moves on every build.
 */
export const CONTENT_UPDATED = '2026-12-23';

/**
 * YYYY-MM-DD content date as a full ISO 8601 datetime for JSON-LD. Search
 * Console flagged the date-only form as "Invalid datetime value for
 * 'dateModified'" (2026-10-11). Noon UTC keeps the same calendar day in every
 * US timezone. Sitemap lastmod and visible dates stay plain dates.
 */
export function isoDateTime(date: string): string {
  return `${date}T12:00:00Z`;
}

/** Absolute URL on the canonical origin, for sitemap, OG and JSON-LD. */
export function absoluteUrl(path = '/'): string {
  if (path === '/' || path === '') return SITE_URL;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * IndexNow key (Bing, Yandex, Seznam, Naver). Public by design: the protocol
 * proves ownership by serving it at /<key>.txt (public/21df0414fc3ef7991eb651f5819eee5b.txt).
 * scripts/indexnow.mjs carries the same value; a test keeps them in sync.
 */
export const INDEXNOW_KEY = '21df0414fc3ef7991eb651f5819eee5b';
