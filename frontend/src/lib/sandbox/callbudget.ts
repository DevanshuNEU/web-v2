/**
 * Pure logic for the CallBudget sandbox: pick a call-history level, read the
 * expected calls to find the drug under a shuffled order and under the
 * ranker, and read the self-consistency vote table.
 *
 * Every number comes from src/data/sandbox/callbudget.json, written by
 * scripts/sandbox/build-callbudget.mjs from the public repo. Nothing here
 * simulates anything; it only selects and formats the exported values.
 */

import raw from '@/data/sandbox/callbudget.json';

export interface EcfLevel {
  /** Past calls logged per pharmacy before the search (the training data). */
  historyPerPharmacy: number;
  /** Expected calls to find the drug, random call order (mean of 400 shuffles per seed). */
  shuffled: number;
  /** Expected calls to find the drug, calling in the ranker's order. */
  ranker: number;
}

export interface VoteRow {
  samples: number;
  falseInStockPct: number;
  abstainedPct: number;
  decidedAccuracyPct: number;
}

export interface CallBudgetData {
  source: {
    repo: string;
    commit: string;
    files: { path: string; tracked: boolean }[];
    note: string;
    framing: string[];
  };
  drug: { name: string; rxcui: string; shortageStart: string; shortageSource: string };
  pool: { recordsRead: number; dedupKey: string; pharmacies: { name: string; zip: string }[] };
  ecf: { seeds: number; shufflesPerSeed: number; headlineLevel: number; levels: EcfLevel[] };
  votes: {
    misreadPct: number;
    pharmacies: number;
    trialsPerPharmacy: number;
    calls: number;
    rows: VoteRow[];
  };
}

export const data = raw as CallBudgetData;

export function historyLevels(d: CallBudgetData = data): number[] {
  return d.ecf.levels.map((l) => l.historyPerPharmacy);
}

export function levelAt(history: number, d: CallBudgetData = data): EcfLevel {
  const found = d.ecf.levels.find((l) => l.historyPerPharmacy === history);
  if (!found) throw new Error(`No ECF value for ${history} calls of history`);
  return found;
}

/** The level after `history`, wrapping to the first so the stepper restarts. */
export function nextLevel(history: number, d: CallBudgetData = data): number {
  const all = historyLevels(d);
  const i = all.indexOf(history);
  return all[(i + 1) % all.length];
}

export function isLastLevel(history: number, d: CallBudgetData = data): boolean {
  const all = historyLevels(d);
  return all[all.length - 1] === history;
}

/** Whole percent fewer calls for the ranker; negative when it needs more. */
export function percentFewer(level: EcfLevel): number {
  return Math.round(((level.shuffled - level.ranker) / level.shuffled) * 100);
}

/** Expected calls at the precision the site quotes ("4.3 to 2.3"). */
export function formatCalls(x: number): string {
  return x.toFixed(1);
}

/** Two decimals, for the raw table. */
export function formatCallsExact(x: number): string {
  return x.toFixed(2);
}

/**
 * How full each of `cells` call slots is for an expected call count: 4.31
 * over 5 cells is [1, 1, 1, 1, 0.31]. Used for the bar, never as a number.
 */
export function cellFills(calls: number, cells: number): number[] {
  return Array.from({ length: cells }, (_, i) => Math.min(1, Math.max(0, calls - i)));
}

/** Enough whole cells to hold the largest value on the curve. */
export function cellCount(d: CallBudgetData = data): number {
  return Math.ceil(Math.max(...d.ecf.levels.flatMap((l) => [l.shuffled, l.ranker])));
}

export function callsOfHistory(n: number): string {
  return n === 1 ? '1 past call' : `${n} past calls`;
}

/** The sentence the live region reads after a change. "simulated" stays on the numbers. */
export function resultSentence(level: EcfLevel): string {
  const h = `With ${callsOfHistory(level.historyPerPharmacy)} per pharmacy`;
  const r = formatCalls(level.ranker);
  const s = formatCalls(level.shuffled);
  const p = percentFewer(level);
  if (p < 0) {
    return `${h}, my ranker is worse than a shuffled order: ${r} expected calls against ${s}, simulated. With no data there’s no edge.`;
  }
  if (p === 0) return `${h}, my ranker and a shuffled order both take about ${s} expected calls, simulated.`;
  return `${h}, my ranker finds it in ${r} expected calls. A shuffled order takes ${s}. That’s ${p}% fewer, simulated.`;
}

/** The level and numbers behind the site's headline. */
export function headline(d: CallBudgetData = data) {
  const level = levelAt(d.ecf.headlineLevel, d);
  return {
    history: level.historyPerPharmacy,
    shuffled: formatCalls(level.shuffled),
    ranker: formatCalls(level.ranker),
    percentFewer: percentFewer(level),
  };
}

export function voteSamples(d: CallBudgetData = data): number[] {
  return d.votes.rows.map((r) => r.samples);
}

export function voteRow(samples: number, d: CallBudgetData = data): VoteRow {
  const found = d.votes.rows.find((r) => r.samples === samples);
  if (!found) throw new Error(`No vote row for ${samples} reads`);
  return found;
}

export function readsLabel(n: number): string {
  return n === 1 ? '1 read' : `${n} reads`;
}

/** "10.2%", "0%", "100%": one decimal unless it is a whole number. */
export function formatPct(x: number): string {
  return `${Number.isInteger(x) ? x : x.toFixed(1)}%`;
}
