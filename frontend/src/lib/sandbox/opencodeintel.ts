/**
 * Pure logic for the OpenCodeIntel sandbox, computed from
 * src/data/sandbox/opencodeintel.json (built by
 * scripts/sandbox/build-opencodeintel.mjs from the public retrieval-research
 * repo at a pinned commit).
 *
 * Two kinds of data, kept apart:
 *   replay    the Day 2 Zustand runs: 21 queries, five search setups, the
 *             saved top result(s) per query. The only per-query, per-setup
 *             results in the public repo, so it is what a visitor replays.
 *   headline  the per-codebase tables behind the 94% and the +8.4 points, as
 *             recorded in RESEARCH_LOG.md. No per-query results were saved.
 */

import raw from '@/data/sandbox/opencodeintel.json';

export type ConfigId = 'bm25' | 'code' | 'summary' | 'fused' | 'bge';

export interface Config {
  id: ConfigId;
  label: string;
  detail: string;
  file: string;
}

export interface SavedResult {
  /** Ranked function names as the run saved them (1 name, or 3 for BGE). */
  top: string[];
  hit: boolean;
  /** BGE only: rank of the first expected function in its top 10. */
  firstExpectedRank?: number;
}

export interface Query {
  id: string;
  text: string;
  expected: string[];
  featured: boolean;
  results: Record<ConfigId, SavedResult>;
  voyage?: { kind: 'better' | 'worse'; before: string; after: string };
  note?: string;
}

export interface ScoreboardRow {
  codebase: string;
  language: string;
  functions: number;
  queries: number;
  fusionOnly: number;
  withRerank: number;
  queryFile: string;
}

export interface AblationRow {
  codebase: string;
  /** Which query set the ablation used for this codebase. */
  queries: 'plain-English' | 'generated';
  withRerank: number;
  withoutRerank: number;
}

export interface SourceFile {
  path: string;
  blob: string;
  readFrom: string;
}

export interface SandboxData {
  source: {
    repo: string;
    commit: string;
    commitUrl: string;
    files: SourceFile[];
    framing: { headline: string; label: string; detail: string; ablation: string; reranker: string };
    builtBy: string;
  };
  replay: {
    codebase: string;
    date: string;
    queryCount: number;
    hitRule: string;
    configs: Config[];
    bgeFirstStage: { hits: number; total: number; file: string };
    voyage: { before: number; after: number; better: number; worse: number; total: number; file: string };
    queries: Query[];
  };
  headline: {
    scoreboard: ScoreboardRow[];
    scoreboardFile: string;
    scoreboardSection: string;
    ablation: AblationRow[];
    ablationLoggedAverages: { withRerank: number; withoutRerank: number };
    ablationFile: string;
    ablationSection: string;
    ablationShape: { configurations: number; codebases: number; runs: number; queries: number };
    savedPerQuery: boolean;
  };
}

export const data = raw as SandboxData;

export const CONFIGS: Config[] = data.replay.configs;

/** The queries a visitor can pick, in picker order. */
export function featuredQueries(d: SandboxData = data): Query[] {
  return d.replay.queries.filter((q) => q.featured);
}

export function findQuery(id: string, d: SandboxData = data): Query {
  const q = d.replay.queries.find((x) => x.id === id);
  if (!q) throw new Error(`No query ${id}`);
  return q;
}

export function findConfig(id: ConfigId, d: SandboxData = data): Config {
  const c = d.replay.configs.find((x) => x.id === id);
  if (!c) throw new Error(`No setup ${id}`);
  return c;
}

/**
 * The runs' own hit rule: a returned name counts when it contains an expected
 * name, or an expected name contains it, ignoring case.
 */
export function matchesExpected(name: string, expected: string[]): boolean {
  const n = name.toLowerCase();
  return expected.some((e) => {
    const x = e.toLowerCase();
    return n.includes(x) || x.includes(n);
  });
}

export interface RankedRow {
  rank: number;
  name: string;
  expected: boolean;
}

export interface RunOutcome {
  query: Query;
  config: Config;
  rows: RankedRow[];
  hit: boolean;
  /** True when the run kept only its first result. */
  firstOnly: boolean;
  firstExpectedRank?: number;
  tally: Tally;
}

export interface Tally {
  hits: number;
  total: number;
}

/** Right-first count for one setup over all 21 queries. */
export function tally(config: ConfigId, d: SandboxData = data): Tally {
  const qs = d.replay.queries;
  return { hits: qs.filter((q) => q.results[config].hit).length, total: qs.length };
}

export function run(queryId: string, configId: ConfigId, d: SandboxData = data): RunOutcome {
  const query = findQuery(queryId, d);
  const config = findConfig(configId, d);
  const saved = query.results[configId];
  return {
    query,
    config,
    rows: saved.top.map((name, i) => ({ rank: i + 1, name, expected: matchesExpected(name, query.expected) })),
    hit: saved.hit,
    firstOnly: saved.top.length === 1,
    firstExpectedRank: saved.firstExpectedRank,
    tally: tally(configId, d),
  };
}

/** One query under every setup, for the side-by-side list. */
export function acrossConfigs(queryId: string, d: SandboxData = data) {
  const query = findQuery(queryId, d);
  return d.replay.configs.map((c) => ({ config: c, top: query.results[c.id].top[0], hit: query.results[c.id].hit }));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Rounds to one decimal for display without changing what the number says. */
export function oneDecimal(x: number): string {
  return (Math.round(x * 10) / 10).toFixed(1);
}

/** The headline numbers, recomputed from the per-codebase tables. */
export function headline(d: SandboxData = data) {
  const sb = d.headline.scoreboard;
  const ab = d.headline.ablation;
  const withR = mean(ab.map((r) => r.withRerank));
  const withoutR = mean(ab.map((r) => r.withoutRerank));
  return {
    codebases: sb.length,
    queries: sb.reduce((a, r) => a + r.queries, 0),
    averageWithRerank: mean(sb.map((r) => r.withRerank)),
    averageFusionOnly: mean(sb.map((r) => r.fusionOnly)),
    ablationWithRerank: withR,
    ablationWithoutRerank: withoutR,
    ablationGain: withR - withoutR,
    ablationRuns: d.headline.ablationShape.configurations * ab.length,
  };
}

/** Link to a source file in the public repo at the pinned commit. */
export function fileUrl(path: string, d: SandboxData = data): string {
  return `${d.source.repo}/blob/${d.source.commit}/${path}`;
}

/** "December 18, 2025" from "2025-12-18", without time zone drift. */
export function longDate(iso: string): string {
  const [y, m, day] = iso.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[m - 1]} ${day}, ${y}`;
}
