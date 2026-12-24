import { describe, it, expect } from 'vitest';
import { getSpotlightIndex, groupResults, searchSpotlight } from '@/lib/spotlightIndex';
import { SKILLS } from '@/data/skills';
import { projectMeta } from '@/data/projectMeta';
import { posts } from '@/data/posts';

const ids = (q: string) => searchSpotlight(q).map((r) => r.id);

describe('spotlight index', () => {
  it('holds every current skill, project and post', () => {
    const all = new Set(getSpotlightIndex().map((i) => i.id));
    for (const s of SKILLS) expect(all).toContain(`skill:${s.id}`);
    for (const key of Object.keys(projectMeta)) expect(all).toContain(`project:${key}`);
    for (const p of posts) expect(all).toContain(`writing:${p.slug}`);
  });

  it('has no duplicate ids', () => {
    const all = getSpotlightIndex().map((i) => i.id);
    expect(new Set(all).size).toBe(all.length);
  });

  it.each([
    ['terminal', 'app:terminal'],
    ['rag', 'skill:rag'],
    ['mcp', 'skill:mcp'],
    ['evals', 'skill:llmeval'],
    ['writing', 'app:writing'],
    ['blog', 'app:writing'],
    ['rerankers', 'writing:rerankers-code-search'],
    ['resume', 'app:resume'],
    ['projects', 'app:projects'],
    ['overhear', 'project:overhear'],
    ['python', 'skill:python'],
  ])('puts the right thing first for "%s"', (query, first) => {
    expect(ids(query)[0]).toBe(first);
  });

  it('opens the exact project and post, not just the app', () => {
    const [overhear] = searchSpotlight('overhear');
    expect(overhear.action).toEqual({ type: 'openProject', projectKey: 'overhear' });
    const [post] = searchSpotlight('rerankers');
    expect(post.action).toEqual({ type: 'openPost', slug: 'rerankers-code-search' });
  });

  it('opens every post in the Writing app, never the Browser', () => {
    const writing = getSpotlightIndex().filter((i) => i.category === 'writing');
    expect(writing).toHaveLength(posts.length);
    for (const item of writing) expect(item.action.type).toBe('openPost');
  });

  it('matches from the start of a word, so "rag" does not find "storage"', () => {
    for (const r of searchSpotlight('rag', 50)) {
      const text = [r.title, r.subtitle, ...(r.keywords ?? [])].join(' ');
      expect(text).toMatch(/\brag/i);
    }
  });

  it('finds nothing for a question, so Ask leads', () => {
    expect(searchSpotlight('what is your visa status')).toEqual([]);
    expect(searchSpotlight('   ')).toEqual([]);
    expect(searchSpotlight('?')).toEqual([]);
  });

  it('groups by category with the best match first', () => {
    const results = searchSpotlight('mcp');
    const groups = groupResults(results);
    expect(groups[0].items[0]).toBe(results[0]);
    expect(groups.flatMap((g) => g.items)).toHaveLength(results.length);
  });
});
