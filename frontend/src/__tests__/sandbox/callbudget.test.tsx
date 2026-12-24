// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CallBudgetSandbox from '@/components/sandbox/CallBudgetSandbox';
import { projectMeta } from '@/data/projectMeta';
import {
  data,
  cellCount,
  cellFills,
  headline,
  historyLevels,
  isLastLevel,
  levelAt,
  nextLevel,
  percentFewer,
  resultSentence,
  voteRow,
  voteSamples,
} from '@/lib/sandbox/callbudget';

const siteCopy = projectMeta.callbudget.story.join(' ');

describe('callbudget export', () => {
  it('has the 19-pharmacy pool, five history levels and three vote rows', () => {
    expect(data.pool.pharmacies).toHaveLength(19);
    expect(historyLevels()).toEqual([1, 3, 7, 15, 30]);
    expect(voteSamples()).toEqual([1, 3, 5]);
    expect(data.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(data.source.framing).toContain('simulated');
    expect(data.source.framing).toContain('call outcomes are synthetic');
  });

  it('ships no NPIs, phone numbers or emails', () => {
    const text = JSON.stringify(data);
    expect(text).not.toMatch(/\b\d{10}\b/);
    expect(text).not.toMatch(/@[a-z]/i);
    for (const p of data.pool.pharmacies) expect(Object.keys(p).sort()).toEqual(['name', 'zip']);
  });

  it('computes the site headline: 4.3 to 2.3 expected calls, 47% fewer', () => {
    expect(headline()).toEqual({ history: 15, shuffled: '4.3', ranker: '2.3', percentFewer: 47 });
    expect(siteCopy).toContain('from 4.3 to 2.3 (47%)');
    expect(siteCopy).toContain('19-pharmacy Boston pool');
  });

  it('keeps the shuffled baseline flat and shows the ranker losing with 1 past call', () => {
    const shuffled = new Set(data.ecf.levels.map((l) => l.shuffled));
    expect(shuffled.size).toBe(1);
    expect(percentFewer(levelAt(1))).toBeLessThan(0);
    expect(resultSentence(levelAt(1))).toContain('worse than a shuffled order');
    expect(resultSentence(levelAt(15))).toContain('47% fewer, simulated');
  });

  it('matches the site vote claims: 10% to 0% at 3 reads, 5 reads abstain 51% instead of 69%', () => {
    expect(Math.round(voteRow(1).falseInStockPct)).toBe(10);
    expect(voteRow(3).falseInStockPct).toBe(0);
    expect(voteRow(5).falseInStockPct).toBe(0);
    expect(Math.round(voteRow(5).abstainedPct)).toBe(51);
    expect(Math.round(voteRow(3).abstainedPct)).toBe(69);
    expect(data.votes.calls).toBe(data.votes.pharmacies * data.votes.trialsPerPharmacy);
    expect(siteCopy).toContain("false 'in stock' answers fell from 10% to 0% at 3 votes");
    expect(siteCopy).toContain('abstaining on 51% of calls instead of 69%');
  });

  it('steps through the levels and wraps', () => {
    expect(nextLevel(1)).toBe(3);
    expect(nextLevel(15)).toBe(30);
    expect(isLastLevel(30)).toBe(true);
    expect(nextLevel(30)).toBe(1);
  });

  it('fills call cells from the expected value', () => {
    expect(cellCount()).toBe(5);
    const fills = cellFills(2.25, 5);
    expect(fills).toEqual([1, 1, 0.25, 0, 0]);
    expect(fills.reduce((a, b) => a + b, 0)).toBeCloseTo(2.25);
  });
});

describe('CallBudgetSandbox', () => {
  it('opens on the headline level and steps with the run button', () => {
    render(<CallBudgetSandbox />);
    const result = screen.getByTestId('sandbox-callbudget-result');
    expect(result).toHaveTextContent('15 past calls per pharmacy');
    expect(result).toHaveTextContent('4.3');
    expect(result).toHaveTextContent('2.3');
    expect(result).toHaveTextContent('simulated');

    const options = screen.getAllByTestId('sandbox-callbudget-option');
    expect(options).toHaveLength(5);
    expect(options.find((o) => o.getAttribute('aria-pressed') === 'true')).toHaveTextContent('15');

    const run = screen.getByTestId('sandbox-callbudget-run');
    expect(run).toHaveTextContent('Add call history');
    fireEvent.click(run);
    expect(result).toHaveTextContent('30 past calls per pharmacy');
    expect(run).toHaveTextContent('Clear call history');
    fireEvent.click(run);
    expect(result).toHaveTextContent('1 past call per pharmacy');
    expect(result).toHaveTextContent('worse than a shuffled order');
  });

  it('switches the vote panel', () => {
    render(<CallBudgetSandbox />);
    const votes = screen.getAllByTestId('sandbox-callbudget-vote');
    fireEvent.click(votes[0]);
    expect(screen.getByText('10.2%')).toBeInTheDocument();
    expect(screen.getByText('unsafe')).toBeInTheDocument();
    fireEvent.click(votes[2]);
    expect(screen.getByText('51.3%')).toBeInTheDocument();
    expect(screen.getByText('safe')).toBeInTheDocument();
  });
});
