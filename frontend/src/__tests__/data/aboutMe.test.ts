import { describe, it, expect } from 'vitest';
import {
  identity,
  quickIntro,
  originStory,
  whatImAbout,
  funFacts,
  lookingFor,
  currentlyMastering,
  readingList,
  lifeItems,
  portfolioTechStack,
  contactLinks,
  displayUrl,
  mastheadSpecLine,
  oneLiner,
  building,
  buildingIntro,
  specs,
  results,
  nowBuilding,
} from '../../data/aboutMe';
import { projectMeta } from '../../data/projectMeta';

describe('identity', () => {
  it('has non-empty name', () => expect(identity.name.trim()).not.toBe(''));
  it('has non-empty title', () => expect(identity.title.trim()).not.toBe(''));
  it('has non-empty location', () => expect(identity.location.trim()).not.toBe(''));
  it('has non-empty availability', () => expect(identity.availability.trim()).not.toBe(''));
  it('has non-empty photo path', () => expect(identity.photo.trim()).not.toBe(''));
  it('photo path starts with /', () => expect(identity.photo).toMatch(/^\//));
});

describe('mastheadSpecLine', () => {
  it('has at least one cell', () => {
    expect(mastheadSpecLine.length).toBeGreaterThan(0);
  });

  it('all cells are non-empty', () => {
    for (const cell of mastheadSpecLine) {
      expect(cell.trim()).not.toBe('');
    }
  });

  it('all cells are unique', () => {
    expect(new Set(mastheadSpecLine).size).toBe(mastheadSpecLine.length);
  });

  it('spells project names out (no "OCI" abbreviation)', () => {
    expect(mastheadSpecLine.join(' ')).not.toMatch(/\bOCI\b/);
  });

  it('does not repeat the spec sheet values', () => {
    const specValues = new Set(specs.map(s => s.value));
    for (const cell of mastheadSpecLine) {
      expect(specValues.has(cell), `"${cell}" repeats a spec value`).toBe(false);
    }
  });
});

describe('masthead one-liner + chip', () => {
  it('one-liner signals identity from specifics (MCP / evals)', () => {
    expect(oneLiner).toMatch(/MCP/);
    expect(oneLiner).toMatch(/evals/);
  });

  it('chip has a short availability label', () => {
    expect(identity.availabilityShort.trim()).not.toBe('');
    expect(identity.availabilityShort.length).toBeLessThan(identity.availability.length);
  });
});

describe('now building and the job search', () => {
  it('points at a real project', () => {
    expect(projectMeta[nowBuilding.project]).toBeDefined();
    expect(projectMeta[nowBuilding.project].displayName).toBe('Overhear');
  });

  it('keeps the job search in the status line, not the now-building line', () => {
    expect(identity.availabilityShort).toMatch(/^Looking for /);
    expect(identity.availability).toMatch(/^Looking for /);
    expect(nowBuilding.text).not.toMatch(/job|role|hiring|looking/i);
  });

  it('has no em or en dashes', () => {
    expect(`${identity.availabilityShort}${identity.availability}${nowBuilding.text}`).not.toMatch(/[–—]/);
  });
});

describe('masthead copy', () => {
  it('one-liner drops the "actually works" filler', () => {
    expect(oneLiner).not.toMatch(/actually works/i);
  });

  it('role line has no middle dot (rendered joined with a comma)', () => {
    expect(mastheadSpecLine.join(', ')).not.toMatch(/\u00B7/);
  });
});

describe('results (the three numbers under the About masthead)', () => {
  it('has exactly three results', () => {
    expect(results).toHaveLength(3);
  });

  it.each(results)('$figure for $project comes from projectMeta.ts', (r) => {
    const meta = projectMeta[r.source];
    expect(meta, `no projectMeta entry "${r.source}"`).toBeDefined();
    expect(meta.displayName).toBe(r.project);
    // The figure must appear in that project's own measured text (an
    // achievement metric or the story), never be invented or rounded here.
    const measured = [
      ...meta.achievements.map(a => a.metric),
      ...meta.story,
    ].join(' ');
    expect(measured).toContain(r.figure);
    // Every number in the caption must be in that project's text too.
    const corpus = [
      ...meta.achievements.flatMap(a => [a.metric, a.label, a.detail]),
      ...meta.story,
    ].join(' ');
    for (const n of r.caption.match(/\d+(?:\.\d+)?/g) ?? []) {
      expect(corpus, `caption number ${n}`).toContain(n);
    }
  });

  it('a simulated result says so in its caption', () => {
    for (const r of results) {
      const a = projectMeta[r.source].achievements.find(x => x.metric === r.figure);
      if (a && /simulated/i.test(a.label)) expect(r.caption).toMatch(/simulated/i);
    }
  });
});

describe('building', () => {
  it('describes each shipped project exactly once', () => {
    const names = building.map(b => b.name);
    for (const project of ['OpenCodeIntel', 'Overhear', 'CallBudget', 'Saar']) {
      expect(names.filter(n => n === project)).toHaveLength(1);
    }
  });

  it('every entry and intro paragraph is non-empty', () => {
    for (const item of building) expect(item.text.trim(), item.name).not.toBe('');
    for (const para of buildingIntro) expect(para.trim()).not.toBe('');
  });
});

describe('specs', () => {
  it('has at least one item', () => {
    expect(specs.length).toBeGreaterThan(0);
  });

  it('every item has non-empty key and value', () => {
    for (const item of specs) {
      expect(item.key.trim(),   `key empty`).not.toBe('');
      expect(item.value.trim(), `value empty for "${item.key}"`).not.toBe('');
    }
  });

  it('all spec keys are unique', () => {
    const keys = specs.map(s => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('persona guard: no student / seeking / visa framing in visitor copy', () => {
  // Every source string that renders into the masthead, availability chip, or
  // the spec sheet. Identity must leak from specifics, never role labels.
  const FORBIDDEN = /student|pursuing|seeking|graduat|visa|sponsor|F-?1\b|\bOPT\b/i;

  const visitorStrings: string[] = [
    identity.name,
    identity.title,
    identity.location,
    identity.availability,
    ...mastheadSpecLine,
    ...specs.flatMap(s => [s.key, s.value]),
    oneLiner,
    ...results.flatMap(r => [r.figure, r.project, r.caption]),
  ];

  it.each(visitorStrings)('"%s" is persona-clean', (s) => {
    expect(s).not.toMatch(FORBIDDEN);
  });

  it('identity does not expose graduation / degree / university fields', () => {
    expect(Object.keys(identity)).not.toContain('graduation');
    expect(Object.keys(identity)).not.toContain('degree');
    expect(Object.keys(identity)).not.toContain('university');
    expect(Object.keys(identity)).not.toContain('school');
  });
});

describe('quickIntro', () => {
  it('has at least one paragraph', () => {
    expect(quickIntro.length).toBeGreaterThan(0);
  });

  it('all paragraphs are non-empty', () => {
    for (const para of quickIntro) {
      expect(para.trim()).not.toBe('');
    }
  });
});

describe('originStory', () => {
  it('has exactly 4 cards', () => {
    expect(originStory.length).toBe(4);
  });

  it('every card has non-empty iconName, title, and text', () => {
    for (const card of originStory) {
      expect(card.iconName.trim(), `iconName empty for "${card.title}"`).not.toBe('');
      expect(card.title.trim(),    `title empty`).not.toBe('');
      expect(card.text.trim(),     `text empty for "${card.title}"`).not.toBe('');
    }
  });

  it('all card titles are unique', () => {
    const titles = originStory.map(c => c.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});

describe('whatImAbout', () => {
  it('has at least 2 paragraphs', () => {
    expect(whatImAbout.length).toBeGreaterThanOrEqual(2);
  });

  it('all paragraphs are non-empty', () => {
    for (const para of whatImAbout) {
      expect(para.trim()).not.toBe('');
    }
  });
});

describe('funFacts', () => {
  it('has exactly 3 fun facts', () => {
    expect(funFacts.length).toBe(3);
  });

  it('every fact has non-empty iconName, label, and value', () => {
    for (const fact of funFacts) {
      expect(fact.iconName.trim(), `iconName empty for "${fact.label}"`).not.toBe('');
      expect(fact.label.trim(),    `label empty`).not.toBe('');
      expect(fact.value.trim(),    `value empty for "${fact.label}"`).not.toBe('');
    }
  });
});

describe('lookingFor', () => {
  it('has at least 2 items', () => {
    expect(lookingFor.length).toBeGreaterThanOrEqual(2);
  });

  it('all items are non-empty strings', () => {
    for (const item of lookingFor) {
      expect(item.trim()).not.toBe('');
    }
  });

  it('drops the paycheck line', () => {
    expect(lookingFor.join(' ')).not.toMatch(/paycheck/i);
  });
});

describe('currentlyMastering', () => {
  it('has at least one item', () => {
    expect(currentlyMastering.length).toBeGreaterThan(0);
  });

  it('every item has non-empty name and detail', () => {
    for (const item of currentlyMastering) {
      expect(item.name.trim(),   `name empty`).not.toBe('');
      expect(item.detail.trim(), `detail empty for "${item.name}"`).not.toBe('');
    }
  });
});

describe('readingList', () => {
  it('has at least one item', () => {
    expect(readingList.length).toBeGreaterThan(0);
  });

  it('all items are non-empty', () => {
    for (const item of readingList) {
      expect(item.trim()).not.toBe('');
    }
  });
});

describe('lifeItems', () => {
  it('has at least 2 items', () => {
    expect(lifeItems.length).toBeGreaterThanOrEqual(2);
  });

  it('every item has non-empty iconName, title, and detail', () => {
    for (const item of lifeItems) {
      expect(item.iconName.trim(), `iconName empty for "${item.title}"`).not.toBe('');
      expect(item.title.trim(),    `title empty`).not.toBe('');
      expect(item.detail.trim(),   `detail empty for "${item.title}"`).not.toBe('');
    }
  });
});

describe('portfolioTechStack', () => {
  it('has at least one item', () => {
    expect(portfolioTechStack.length).toBeGreaterThan(0);
  });

  it('all items are non-empty', () => {
    for (const tech of portfolioTechStack) {
      expect(tech.trim()).not.toBe('');
    }
  });
});

describe('contactLinks', () => {
  it('email is a valid email address', () => {
    expect(contactLinks.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  });

  it('linkedin is a non-empty URL', () => {
    expect(contactLinks.linkedin.trim()).not.toBe('');
    expect(contactLinks.linkedin).toMatch(/^https?:\/\//);
  });

  it('github is a non-empty URL', () => {
    expect(contactLinks.github.trim()).not.toBe('');
    expect(contactLinks.github).toMatch(/^https?:\/\//);
  });
});

describe('displayUrl', () => {
  it('strips protocol, www and trailing slash for link text', () => {
    expect(displayUrl('https://www.linkedin.com/in/devanshuchicholikar/')).toBe('linkedin.com/in/devanshuchicholikar');
    expect(displayUrl('https://github.com/DevanshuNEU')).toBe('github.com/DevanshuNEU');
  });
});

describe('Cross-file consistency: aboutMe → portfolio.json', () => {
  it('identity.name matches portfolio.json', async () => {
    const portfolio = await import('../../data/portfolio.json');
    expect(identity.name).toBe(portfolio.personalInfo.name);
  });

  it('identity.location matches portfolio.json', async () => {
    const portfolio = await import('../../data/portfolio.json');
    expect(identity.location).toBe(portfolio.personalInfo.location);
  });

  it('contactLinks.email matches portfolio.json', async () => {
    const portfolio = await import('../../data/portfolio.json');
    expect(contactLinks.email).toBe(portfolio.personalInfo.email);
  });
});
