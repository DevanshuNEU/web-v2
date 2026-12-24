/**
 * Spotlight Search Index
 *
 * Builds a flat, searchable list of items from the site's current data:
 * the app registry, data/projectMeta, data/skills and data/posts. Desktop
 * Spotlight and the phone's App Library both read it.
 *
 * Categories:
 *   app      devOS apps (open a window)
 *   project  portfolio projects (open that project in the Projects app)
 *   skill    skills (open the Skills app)
 *   writing  each post (open that post in the Writing app)
 *   command  terminal commands (open Terminal and run it)
 */

import type { AppType } from '../../../shared/types';
import { appRegistry, getAppLabel } from './appRegistry';
import { projectMeta } from '@/data/projectMeta';
import { SKILLS, CAT_LABEL } from '@/data/skills';
import { getAllPosts } from '@/data/posts';
import { GAMES } from '@/components/apps/games/registry';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SpotlightCategory = 'app' | 'project' | 'skill' | 'writing' | 'command';

export interface SpotlightItem {
  id: string;
  category: SpotlightCategory;
  title: string;
  subtitle: string;
  /** What to do when the user selects this item */
  action: SpotlightAction;
  /** Extra words this item is found by (not shown in the UI) */
  keywords?: string[];
}

export type SpotlightAction =
  | { type: 'openApp';      appType: AppType }
  | { type: 'openTerminal'; command: string }
  | { type: 'openProject';  projectKey: string }
  | { type: 'openPost';     slug: string }
  | { type: 'openGame';     slug: string }
  | { type: 'openPage';     path: string };

// ---------------------------------------------------------------------------
// Index builders
// ---------------------------------------------------------------------------

/** Words visitors type for an app that its name and description do not contain. */
const APP_KEYWORDS: Partial<Record<AppType, string[]>> = {
  'writing': ['blog', 'posts', 'articles', 'essays'],
  'resume': ['cv', 'pdf', 'experience', 'education'],
  'contact': ['email', 'hire', 'message'],
  'github-activity': ['github', 'commits'],
  'games': ['games', 'play'],
  'display-options': ['settings', 'theme', 'wallpaper', 'dark mode', 'light mode'],
  'help': ['shortcuts', 'keyboard'],
  'changelog': ['version', 'releases'],
};

function buildAppItems(): SpotlightItem[] {
  return (Object.keys(appRegistry) as AppType[]).map(appType => {
    const label = getAppLabel(appType);
    return {
      id:       `app:${appType}`,
      category: 'app',
      title:    label.title,
      subtitle: label.description,
      action:   { type: 'openApp', appType },
      keywords: [appType, label.windowTitle, ...(APP_KEYWORDS[appType] ?? [])],
    };
  });
}

/** Words visitors type for a game that its name and line do not contain. */
const GAME_KEYWORDS: Record<string, string[]> = {
  'light-the-bridge': ['typing', 'type racer', 'typeracer', 'wpm', 'zakim'],
  'amber-line': ['snake', 'train'],
  'topping-out': ['tower', 'stack'],
};

/** Each game opens straight in the Arcade. The Arcade itself is app:games. */
function buildGameItems(): SpotlightItem[] {
  return GAMES.map((game): SpotlightItem => ({
    id:       `game:${game.slug}`,
    category: 'app',
    title:    game.title,
    subtitle: game.subtitle,
    action:   { type: 'openGame', slug: game.slug },
    keywords: ['arcade', 'game', ...(GAME_KEYWORDS[game.slug] ?? [])],
  }));
}

function buildProjectItems(): SpotlightItem[] {
  return Object.entries(projectMeta).map(([name, meta]) => ({
    id:       `project:${name}`,
    category: 'project',
    title:    meta.displayName,
    subtitle: meta.tagline,
    action:   { type: 'openProject', projectKey: name },
    keywords: [
      name,
      meta.slug,
      meta.category,
      ...(meta.extraTech ?? []),
      ...meta.achievements.flatMap(a => [a.metric, a.label]),
    ],
  }));
}

function buildSkillItems(): SpotlightItem[] {
  return SKILLS.map(skill => ({
    id:       `skill:${skill.id}`,
    category: 'skill',
    title:    skill.name,
    subtitle: skill.description,
    action:   { type: 'openApp', appType: 'skills-dashboard' },
    keywords: [skill.id, CAT_LABEL[skill.category]],
  }));
}

/** Each post opens in the Writing app. The app itself is app:writing. */
function buildWritingItems(): SpotlightItem[] {
  return getAllPosts().map((post): SpotlightItem => ({
    id:       `writing:${post.slug}`,
    category: 'writing',
    title:    post.title,
    subtitle: post.description,
    action:   { type: 'openPost', slug: post.slug },
    keywords: ['writing', 'blog', 'post', ...post.keywords],
  }));
}

function buildCommandItems(): SpotlightItem[] {
  // Curated list of the most useful/interesting terminal commands
  const commands: Array<{ cmd: string; description: string }> = [
    { cmd: 'help',           description: 'Show all available commands' },
    { cmd: 'about',          description: 'Who I am' },
    { cmd: 'projects',       description: 'List what I\'ve built' },
    { cmd: 'skills',         description: 'Technical skills overview' },
    { cmd: 'hire devanshu',  description: 'A very good idea' },
    { cmd: 'tour',           description: 'Start the recruiter tour' },
    { cmd: 'neofetch',       description: 'System info, devOS style' },
    { cmd: 'matrix',         description: 'Do the thing' },
    { cmd: 'secret',         description: '???' },
    { cmd: 'github',         description: 'GitHub stats and links' },
  ];

  return commands.map(({ cmd, description }) => ({
    id:       `cmd:${cmd}`,
    category: 'command',
    title:    cmd,
    subtitle: description,
    action:   { type: 'openTerminal', command: cmd },
    keywords: [],
  }));
}

// ---------------------------------------------------------------------------
// Full index (built once, reused on every search)
// ---------------------------------------------------------------------------

let _index: SpotlightItem[] | null = null;

export function getSpotlightIndex(): SpotlightItem[] {
  if (!_index) {
    _index = [
      ...buildAppItems(),
      ...buildGameItems(),
      ...buildProjectItems(),
      ...buildSkillItems(),
      ...buildWritingItems(),
      ...buildCommandItems(),
    ];
  }
  return _index;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

const wordsOf = (text: string): string[] => text.toLowerCase().match(/[a-z0-9+#.%]+/g) ?? [];

/** "evals" also looks for "eval", so it finds "LLM Evaluation". */
const singular = (term: string) => (term.length > 3 && term.endsWith('s') ? term.slice(0, -1) : term);

/** How well one typed word matches a list of words: exact, prefix, or not at all. */
function wordScore(term: string, words: string[], exact: number, prefix: number): number {
  if (words.includes(term)) return exact;
  const stem = singular(term);
  // Match from the start of a word, so "rag" does not find "storage".
  return words.some(w => w.startsWith(stem)) ? prefix : 0;
}

function scoreItem(item: SpotlightItem, q: string, terms: string[]): number {
  const title = item.title.toLowerCase();
  const titleWords = wordsOf(title);
  const subtitleWords = wordsOf(item.subtitle);
  const keywordWords = (item.keywords ?? []).flatMap(wordsOf);

  let total = 0;
  for (const term of terms) {
    const score = Math.max(
      wordScore(term, titleWords, 45, 35),
      wordScore(term, keywordWords, 20, 12),
      wordScore(term, subtitleWords, 15, 10),
      // Inside a name: "code" finds OpenCodeIntel.
      term.length >= 3 && title.includes(term) ? 25 : 0,
    );
    // Every typed word has to match, so a question falls through to Ask.
    if (score === 0) return 0;
    total += score;
  }

  const average = total / terms.length;
  if (title === q) return average + 100;
  if (title.startsWith(q)) return average + 30;
  return average;
}

/**
 * Search the index. Results come back best first, capped at maxPerCategory per
 * category, so the first result is the one Enter should open.
 */
export function searchSpotlight(query: string, maxPerCategory = 3): SpotlightItem[] {
  const q = query.toLowerCase().trim();
  const terms = wordsOf(q);
  if (!terms.length) return [];

  const matches = getSpotlightIndex()
    .map(item => ({ item, score: scoreItem(item, q, terms) }))
    .filter(s => s.score > 0)
    // A stable sort: ties keep index order (apps, projects, skills, writing, commands).
    .sort((a, b) => b.score - a.score);

  const counts = new Map<SpotlightCategory, number>();
  const results: SpotlightItem[] = [];
  for (const { item } of matches) {
    const count = counts.get(item.category) ?? 0;
    if (count >= maxPerCategory) continue;
    results.push(item);
    counts.set(item.category, count + 1);
  }
  return results;
}

/** Results by category, the category holding the best match first. */
export function groupResults(
  results: SpotlightItem[]
): Array<{ category: SpotlightCategory; items: SpotlightItem[] }> {
  const groups = new Map<SpotlightCategory, SpotlightItem[]>();
  for (const item of results) {
    const group = groups.get(item.category);
    if (group) group.push(item);
    else groups.set(item.category, [item]);
  }
  return [...groups].map(([category, items]) => ({ category, items }));
}
