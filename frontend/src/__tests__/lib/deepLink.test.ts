import { describe, it, expect } from 'vitest';
import {
  APP_ALIAS,
  appHasItems,
  buildDeepLink,
  deepLinkForPath,
  isKnownItem,
  parseDeepLink,
  projectKeyFromSlug,
  projectSlugFromKey,
  sameDeepLink,
  twinPathFor,
  type DeepLink,
} from '@/lib/deepLink';
import { projectMeta, getAllProjectKeys } from '@/data/projectMeta';
import { posts } from '@/data/posts';
import nextConfig, { DEEP_LINK_APPS } from '../../../next.config';
import type { AppType } from '../../../../shared/types';

const POST = posts[0].slug;

describe('parseDeepLink', () => {
  it('reads a short name and an item', () => {
    expect(parseDeepLink('?app=projects&item=overhear')).toEqual({ app: 'projects', item: 'overhear' });
  });

  it('reads every short name and every AppType name', () => {
    for (const [app, alias] of Object.entries(APP_ALIAS) as [AppType, string][]) {
      expect(parseDeepLink(`?app=${alias}`)).toEqual({ app });
      expect(parseDeepLink(`?app=${app}`)).toEqual({ app });
    }
  });

  it('ignores case in the app name and the item', () => {
    expect(parseDeepLink('?app=Arcade')).toEqual({ app: 'games' });
    expect(parseDeepLink('?app=projects&item=Saar')).toEqual({ app: 'projects', item: 'saar' });
  });

  it('takes post= and project= as the item', () => {
    expect(parseDeepLink(`?app=writing&post=${POST}`)).toEqual({ app: 'writing', item: POST });
    expect(parseDeepLink('?app=projects&project=saar')).toEqual({ app: 'projects', item: 'saar' });
  });

  it('skips an empty item key for the next one', () => {
    expect(parseDeepLink(`?app=writing&item=&post=${POST}`)).toEqual({ app: 'writing', item: POST });
  });

  it('reads the open= form', () => {
    expect(parseDeepLink('?open=projects/overhear')).toEqual({ app: 'projects', item: 'overhear' });
    expect(parseDeepLink('?open=arcade')).toEqual({ app: 'games' });
  });

  it('gives null for an unknown or missing app', () => {
    expect(parseDeepLink('?app=nope')).toBeNull();
    expect(parseDeepLink('?item=saar')).toBeNull();
    expect(parseDeepLink('')).toBeNull();
  });

  it('drops an unknown or malformed item and keeps the app', () => {
    expect(parseDeepLink('?app=projects&item=nope')).toEqual({ app: 'projects' });
    expect(parseDeepLink('?app=writing&post=../etc')).toEqual({ app: 'writing' });
    expect(parseDeepLink('?app=projects&item=-saar')).toEqual({ app: 'projects' });
  });

  it('drops an item on an app that has none', () => {
    expect(parseDeepLink('?app=arcade&item=saar')).toEqual({ app: 'games' });
  });

  it('takes URLSearchParams', () => {
    expect(parseDeepLink(new URLSearchParams({ app: 'about' }))).toEqual({ app: 'about-me' });
  });
});

describe('buildDeepLink', () => {
  it('uses the short name and the item key for the app', () => {
    expect(buildDeepLink({ app: 'projects', item: 'saar' })).toBe('/?app=projects&item=saar');
    expect(buildDeepLink({ app: 'writing', item: POST })).toBe(`/?app=writing&post=${POST}`);
    expect(buildDeepLink({ app: 'games' })).toBe('/?app=arcade');
    expect(buildDeepLink({ app: 'games', item: 'light-the-bridge' })).toBe('/?app=arcade&game=light-the-bridge');
    expect(buildDeepLink({ app: 'contact', item: 'x' })).toBe('/?app=contact');
  });

  it('round-trips through parseDeepLink', () => {
    const links: DeepLink[] = [
      ...(Object.keys(APP_ALIAS) as AppType[]).map(app => ({ app })),
      ...getAllProjectKeys().map(k => ({ app: 'projects' as const, item: projectMeta[k].slug })),
      ...posts.map(p => ({ app: 'writing' as const, item: p.slug })),
    ];
    for (const link of links) {
      expect(parseDeepLink(buildDeepLink(link).slice(1))).toEqual(link);
    }
  });
});

describe('items', () => {
  it('maps the public slug to the projectMeta key and back (saar is lco)', () => {
    expect(projectKeyFromSlug('saar')).toBe('lco');
    expect(projectSlugFromKey('lco')).toBe('saar');
    expect(projectKeyFromSlug('lco')).toBeNull();
    expect(projectSlugFromKey('no-such-repo')).toBeNull();
  });

  it('knows which apps have items and which items exist', () => {
    expect(appHasItems('projects')).toBe(true);
    expect(appHasItems('writing')).toBe(true);
    expect(appHasItems('games')).toBe(true);
    expect(appHasItems('contact')).toBe(false);
    expect(isKnownItem('projects', 'saar')).toBe(true);
    expect(isKnownItem('writing', POST)).toBe(true);
    expect(isKnownItem('writing', 'saar')).toBe(false);
  });

  it('compares links by app and item', () => {
    expect(sameDeepLink(null, null)).toBe(true);
    expect(sameDeepLink({ app: 'projects' }, { app: 'projects', item: undefined })).toBe(true);
    expect(sameDeepLink({ app: 'projects' }, { app: 'projects', item: 'saar' })).toBe(false);
    expect(sameDeepLink({ app: 'projects' }, null)).toBe(false);
  });
});

describe('twin pages', () => {
  it('maps a link to its plain page', () => {
    expect(twinPathFor({ app: 'about-me' })).toBe('/about');
    expect(twinPathFor({ app: 'projects', item: 'saar' })).toBe('/projects/saar');
    expect(twinPathFor({ app: 'writing', item: POST })).toBe(`/writing/${POST}`);
    expect(twinPathFor({ app: 'resume' })).toBe('/resume');
    expect(twinPathFor({ app: 'games' })).toBeNull();
    expect(twinPathFor(null)).toBeNull();
  });

  it('maps a plain page back to its link', () => {
    expect(deepLinkForPath('/about')).toEqual({ app: 'about-me' });
    expect(deepLinkForPath('/projects/saar')).toEqual({ app: 'projects', item: 'saar' });
    expect(deepLinkForPath('/projects/saar/')).toEqual({ app: 'projects', item: 'saar' });
    expect(deepLinkForPath(`/writing/${POST}`)).toEqual({ app: 'writing', item: POST });
    expect(deepLinkForPath('/projects/lco')).toEqual({ app: 'projects' });
    expect(deepLinkForPath('/')).toBeNull();
    expect(deepLinkForPath('/arcade')).toBeNull();
    expect(deepLinkForPath('/projects/saar/extra')).toBeNull();
  });

  it('round-trips every twin path', () => {
    for (const path of ['/about', '/resume', '/projects', '/writing', '/projects/saar', `/writing/${POST}`]) {
      expect(twinPathFor(deepLinkForPath(path))).toBe(path);
    }
  });
});

describe('the deep-link rewrite in next.config.ts', () => {
  it('names every short name and every AppType', () => {
    const names = [...Object.values(APP_ALIAS), ...Object.keys(APP_ALIAS)];
    expect(new Set(DEEP_LINK_APPS)).toEqual(new Set(names));
  });

  it('rewrites "/" with an app, and with an item under each key', async () => {
    const rewrites = await nextConfig.rewrites!();
    const before = (Array.isArray(rewrites) ? rewrites : rewrites.beforeFiles) ?? [];
    const appRule = before.find(r => r.has?.length === 1)!;
    expect(appRule).toMatchObject({ source: '/', destination: '/open/:app' });
    const appValue = new RegExp(`^${appRule.has![0].value}$`);
    for (const name of DEEP_LINK_APPS) expect(appValue.test(name)).toBe(true);
    expect(appValue.test('nope')).toBe(false);

    const itemRules = before.filter(r => r.has?.length === 2);
    expect(itemRules.map(r => r.has![1].key).sort()).toEqual(['game', 'item', 'post', 'project']);
    for (const rule of itemRules) {
      expect(rule.destination).toBe('/open/:app/:item');
      expect(new RegExp(`^${rule.has![1].value}$`).test('saar')).toBe(true);
    }
  });
});
