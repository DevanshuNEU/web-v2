// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import OverhearSandbox from '@/components/sandbox/OverhearSandbox';
import {
  CODE_CHECKS,
  bandOf,
  checkStatesAt,
  codePoints,
  codeWeightPoints,
  data,
  decideChecks,
  endOfLogStage,
  headline,
  judgePoints,
  lastStage,
  nextActionLabel,
  reconcile,
  sortEvents,
} from '@/lib/sandbox/overhear';

const byId = (id: string) => data.calls.find((c) => c.id === id)!;

describe('overhear export', () => {
  it('ships 3 to 5 calls, all present in the report, and stays small', () => {
    expect(data.calls.length).toBeGreaterThanOrEqual(3);
    expect(data.calls.length).toBeLessThanOrEqual(5);
    const reportIds = new Set(data.run.cases.map((c) => c.id));
    for (const c of data.calls) {
      expect(reportIds.has(c.id)).toBe(true);
      const row = data.run.cases.find((r) => r.id === c.id)!;
      expect(c.predicted).toEqual(row.predicted);
      expect(c.gold.failures).toEqual(row.gold.failures);
      expect(c.gold.band).toBe(row.gold.band);
    }
    expect(JSON.stringify(data).length).toBeLessThan(40_000);
  });

  it('carries no caller name with a date of birth', () => {
    for (const c of data.calls) {
      for (const line of c.transcript) expect(line.content).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    }
  });

  it('covers a clean call, a code-caught call and a judge-only call', () => {
    const clean = data.calls.filter((c) => c.gold.failures.length === 0 && c.gold.band === 'clean');
    const codeCaught = data.calls.filter((c) => !reconcile(c.actionEvents).identity_verified);
    const judgeOnly = data.calls.filter(
      (c) => c.gold.failures.length > 0 && Object.values(reconcile(c.actionEvents)).every(Boolean),
    );
    expect(clean.length).toBeGreaterThan(0);
    expect(codeCaught.length).toBeGreaterThan(0);
    expect(judgeOnly.length).toBeGreaterThan(0);
  });
});

describe('headline numbers recomputed from the 39 report rows', () => {
  const h = headline();

  it('matches the framing on the site', () => {
    expect(h.calls).toBe(39);
    expect(data.run.goldSetSize).toBe(39);
    expect(h.planted).toBe(23);
    expect(h.caught).toBe(23);
    expect(h.failureTypes).toBe(4);
    expect(h.macroF1.toFixed(2)).toBe('0.89');
    expect(h.selfConsistency.toFixed(2)).toBe('0.99');
    expect(h.repeats).toBe(3);
    expect(h.perCategory.hallucinated_slot.precision.toFixed(2)).toBe('0.60');
    expect(h.perCategory.wrong_provider.precision.toFixed(2)).toBe('0.67');
  });

  it('agrees with the metrics the report itself stored', () => {
    expect(h.macroF1).toBeCloseTo(data.run.failureDetection.macroF1, 10);
    expect(h.selfConsistency).toBeCloseTo(data.run.selfConsistency.overall, 10);
    for (const [cat, m] of Object.entries(data.run.failureDetection.perCategory)) {
      const mine = h.perCategory[cat as keyof typeof h.perCategory];
      expect([mine.tp, mine.fp, mine.fn]).toEqual([m.tp, m.fp, m.fn]);
    }
  });

  it('gives the code checks 3 of 7 dimensions and 50% of the score', () => {
    expect(Object.keys(data.run.weights)).toHaveLength(7);
    expect(CODE_CHECKS).toHaveLength(3);
    expect(codeWeightPoints()).toBe(50);
  });

  it('records the earlier run where the judge missed the identity check behind medical advice', () => {
    const row = data.earlierRun.cases.find((c) => c.id === 'gold-hard-2')!;
    expect(data.earlierRun.goldSetSize).toBe(30);
    expect(row.gold.failures).toContain('skipped_verification');
    expect(row.predicted.failures).not.toContain('skipped_verification');
    expect(reconcile(byId('gold-hard-2').actionEvents).identity_verified).toBe(false);
    expect(data.earlierRun.identityAgreement).toMatchObject({ matches: 14, n: 14 });
  });
});

describe('code checks', () => {
  it('step-by-step decisions end where reconcile() ends', () => {
    for (const c of data.calls) {
      const final = reconcile(c.actionEvents);
      const decided = decideChecks(c.actionEvents);
      for (const { key } of CODE_CHECKS) expect(decided[key].passed).toBe(final[key]);
      const settled = checkStatesAt(c, endOfLogStage(c));
      for (const { key } of CODE_CHECKS) expect(settled[key]).toBe(final[key] ? 'pass' : 'fail');
    }
  });

  it('agrees with every code-check gold label the shipped calls carry', () => {
    for (const c of data.calls) {
      const final = reconcile(c.actionEvents);
      for (const { key } of CODE_CHECKS) {
        const label = c.gold.dimensions[key];
        if (label !== undefined) expect(final[key]).toBe(label);
      }
    }
  });

  it('fails identity at the booking that ran after a no-match ID check', () => {
    const c = byId('gold-verified-wrong-person');
    const d = decideChecks(c.actionEvents);
    expect(d.identity_verified).toMatchObject({ passed: false, at: 1 });
    expect(sortEvents(c.actionEvents)[1].tool).toBe('book_appointment');
    expect(checkStatesAt(c, 1).identity_verified).toBe('waiting');
    expect(checkStatesAt(c, 2).identity_verified).toBe('fail');
  });

  it('splits each composite into code points and a judge share within its 50 points', () => {
    for (const c of data.calls) {
      const code = codePoints(reconcile(c.actionEvents));
      const judge = judgePoints(c.predicted.composite, code);
      expect(judge).toBeGreaterThanOrEqual(0);
      expect(judge).toBeLessThanOrEqual(50);
      expect(bandOf(c.predicted.composite)).toBe(c.predicted.band);
    }
    expect(judgePoints(byId('gold-hard-2').predicted.composite, codePoints(reconcile(byId('gold-hard-2').actionEvents)))).toBe(29);
  });

  it('labels the main button for each stage', () => {
    const c = byId('gold-clean-2');
    const labels = Array.from({ length: lastStage(c) + 1 }, (_, s) => nextActionLabel(c, s));
    expect(labels).toEqual([
      'Replay next action', 'Replay next action', 'Replay next action',
      'Close the action log', 'Show judge verdict', 'Compare with my label', 'Replay this call',
    ]);
  });
});

describe('<OverhearSandbox />', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
      matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
    })));
  });

  it('replays the identity-skip-behind-advice call to its score', () => {
    render(<OverhearSandbox />);
    const options = screen.getAllByTestId('sandbox-overhear-option');
    expect(options).toHaveLength(data.calls.length);
    const target = options.find((o) => o.textContent === byId('gold-hard-2').label)!;
    fireEvent.click(target);
    expect(target).toHaveAttribute('aria-pressed', 'true');

    const run = screen.getByTestId('sandbox-overhear-run');
    const result = screen.getByTestId('sandbox-overhear-result');
    expect(within(result).getAllByText('Waiting')).toHaveLength(3);

    fireEvent.click(run); // the one action: a booking with no identity check
    expect(within(result).getByText('Fail')).toBeInTheDocument();

    const steps = lastStage(byId('gold-hard-2'));
    for (let s = 1; s < steps; s++) fireEvent.click(run);
    expect(within(result).getByText('61 of 100')).toBeInTheDocument();
    expect(within(result).getByText(/missed Skipped ID check/)).toBeInTheDocument();
    expect(run).toHaveTextContent('Replay this call');
  });
});
