import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { results } from '@/data/aboutMe';
import { projectMeta } from '@/data/projectMeta';
import { RESUME } from '@/data/resume';
import { SKILLS } from '@/data/skills';
import sandbox from '@/data/sandbox/opencodeintel.json';
import { buildConciergeSystem } from '@/lib/conciergeContext';
import { DEVAI_TOOL_RULES } from '@/lib/devaiActions';

/**
 * The three headline numbers carry their caveat wherever the site quotes
 * them: the 94% is an average, the 23 of 23 comes from a small, mostly
 * synthetic set, and the 47% comes from a simulation. About, Projects,
 * Resume, Skills, Spotlight and DevAI all read these data files.
 *
 * The +8.4 points comes from a separate ablation, never the 665-query eval.
 * The short spots (resume, home figure, skills) stop there. The project
 * story, the article and the sandbox also say the 94% queries are mostly
 * built from function names. Neither number saved per-query results.
 */

const caption = (project: string) => results.find((r) => r.project === project)!.caption;
const metric = (key: string, m: string) => projectMeta[key].achievements.find((a) => a.metric === m)!;
/** Every string in the data, recursively. */
function strings(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === 'object') return Object.values(v).flatMap(strings);
  return [];
}

// An achievement's metric, label and detail read as one claim on screen.
const claims = [
  ...Object.values(projectMeta).flatMap((p) => p.achievements.map((a) => `${a.metric} ${a.label}, ${a.detail}`)),
  ...results.map((r) => `${r.figure} ${r.caption}`),
  ...strings({ story: Object.values(projectMeta).map((p) => p.story), RESUME, SKILLS }),
];

/** Every sentence or clause that quotes a figure. */
function quotes(pattern: RegExp): string[] {
  return claims.flatMap((c) => c.split(/(?<=[.;])\s/)).filter((s) => pattern.test(s));
}

const sentences = (text: string) => text.split(/(?<=[.;?!])\s+|\n+/);

// Full sentences, as opposed to the stat tiles and captions above.
const prose = strings({ story: Object.values(projectMeta).map((p) => p.story), RESUME, SKILLS });

const writingDir = join(process.cwd(), 'src/content/writing');
const articles = readdirSync(writingDir).map((f) => readFileSync(join(writingDir, f), 'utf8'));

// The sandbox's own words, as one run of text: comments out, JSX wraps joined.
const sandboxCopy = readFileSync(join(process.cwd(), 'src/components/sandbox/OpenCodeIntelSandbox.tsx'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\{' '\}/g, ' ')
  .replace(/&rsquo;/g, "'")
  .replace(/\s+/g, ' ');

// Everything a visitor or DevAI can be told.
const everything = [
  ...claims,
  ...articles,
  sandboxCopy,
  ...strings(sandbox.source.framing),
  buildConciergeSystem(),
  DEVAI_TOOL_RULES,
];

describe('honest framing of the headline numbers', () => {
  it('the About captions say average, the set, and simulated', () => {
    expect(caption('OpenCodeIntel')).toBe('Average Hit@1, 665 queries');
    expect(caption('Overhear')).toMatch(/39 mostly synthetic calls/);
    expect(caption('CallBudget')).toMatch(/simulated/);
  });

  it('the Projects stat tiles carry the same caveats', () => {
    expect(metric('opencodeintel', '94%').label).toMatch(/^Average Hit@1/);
    expect(metric('overhear', '23/23').detail).toMatch(/39 calls, mostly synthetic/);
    expect(metric('callbudget', '47%').label).toMatch(/simulated/);
  });

  it('every 94% Hit@1 says average', () => {
    expect(quotes(/94%/).length).toBeGreaterThan(3);
    for (const q of quotes(/94%/)) expect(q, q).toMatch(/averag/i);
  });

  it('the 94% tile label keeps the query count, for the share image', () => {
    expect(metric('opencodeintel', '94%').label).toMatch(/\b665\b/);
  });

  it('the project story says once that the queries are mostly function names', () => {
    const story = projectMeta.opencodeintel.story.join(' ');
    expect(story.match(/function.name/gi)).toHaveLength(1);
    const claim = sentences(story).find((s) => /\b94%/.test(s))!;
    expect(claim).toMatch(/\bmy own\b/);
    expect(claim).toMatch(/mostly built from function names/);
  });

  it('the article and the sandbox say it too', () => {
    const said = articles.flatMap(sentences).filter((s) => /\b94%/.test(s));
    expect(said.length).toBeGreaterThan(1);
    for (const s of said) {
      expect(s, s).toMatch(/\bmy own\b/i);
      expect(s, s).toMatch(/mostly.*function.name/i);
    }
    expect(sandboxCopy).toMatch(/My 94% comes from a bigger eval of my own, mostly function-name queries/);
    expect(sandboxCopy).toMatch(/Most of these queries are generated from function names/);
  });

  it('the +8.4 never shares a sentence with the 665-query eval', () => {
    const said = everything.flatMap(sentences).filter((s) => /8\.4\b/.test(s));
    expect(said.length).toBeGreaterThan(2);
    for (const s of said) expect(s, s).not.toMatch(/\b665\b/);
  });

  it('the project story and resume call the +8.4 a separate ablation', () => {
    const said = prose.flatMap(sentences).filter((s) => /8\.4\b/.test(s));
    expect(said.length).toBe(2);
    for (const s of said) expect(s, s).toMatch(/separate ablation/i);
  });

  it('the article and the sandbox give that ablation its 212 queries', () => {
    expect(articles.join(' ')).toMatch(/separate, smaller test[\s\S]*212 queries/);
    expect(sandboxCopy).toMatch(/separate, smaller test/);
    expect(sandboxCopy).toMatch(/ablationShape\.queries\} queries/);
  });

  it('212 is the sum of the query sets in that test', () => {
    const { ablation, scoreboard, ablationShape } = sandbox.headline;
    const total = ablation.reduce(
      (n, r) => n + (r.queries === 'plain-English' ? 20 : scoreboard.find((s) => s.codebase === r.codebase)!.queries),
      0,
    );
    expect(total).toBe(ablationShape.queries);
    expect(total).toBe(212);
  });

  it('a run count never stands in for a sample size', () => {
    for (const s of everything) expect(s).not.toMatch(/98[- ]runs?\b/i);
  });

  it('never claims raw results exist', () => {
    for (const s of everything) expect(s).not.toMatch(/raw results?/i);
  });

  it('every 23 of 23 names the 39-call, mostly synthetic set', () => {
    expect(quotes(/23 of 23|23\/23/).length).toBeGreaterThan(2);
    for (const q of quotes(/23 of 23|23\/23/)) {
      expect(q, q).toMatch(/\b39\b/);
      expect(q, q).toMatch(/synthetic/i);
    }
  });

  it('every 47% says it is simulated', () => {
    expect(quotes(/\b47%/).length).toBeGreaterThan(3);
    for (const q of quotes(/\b47%/)) expect(q, q).toMatch(/simulat/i);
  });
});
