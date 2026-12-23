/**
 * Posts for /writing. Metadata lives in data/posts.ts; each body is a markdown
 * file in src/content/writing/<slug>.md, read at build time, so the text can be
 * edited as plain prose. Only the subset in lib/markdown.ts renders: ##
 * headings, "- " lists, paragraphs, `inline code` and [links](https://...).
 *
 * Server only (node:fs). Client code imports data/posts.ts instead.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export * from './posts';

const CONTENT_DIR = join(process.cwd(), 'src/content/writing');

export function readPostBody(slug: string): string {
  return readFileSync(join(CONTENT_DIR, `${slug}.md`), 'utf8');
}
