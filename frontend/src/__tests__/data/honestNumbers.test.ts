import { describe, it, expect } from 'vitest';
import { results } from '@/data/aboutMe';
import { projectMeta } from '@/data/projectMeta';
import { RESUME } from '@/data/resume';
import { SKILLS } from '@/data/skills';

/**
 * The three headline numbers carry their caveat wherever the site quotes
 * them: the 94% is an average, the 23 of 23 comes from a small, mostly
 * synthetic set, and the 47% comes from a simulation. About, Projects,
 * Resume, Skills, Spotlight and DevAI all read these data files.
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
