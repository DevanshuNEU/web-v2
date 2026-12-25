#!/usr/bin/env node
/**
 * build-opencodeintel.mjs: writes src/data/sandbox/opencodeintel.json for the
 * OpenCodeIntel sandbox, from the public repo
 * github.com/OpenCodeIntel/retrieval-research at a pinned commit.
 *
 * What exists per query, per configuration, in that repo:
 *   The Day 2 Zustand runs (December 18, 2025): 21 queries with the same
 *   labels, each configuration saved with its top result per query (the BGE
 *   reranker run also saved the top 3). This is where rerankers trained on
 *   web text made code search worse, so it is what the visitor replays.
 *
 * What does not exist per query: the 665-query, 14-codebase scoreboard (the
 * 94%) and the 98-run ablation (the +8.4 points). Both were printed to the
 * console and recorded only as per-codebase tables in RESEARCH_LOG.md. This
 * script parses those tables so the sandbox can show where the headline
 * numbers come from, and recomputes their averages.
 *
 * Sources: each file is read from the local clone when its git blob hash
 * matches the public tree at PUBLIC_SHA, and fetched from GitHub at that
 * commit otherwise (the local copy of RESEARCH_LOG.md predates publishing).
 * Needs network for the tree check. The clone may not exist on CI; the JSON
 * it writes is committed.
 *
 * Run from frontend/: node scripts/sandbox/build-opencodeintel.mjs
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLONE = '/Users/devanshu/Desktop/codeintel/codeintel-research-public';
const REPO = 'OpenCodeIntel/retrieval-research';
const REPO_URL = `https://github.com/${REPO}`;
const PUBLIC_SHA = 'abd6f6dadd4ad8c526965bbf6fec50bf56d30220';
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '../../src/data/sandbox/opencodeintel.json');

// The framing the site already uses for the headline (src/data/projectMeta.ts).
const FRAMING = {
  headline: '94%',
  label: 'Average Hit@1, my 665-query eval',
  detail: '14 open-source codebases, mostly function-name queries',
  ablation: 'a separate, smaller test (7 codebases, 212 queries) put the reranker at +8.4 points',
  reranker: 'rerankers trained on web text made code search worse',
};

// The search setups a visitor can switch between. Every one ran on the same
// 21 Zustand queries with the same expected answers.
const CONFIGS = [
  {
    id: 'bm25',
    label: 'Keywords (BM25)',
    detail: 'BM25 keyword matching over names, code and summaries.',
    file: 'results/exp02_20251218_132030.json',
    variant: 'bm25-only',
  },
  {
    id: 'code',
    label: 'Code embeddings',
    detail: 'voyage-code-3 embeddings of each function’s code.',
    file: 'results/exp02_20251218_132030.json',
    variant: 'semantic-only',
  },
  {
    id: 'summary',
    label: 'Summary embeddings',
    detail: 'voyage-code-3 embeddings of an LLM-written summary of each function.',
    file: 'results/exp03_20251218_151529.json',
    variant: 'summary_only',
  },
  {
    id: 'fused',
    label: 'All three, fused',
    detail: 'Summaries 50%, code 30%, keywords 20%, blended into one score.',
    file: 'results/exp03_fusion_20251218_172011.json',
    variant: 'summary50-code30-bm25_20',
  },
  {
    id: 'bge',
    label: 'Reranker trained on web text',
    detail: 'BGE’s bge-reranker-v2-m3 reorders the top 10 from a weaker keyword first stage.',
    file: 'results/exp04_bge_top10_summaryTrue_20251218_195422.json',
    variant: null,
  },
];

// The queries offered in the picker, in order. All 21 ship so every count can
// be recomputed from the JSON; these are the ones a visitor can pick.
const FEATURED = [
  'listen for state changes',
  'notify all listeners of change',
  'redux devtools integration',
  'use store in react component',
  'avoid unnecessary rerenders',
  'update the store state',
  'get current state value',
  'clear persisted data',
];

// Functions the Day 2 extractor never indexed, so no setup could return them.
// From the README's correction of the Day 2 label audit; checked below
// against the index those runs searched (results/exp03_summaries.json).
const NOT_INDEXED = {
  'clear persisted data': {
    name: 'clearStorage',
    note: 'clearStorage exists. It’s a method on Zustand’s persist API. My extractor never indexed it, so nothing could find it.',
  },
  'merge new state with existing': {
    name: 'merge',
    note: 'merge exists. It’s an option on Zustand’s persist API. My extractor never indexed it, so nothing could find it.',
  },
};

const FILES = {
  log: 'RESEARCH_LOG.md',
  readme: 'README.md',
  rerankNotes: 'experiments/04_reranking/RESULTS.md',
  voyage: 'results/exp04_20251218_173747.json',
  index: 'results/exp03_summaries.json',
  correction: 'results/GROUND_TRUTH_CORRECTION.json',
};
const SCOREBOARD_EVALS = {
  Rich: 'evals/rich_queries.json',
  Zustand: 'evals/zustand_queries.json',
  FastAPI: 'evals/fastapi_queries.json',
  Retrofit: 'evals/retrofit_queries.json',
  Gson: 'evals/gson_queries.json',
  GORM: 'evals/gorm_queries.json',
  OkHttp: 'evals/okhttp_queries.json',
  Lodash: 'evals/lodash_queries.json',
  Fiber: 'evals/fiber_queries.json',
  Echo: 'evals/echo_queries.json',
  Express: 'evals/express_queries.json',
  Axios: 'evals/axios_queries.json',
  Requests: 'evals/requests_queries.json',
  Flask: 'evals/flask_queries.json',
};

// ---------------------------------------------------------------------------
// Sources

function blobSha(buf) {
  return createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}

async function publicTree() {
  const res = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${PUBLIC_SHA}?recursive=1`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'sandbox-build' },
  });
  if (!res.ok) throw new Error(`GitHub tree for ${PUBLIC_SHA}: HTTP ${res.status}`);
  const body = await res.json();
  return new Map(body.tree.filter((t) => t.type === 'blob').map((t) => [t.path, t.sha]));
}

const used = new Map();

async function source(tree, path) {
  const want = tree.get(path);
  if (!want) throw new Error(`${path} is not in ${REPO} at ${PUBLIC_SHA}`);
  const local = join(CLONE, path);
  let buf = existsSync(local) ? readFileSync(local) : null;
  let from = 'local clone';
  if (!buf || blobSha(buf) !== want) {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${PUBLIC_SHA}/${path}`);
    if (!res.ok) throw new Error(`fetch ${path}: HTTP ${res.status}`);
    buf = Buffer.from(await res.arrayBuffer());
    from = 'GitHub';
    if (blobSha(buf) !== want) throw new Error(`${path} fetched from GitHub does not match the tree`);
  }
  used.set(path, { path, blob: want, readFrom: from });
  return buf.toString('utf8');
}

// ---------------------------------------------------------------------------
// Parsing helpers

function pctToCount(pct, total, what) {
  const count = Math.round((pct / 100) * total);
  if (Math.abs((count / total) * 100 - pct) > 0.05) {
    throw new Error(`${what}: ${pct}% is not a whole number of ${total}`);
  }
  return count;
}

function rateToCount(rate, total, what) {
  const count = Math.round(rate * total);
  if (Math.abs(count / total - rate) > 1e-9) throw new Error(`${what}: ${rate} is not k/${total}`);
  return count;
}

/** The markdown table rows that follow a heading line, as arrays of cells. */
function tableAfter(text, heading) {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.trim() === heading);
  if (at < 0) throw new Error(`heading not found: ${heading}`);
  const rows = [];
  let started = false;
  for (const line of lines.slice(at + 1)) {
    if (line.startsWith('|')) {
      started = true;
      rows.push(line.split('|').slice(1, -1).map((c) => c.replace(/\*\*/g, '').trim()));
    } else if (started) break;
  }
  // Drop the header and the |---| separator.
  return rows.slice(2);
}

const pct = (cell) => {
  const m = /^(-?[\d.]+)%$/.exec(cell);
  if (!m) throw new Error(`not a percent: ${cell}`);
  return Number(m[1]);
};

/** The run's own rule for a hit: a name contains an expected name or the reverse. */
function matches(name, expected) {
  const n = name.toLowerCase();
  return expected.some((e) => n.includes(e.toLowerCase()) || e.toLowerCase().includes(n));
}

// ---------------------------------------------------------------------------

async function main() {
  const tree = await publicTree();
  const json = async (p) => JSON.parse(await source(tree, p));

  // Day 2 Zustand runs, one per setup.
  const runs = {};
  for (const c of CONFIGS) {
    const d = await json(c.file);
    const details = c.variant ? d.results[c.variant].details : d.details;
    const metric = c.variant ? d.results[c.variant].metrics['hit@1'] : d.metrics['hit@1'];
    if (details.length !== 21) throw new Error(`${c.id}: expected 21 queries, got ${details.length}`);
    const hits = details.filter((r) => r['hit@1']).length;
    if (rateToCount(metric, 21, c.id) !== hits) throw new Error(`${c.id}: saved Hit@1 disagrees with details`);
    runs[c.id] = { details, timestamp: d.timestamp };
  }

  const first = runs[CONFIGS[0].id].details;
  for (const c of CONFIGS) {
    runs[c.id].details.forEach((r, i) => {
      if (r.query !== first[i].query || JSON.stringify(r.expected) !== JSON.stringify(first[i].expected)) {
        throw new Error(`${c.id}: query ${i} or its labels differ from ${CONFIGS[0].id}`);
      }
    });
  }

  // Voyage rerank-2 on a fused first stage, same 21 queries, same day: only the
  // queries whose Hit@1 flipped were saved, with their top result before and after.
  const voyage = await json(FILES.voyage);
  const voyageFlips = {};
  for (const [kind, list] of [['better', voyage.improved_queries], ['worse', voyage.regressed_queries]]) {
    for (const [query, before, after] of list) voyageFlips[query] = { kind, before, after };
  }
  const voyageSummary = {
    before: rateToCount(voyage.baseline_metrics['hit@1'], 21, 'voyage before'),
    after: rateToCount(voyage.rerank_metrics['hit@1'], 21, 'voyage after'),
    better: voyage.improved_queries.length,
    worse: voyage.regressed_queries.length,
    total: 21,
    file: FILES.voyage,
  };
  if (voyageSummary.before - voyageSummary.worse + voyageSummary.better !== voyageSummary.after) {
    throw new Error('voyage flips do not add up');
  }

  // The keyword first stage BGE reranked: saved only as an aggregate.
  const notes = await source(tree, FILES.rerankNotes);
  const sim = /\| Simulated Fusion \(no API\) \| ([\d.]+)% \|/.exec(notes);
  if (!sim) throw new Error('first-stage line not found in RESULTS.md');
  const bgeFirstStage = { hits: pctToCount(Number(sim[1]), 21, 'BGE first stage'), total: 21, file: FILES.rerankNotes };

  // Check the not-indexed claims against the index the Day 2 runs searched.
  const index = await json(FILES.index);
  const indexed = new Set(index.functions.map((f) => f.name));
  for (const { name } of Object.values(NOT_INDEXED)) {
    if (indexed.has(name)) throw new Error(`${name} is in the Day 2 index after all`);
  }

  // The labels these runs used are the originals, from before that evening's
  // label corrections (which pushed one run to 100% and are called out as a
  // mistake in the README). Check that, query by query.
  const correction = await json(FILES.correction);
  for (const c of correction.results) {
    const row = first.find((r) => r.query === c.query);
    if (!row) throw new Error(`correction names an unknown query: ${c.query}`);
    if (JSON.stringify(row.expected) !== JSON.stringify(c.original_expected)) {
      throw new Error(`${c.query}: labels are not the pre-correction originals`);
    }
  }
  if (correction.results.length !== 21) throw new Error('correction file does not cover all 21 queries');

  const queries = first.map((row, i) => {
    const q = {
      id: `q${String(i + 1).padStart(2, '0')}`,
      text: row.query,
      expected: row.expected,
      featured: FEATURED.includes(row.query),
      results: {},
    };
    for (const c of CONFIGS) {
      const r = runs[c.id].details[i];
      const top = r.top_3 ?? [r.top_result];
      if (top[0] !== r.top_result) throw new Error(`${c.id} ${row.query}: top_3 and top_result disagree`);
      if (matches(r.top_result, row.expected) !== Boolean(r['hit@1'])) {
        throw new Error(`${c.id} ${row.query}: the hit rule does not reproduce the saved Hit@1`);
      }
      const out = { top, hit: Boolean(r['hit@1']) };
      if (typeof r.rank === 'number') out.firstExpectedRank = r.rank;
      q.results[c.id] = out;
    }
    if (voyageFlips[row.query]) q.voyage = voyageFlips[row.query];
    if (NOT_INDEXED[row.query]) q.note = NOT_INDEXED[row.query].note;
    return q;
  });
  const missingFeatured = FEATURED.filter((t) => !queries.some((q) => q.text === t));
  if (missingFeatured.length) throw new Error(`featured queries not found: ${missingFeatured.join(', ')}`);
  if (Object.keys(voyageFlips).some((t) => !queries.some((q) => q.text === t))) {
    throw new Error('a Voyage flip names a query that is not in the 21');
  }

  // Headline provenance: the Day 6 scoreboard and the Day 7 ablation, as
  // recorded in the log (console output, no per-query results).
  const log = await source(tree, FILES.log);
  const scoreboard = [];
  for (const [name, lang, funcs, fusion, rerank] of tableAfter(log, '### 📊 Final Scoreboard (14 Codebases, 4 Languages)')) {
    const evalFile = SCOREBOARD_EVALS[name];
    if (!evalFile) throw new Error(`no query file mapped for ${name}`);
    const evalQueries = await json(evalFile);
    scoreboard.push({
      codebase: name,
      language: lang,
      functions: Number(funcs.replace(/,/g, '')),
      queries: evalQueries.length,
      fusionOnly: pct(fusion),
      withRerank: pct(rerank),
      queryFile: evalFile,
    });
  }
  if (scoreboard.length !== 14) throw new Error(`scoreboard has ${scoreboard.length} rows`);

  // Query type per codebase comes from the full table: "Human" in the log is
  // what the README now calls plain-English queries, "Auto" the generated ones.
  const queryType = new Map(
    tableAfter(log, '#### Full Ablation Table (7 Codebases)').map((r) => {
      if (r[3] !== 'Human' && r[3] !== 'Auto') throw new Error(`unknown query type ${r[3]}`);
      return [r[0], r[3] === 'Human' ? 'plain-English' : 'generated'];
    }),
  );
  const ablationRows = tableAfter(log, '#### Reranking Impact');
  const avgRow = ablationRows.find((r) => r[0] === 'Average');
  const ablation = ablationRows
    .filter((r) => r[0] !== 'Average')
    .map(([codebase, withR, withoutR]) => {
      if (!queryType.has(codebase)) throw new Error(`${codebase} missing from the full ablation table`);
      return { codebase, queries: queryType.get(codebase), withRerank: pct(withR), withoutRerank: pct(withoutR) };
    });
  if (ablation.length !== 7) throw new Error(`ablation has ${ablation.length} rows`);
  const ablationLoggedAverages = { withRerank: pct(avgRow[1]), withoutRerank: pct(avgRow[2]) };

  // The README's own words for what the ablation is.
  const readme = await source(tree, FILES.readme);
  const abl = /A 98-run ablation \(14 configurations across 7 codebases/.exec(readme);
  if (!abl) throw new Error('README no longer describes the 98-run ablation');

  const firstRun = runs.bm25.timestamp.slice(0, 10);
  const out = {
    source: {
      repo: REPO_URL,
      commit: PUBLIC_SHA,
      commitUrl: `${REPO_URL}/tree/${PUBLIC_SHA}`,
      files: [...used.values()].sort((a, b) => a.path.localeCompare(b.path)),
      framing: FRAMING,
      builtBy: 'frontend/scripts/sandbox/build-opencodeintel.mjs',
    },
    replay: {
      codebase: 'Zustand',
      date: firstRun,
      queryCount: 21,
      hitRule: 'A result counts when its name contains an expected name, or the other way round, ignoring case. That’s the rule my runs used.',
      configs: CONFIGS.map(({ id, label, detail, file }) => ({ id, label, detail, file })),
      bgeFirstStage,
      voyage: voyageSummary,
      queries,
    },
    headline: {
      scoreboard,
      scoreboardFile: FILES.log,
      scoreboardSection: 'Day 6 Part 2, Final Scoreboard (14 Codebases, 4 Languages)',
      ablation,
      ablationLoggedAverages,
      ablationFile: FILES.log,
      ablationSection: 'Day 7 Part 3, Reranking Impact',
      // 212: 20 plain-English queries on each of four codebases, plus the
      // Express (50), Flask (50) and Zustand (32) sets.
      ablationShape: { configurations: 14, codebases: 7, runs: 98, queries: 212 },
      savedPerQuery: false,
    },
  };

  mkdirSync(dirname(OUT), { recursive: true });
  const text = `${JSON.stringify(out, null, 2)}\n`;
  writeFileSync(OUT, text);
  console.log(`wrote ${OUT} (${(text.length / 1024).toFixed(1)} KB)`);
  for (const c of CONFIGS) {
    console.log(`  ${c.label}: ${queries.filter((q) => q.results[c.id].hit).length} of 21`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
