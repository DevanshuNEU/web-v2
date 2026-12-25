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
 * The 94% also comes from my own eval of mostly function-name queries, and
 * the +8.4 points from a separate, smaller test (212 queries, 7 codebases).
 * Neither saved per-query results.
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

// Everything a visitor or DevAI can be told.
const everything = [
  ...claims,
  ...articles,
  ...strings(sandbox.source.framing),
  buildConciergeSystem(),
  DEVAI_TOOL_RULES,
];

describe('honest framing of the headline numbers', () => {
  it('the About captions say average, the set, and simulated', () => {
    expect(caption('OpenCodeIntel')).toBe('Average Hit@1, 665 queries, mostly function names');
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

  it('the 94% tiles keep average and the query count, the share image label too', () => {
    const tile = metric('opencodeintel', '94%');
    expect(tile.label).toMatch(/\b665\b/);
    expect(tile.detail).toMatch(/mostly function-name/);
  });

  it('every sentence that claims 94% says it is my own eval of mostly function-name queries', () => {
    const said = [...prose, ...articles, DEVAI_TOOL_RULES.split('Examples:')[1]]
      .flatMap(sentences)
      .filter((s) => /\b94%/.test(s));
    expect(said.length).toBeGreaterThan(5);
    for (const s of said) {
      expect(s, s).toMatch(/\bmy\b/i);
      expect(s, s).toMatch(/mostly.*function.name/i);
    }
  });

  it('the +8.4 never shares a sentence with the 665-query eval', () => {
    const said = everything.flatMap(sentences).filter((s) => /8\.4\b/.test(s));
    expect(said.length).toBeGreaterThan(2);
    for (const s of said) expect(s, s).not.toMatch(/\b665\b/);
  });

  it('the project story and resume give the +8.4 its own 212 queries and 7 codebases', () => {
    const said = prose.flatMap(sentences).filter((s) => /83\.7% to 92\.1%/.test(s));
    expect(said.length).toBe(2);
    for (const s of said) {
      expect(s, s).toMatch(/separate, smaller test/);
      expect(s, s).toMatch(/\b212 queries\b/);
      expect(s, s).toMatch(/\b7 codebases\b/);
    }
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
