// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import axe from 'axe-core';
import OpenCodeIntelSandbox from '@/components/sandbox/OpenCodeIntelSandbox';
import {
  CONFIGS,
  type ConfigId,
  acrossConfigs,
  data,
  featuredQueries,
  headline,
  matchesExpected,
  oneDecimal,
  run,
  tally,
} from '@/lib/sandbox/opencodeintel';
import { projectMeta } from '@/data/projectMeta';

const byText = (t: string) => data.replay.queries.find((q) => q.text === t)!;

describe('OpenCodeIntel sandbox data', () => {
  it('ships all 21 Day 2 queries with every setup, from the pinned public commit', () => {
    expect(data.replay.queries).toHaveLength(21);
    expect(data.replay.queryCount).toBe(21);
    for (const q of data.replay.queries) {
      expect(Object.keys(q.results).sort()).toEqual(CONFIGS.map((c) => c.id).sort());
    }
    expect(data.source.repo).toBe('https://github.com/OpenCodeIntel/retrieval-research');
    expect(data.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(data.source.files.map((f) => f.path)).toEqual(expect.arrayContaining(CONFIGS.map((c) => c.file)));
  });

  it('offers 6 to 10 queries, including ones every setup missed and ones the web-text reranker broke', () => {
    const picks = featuredQueries();
    expect(picks.length).toBeGreaterThanOrEqual(6);
    expect(picks.length).toBeLessThanOrEqual(10);
    expect(picks.some((q) => CONFIGS.every((c) => !q.results[c.id].hit))).toBe(true);
    expect(picks.some((q) => q.results.fused.hit && !q.results.bge.hit)).toBe(true);
  });

  it('reproduces every saved Hit@1 with the runs’ own matching rule', () => {
    for (const q of data.replay.queries) {
      for (const c of CONFIGS) {
        expect(matchesExpected(q.results[c.id].top[0], q.expected)).toBe(q.results[c.id].hit);
      }
    }
  });

  it('counts each setup out of 21, matching the numbers in the results files', () => {
    const expected: Record<ConfigId, number> = { bm25: 10, code: 14, summary: 13, fused: 15, bge: 10 };
    for (const c of CONFIGS) expect(tally(c.id)).toEqual({ hits: expected[c.id], total: 21 });
    // BGE: 61.9% first stage (RESULTS.md) to 47.6% after reranking.
    expect(oneDecimal((data.replay.bgeFirstStage.hits / 21) * 100)).toBe('61.9');
    expect(oneDecimal((tally('bge').hits / 21) * 100)).toBe('47.6');
    // Voyage rerank-2 the same day: 76.2% to 66.7%, 2 better and 4 worse.
    const v = data.replay.voyage;
    expect([v.before, v.after, v.better, v.worse]).toEqual([16, 14, 2, 4]);
    expect(oneDecimal((v.before / 21) * 100)).toBe('76.2');
    expect(oneDecimal((v.after / 21) * 100)).toBe('66.7');
  });

  it('recomputes the site headline from the per-codebase tables', () => {
    const h = headline();
    const result = projectMeta.opencodeintel.achievements!.find((r) => r.label === data.source.framing.label)!;
    expect(result.metric).toBe(data.source.framing.headline);
    expect(result.detail).toBe(data.source.framing.detail);
    expect(`${Math.round(h.averageWithRerank)}%`).toBe('94%');
    expect(oneDecimal(h.averageWithRerank)).toBe('93.9');
    expect(Math.round(h.averageFusionOnly)).toBe(78);
    expect(h.codebases).toBe(14);
    expect(h.queries).toBe(665);
    expect(h.ablationRuns).toBe(98);
    expect(oneDecimal(h.ablationWithRerank)).toBe(String(data.headline.ablationLoggedAverages.withRerank));
    expect(oneDecimal(h.ablationWithoutRerank)).toBe(String(data.headline.ablationLoggedAverages.withoutRerank));
    expect(oneDecimal(h.ablationGain)).toBe('8.4');
  });

  it('builds a run outcome with ranks and expected marks', () => {
    const q = byText('listen for state changes');
    const fused = run(q.id, 'fused');
    expect(fused.hit).toBe(true);
    expect(fused.firstOnly).toBe(true);
    expect(fused.rows).toEqual([{ rank: 1, name: 'subscribe', expected: true }]);
    const bge = run(q.id, 'bge');
    expect(bge.hit).toBe(false);
    expect(bge.rows.map((r) => r.name)).toEqual(['listener', 'listeners', 'origSubscribe']);
    expect(bge.rows.map((r) => r.expected)).toEqual([false, false, true]);
    expect(q.voyage).toEqual({ kind: 'worse', before: 'subscribe', after: 'listener' });
    expect(acrossConfigs(q.id).map((r) => r.hit)).toEqual([false, true, true, true, false]);
  });

  it('explains the query no setup could answer', () => {
    expect(byText('clear persisted data').note).toMatch(/never indexed/);
  });
});

describe('OpenCodeIntelSandbox', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
      matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
    })));
  });

  it('runs a query and shows what came back, the verdict and the count', async () => {
    const { container } = render(<OpenCodeIntelSandbox />);
    const result = screen.getByTestId('sandbox-opencodeintel-result');
    expect(within(result).getByText('Pick a query and a setup, then run it.')).toBeInTheDocument();

    const options = screen.getAllByTestId('sandbox-opencodeintel-option');
    expect(options).toHaveLength(featuredQueries().length);
    fireEvent.click(screen.getByRole('button', { name: 'listen for state changes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reranker trained on web text' }));
    expect(screen.getByRole('button', { name: 'Reranker trained on web text' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('sandbox-opencodeintel-run'));

    expect(within(result).getByText('Missed.')).toBeInTheDocument();
    expect(within(result).getByText('10 of 21')).toBeInTheDocument();
    expect(within(result).getByText(/got 13 of 21 on its own/)).toBeInTheDocument();
    expect(within(result).getAllByText('origSubscribe').length).toBeGreaterThan(0);
    expect(within(result).getByText(/Worse\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All three, fused' }));
    expect(within(result).getByText('Pick a query and a setup, then run it.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('sandbox-opencodeintel-run'));
    expect(within(result).getByText('Found first.')).toBeInTheDocument();
    expect(within(result).getByText('15 of 21')).toBeInTheDocument();
    expect(within(result).getByText('This run saved only the first result.')).toBeInTheDocument();

    expect(container.textContent).not.toMatch(/[\u2013\u2014\u00b7]/);

    const report = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(report.violations.map((v) => v.id)).toEqual([]);
  }, 30000);
});
