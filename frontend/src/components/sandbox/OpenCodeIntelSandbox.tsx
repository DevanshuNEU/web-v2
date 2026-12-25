'use client';

/**
 * OpenCodeIntelSandbox - replay one query from the Day 2 Zustand runs.
 *
 * The visitor picks a query and a search setup, runs it, and sees the saved
 * top result(s) with the expected functions marked, whether the right one
 * came first, and that setup's count out of all 21 queries. Below that,
 * collapsed: the same query under all five setups, and the per-codebase
 * tables behind the 94% and the +8.4 points (console output copied into the
 * research log, so there is nothing per query to replay for those).
 *
 * All data is static JSON from scripts/sandbox/build-opencodeintel.mjs.
 */

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import SandboxFrame from './SandboxFrame';
import {
  CONFIGS,
  type ConfigId,
  type RunOutcome,
  acrossConfigs,
  data,
  featuredQueries,
  fileUrl,
  headline,
  longDate,
  oneDecimal,
  run,
} from '@/lib/sandbox/opencodeintel';

const SLUG = 'opencodeintel';
const QUERIES = featuredQueries();
const NUMBERS = headline();
const REPLAY_FILES = [...new Set([...CONFIGS.map((c) => c.file), data.replay.voyage.file, data.replay.bgeFirstStage.file])];

function Code({ children }: { children: string }) {
  return <code className="font-mono text-text break-all">{children}</code>;
}

/** "a", "a or b", "a, b or c", each in code type. */
function orList(names: string[]) {
  return names.map((n, i) => (
    <span key={n}>
      {i > 0 ? (i === names.length - 1 ? ' or ' : ', ') : null}
      <Code>{n}</Code>
    </span>
  ));
}

function Verdict({ hit }: { hit: boolean }) {
  return hit ? (
    <span className="inline-flex items-center gap-1.5 font-medium text-success">
      <Check aria-hidden className="h-4 w-4 shrink-0" />
      Found
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-medium text-text">
      <X aria-hidden className="h-4 w-4 shrink-0" />
      Missed
    </span>
  );
}

function Outcome({ out }: { out: RunOutcome }) {
  const { query, config, rows, hit, firstOnly, firstExpectedRank, tally } = out;
  const first = rows[0].name;
  const isBge = config.id === 'bge';
  const stage = data.replay.bgeFirstStage;
  const v = query.voyage;
  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-1">
        <p className="text-lead text-text">
          {hit ? (
            <span className="inline-flex items-center gap-2 font-medium text-success">
              <Check aria-hidden className="h-5 w-5 shrink-0" />
              Found first.
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 font-medium text-text">
              <X aria-hidden className="h-5 w-5 shrink-0" />
              Missed.
            </span>
          )}
        </p>
        <p className="text-body text-text-secondary text-pretty max-w-[62ch]">
          <Code>{first}</Code> came back first.{' '}
          {hit ? <>It&rsquo;s one of the functions I expected.</> : <>I expected {orList(query.expected)}.</>}
        </p>
      </div>

      <div className="flex flex-col gap-2 min-w-0">
        <h4 className="text-ui font-medium text-text">What came back</h4>
        <ol className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {rows.map((r) => (
            <li key={r.rank} className="flex min-h-11 items-center gap-3 px-3 py-2 min-w-0">
              <span className="w-4 shrink-0 text-ui text-text-secondary tabular-nums">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-ui text-text" title={r.name}>
                {r.name}
              </span>
              {r.expected ? (
                <span className="inline-flex shrink-0 items-center gap-1 text-ui text-success">
                  <Check aria-hidden className="h-4 w-4" />
                  Expected
                </span>
              ) : null}
            </li>
          ))}
        </ol>
        {firstOnly ? (
          <p className="text-caption text-text-secondary">This run saved only the first result.</p>
        ) : null}
        {firstExpectedRank && firstExpectedRank > rows.length ? (
          <p className="text-caption text-text-secondary">
            The first expected function came in at rank {firstExpectedRank} of 10.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-ui text-text-secondary text-pretty">
          <span className="font-display text-title text-text tabular-nums">
            {tally.hits} of {tally.total}
          </span>{' '}
          queries had the right function first with this setup.
        </p>
        {isBge ? (
          <p className="text-ui text-text-secondary text-pretty max-w-[62ch]">
            Its keyword first stage got {stage.hits} of {stage.total} on its own.
            {stage.hits > tally.hits ? <> Reranking cost a net {stage.hits - tally.hits}.</> : null}
          </p>
        ) : null}
      </div>

      {query.note ? <p className="text-ui text-text text-pretty max-w-[62ch]">{query.note}</p> : null}

      {v ? (
        <p className="text-ui text-text-secondary text-pretty max-w-[62ch]">
          Voyage&rsquo;s <Code>rerank-2</Code>, run the same day on a fused first stage, turned <Code>{v.before}</Code>{' '}
          into <Code>{v.after}</Code> here. {v.kind === 'better' ? 'Better.' : 'Worse.'}
        </p>
      ) : null}
    </div>
  );
}

export default function OpenCodeIntelSandbox() {
  const reduce = useReducedMotion();
  const [queryId, setQueryId] = useState(QUERIES[0].id);
  const [configId, setConfigId] = useState<ConfigId>('fused');
  const [out, setOut] = useState<RunOutcome | null>(null);
  const [runs, setRuns] = useState(0);

  const config = CONFIGS.find((c) => c.id === configId)!;
  const date = longDate(data.replay.date);
  const v = data.replay.voyage;

  const pickQuery = (id: string) => {
    setQueryId(id);
    setOut(null);
  };
  const pickConfig = (id: ConfigId) => {
    setConfigId(id);
    setOut(null);
  };
  const go = () => {
    setOut(run(queryId, configId));
    setRuns((n) => n + 1);
  };

  const announce = out
    ? `${out.hit ? 'Found first' : 'Missed'}. ${out.rows[0].name} came back first. ${out.tally.hits} of ${out.tally.total} queries had the right function first with this setup.`
    : '';

  return (
    <SandboxFrame
      slug={SLUG}
      title="Run a query from my reranker test"
      lede={
        <>
          Pick one of my 21 Zustand queries from {date}, pick how to rank the functions, and see what came back first.
          This is the run where a reranker trained on web text made my search worse.
        </>
      }
      source={{ label: 'retrieval-research on GitHub', href: data.source.commitUrl }}
      note={
        <>
          Zustand only. You can pick 8 of the 21 queries, and every count is out of all 21. My 94% comes from a bigger
          eval of my own, mostly function-name queries. I didn&rsquo;t save per-query results for it, so only its tables
          are at the bottom.
        </>
      }
    >
      <div className="flex flex-col gap-6 min-w-0">
        <div className="flex flex-col gap-3">
          <h4 id="oci-query" className="text-ui font-medium text-text">
            Query
          </h4>
          <div role="group" aria-labelledby="oci-query" className="flex flex-wrap gap-2">
            {QUERIES.map((q) => {
              const on = q.id === queryId;
              return (
                <button
                  key={q.id}
                  type="button"
                  aria-pressed={on}
                  data-testid="sandbox-opencodeintel-option"
                  onClick={() => pickQuery(q.id)}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-ui text-left transition-colors ${
                    on
                      ? 'border-transparent bg-accent-fill text-on-accent font-medium'
                      : 'border-border bg-surface text-text hover:border-text-secondary'
                  }`}
                >
                  {q.text}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h4 id="oci-setup" className="text-ui font-medium text-text">
            Ranked by
          </h4>
          <div role="group" aria-labelledby="oci-setup" className="flex flex-wrap gap-2">
            {CONFIGS.map((c) => {
              const on = c.id === configId;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  data-testid="sandbox-opencodeintel-setup"
                  onClick={() => pickConfig(c.id)}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-ui text-left transition-colors ${
                    on
                      ? 'border-transparent bg-accent-fill text-on-accent font-medium'
                      : 'border-border bg-surface text-text hover:border-text-secondary'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <p className="text-ui text-text-secondary text-pretty max-w-[62ch]">{config.detail}</p>
        </div>

        <div>
          <button
            type="button"
            data-testid="sandbox-opencodeintel-run"
            onClick={go}
            className="min-h-11 rounded-lg border border-border bg-surface px-4 py-2 text-ui font-medium text-text hover:border-text-secondary transition-colors"
          >
            Run query
          </button>
        </div>

        <div data-testid="sandbox-opencodeintel-result" className="min-w-0 border-t border-border pt-5">
          <p aria-live="polite" className="sr-only">
            {announce}
          </p>
          {out ? (
            <motion.div
              key={runs}
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <Outcome out={out} />
            </motion.div>
          ) : (
            <p className="text-body text-text-secondary">Pick a query and a setup, then run it.</p>
          )}
        </div>

        {out ? (
          <details className="group min-w-0">
            <summary className="min-h-11 flex items-center cursor-pointer text-ui font-medium text-text">
              This query under all five setups
            </summary>
            <ul className="mt-2 flex flex-col divide-y divide-border rounded-lg border border-border">
              {acrossConfigs(out.query.id).map((row) => (
                <li key={row.config.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 min-w-0">
                  <span className="min-w-0 flex-1 basis-40 text-ui text-text">{row.config.label}</span>
                  <span className="min-w-0 max-w-full truncate font-mono text-ui text-text-secondary" title={row.top}>
                    {row.top}
                  </span>
                  <span className="text-ui">
                    <Verdict hit={row.hit} />
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <details className="min-w-0">
          <summary className="min-h-11 flex items-center cursor-pointer text-ui font-medium text-text">
            Where my 94% and +8.4 points come from
          </summary>
          <div className="mt-2 flex flex-col gap-5 text-ui text-text-secondary">
            <p className="text-pretty max-w-[62ch]">
              My eval scripts printed both to the console, and I copied the tables into my research log. I didn&rsquo;t
              save per-query results, so I can&rsquo;t replay them here.
            </p>

            <div className="flex flex-col gap-2 min-w-0">
              <h5 className="text-ui font-medium text-text">
                94% average Hit@1, {NUMBERS.queries} queries, {NUMBERS.codebases} codebases
              </h5>
              <p className="text-pretty max-w-[62ch]">
                On my own eval, the plain average of the {NUMBERS.codebases} per-codebase scores is{' '}
                {oneDecimal(NUMBERS.averageWithRerank)}%.
                Without the reranker it&rsquo;s {oneDecimal(NUMBERS.averageFusionOnly)}%. Most of these queries are
                generated from function names, which makes them easier than real searches.
              </p>
              <table className="w-full text-left tabular-nums">
                <caption className="sr-only">Hit@1 per codebase, from my research log</caption>
                <thead>
                  <tr className="text-text">
                    <th scope="col" className="py-1 pr-2 font-medium">Codebase</th>
                    <th scope="col" className="py-1 pr-2 font-medium text-right">Queries</th>
                    <th scope="col" className="py-1 pr-2 font-medium text-right">Fused</th>
                    <th scope="col" className="py-1 font-medium text-right">Reranked</th>
                  </tr>
                </thead>
                <tbody>
                  {data.headline.scoreboard.map((r) => (
                    <tr key={r.codebase} className="border-t border-border">
                      <th scope="row" className="py-1 pr-2 font-normal text-text">{r.codebase}</th>
                      <td className="py-1 pr-2 text-right">{r.queries}</td>
                      <td className="py-1 pr-2 text-right">{r.fusionOnly}%</td>
                      <td className="py-1 text-right text-text">{r.withRerank}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <h5 className="text-ui font-medium text-text">
                +{oneDecimal(NUMBERS.ablationGain)} points from the reranker, {data.headline.ablationShape.queries} queries
              </h5>
              <p className="text-pretty max-w-[62ch]">
                This is a separate, smaller test: {data.headline.ablation.length} codebases and{' '}
                {data.headline.ablationShape.queries} queries, run under {data.headline.ablationShape.configurations}{' '}
                setups. Adding Voyage rerank-2 raised average Hit@1 from{' '}
                {oneDecimal(NUMBERS.ablationWithoutRerank)}% to {oneDecimal(NUMBERS.ablationWithRerank)}%.{' '}
                {data.headline.ablation.filter((r) => r.queries === 'plain-English').length} of the{' '}
                {data.headline.ablation.length} used plain-English queries instead of generated ones.
              </p>
              <table className="w-full text-left tabular-nums">
                <caption className="sr-only">Hit@1 with and without the reranker, from my research log</caption>
                <thead>
                  <tr className="text-text">
                    <th scope="col" className="py-1 pr-2 font-medium">Codebase</th>
                    <th scope="col" className="py-1 pr-2 font-medium">Queries</th>
                    <th scope="col" className="py-1 pr-2 font-medium text-right">With</th>
                    <th scope="col" className="py-1 font-medium text-right">Without</th>
                  </tr>
                </thead>
                <tbody>
                  {data.headline.ablation.map((r) => (
                    <tr key={r.codebase} className="border-t border-border">
                      <th scope="row" className="py-1 pr-2 font-normal text-text">{r.codebase}</th>
                      <td className="py-1 pr-2">{r.queries}</td>
                      <td className="py-1 pr-2 text-right text-text">{r.withRerank}%</td>
                      <td className="py-1 text-right">{r.withoutRerank}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-2 min-w-0">
              <h5 className="text-ui font-medium text-text">The replay above</h5>
              <p className="text-pretty max-w-[62ch]">
                {data.replay.hitRule} The labels are my originals from that day, not the later corrections that pushed
                this run to 100%. Voyage&rsquo;s <Code>rerank-2</Code> on the same {v.total} queries went from {v.before} of{' '}
                {v.total} to {v.after} of {v.total}: {v.better} better, {v.worse} worse.
              </p>
              <ul className="flex flex-col gap-1">
                {REPLAY_FILES.map((f) => (
                  <li key={f} className="min-w-0">
                    <a
                      href={fileUrl(f)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all font-mono text-text underline underline-offset-4 decoration-border hover:decoration-text"
                    >
                      {f}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      </div>
    </SandboxFrame>
  );
}
