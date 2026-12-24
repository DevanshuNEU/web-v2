'use client';

/**
 * CallBudgetSandbox - compare expected calls to find a drug in shortage under
 * a shuffled call order and under CallBudget's ranker, as call history grows.
 *
 * Replays the project's simulation export (19 real Boston pharmacies from
 * NPPES, synthetic call outcomes) plus its self-consistency vote table. All
 * numbers come from src/data/sandbox/callbudget.json; the selection and
 * formatting logic lives in src/lib/sandbox/callbudget.ts.
 */

import { useId, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import SandboxFrame from './SandboxFrame';
import {
  data,
  cellCount,
  cellFills,
  formatCalls,
  formatCallsExact,
  formatPct,
  historyLevels,
  isLastLevel,
  levelAt,
  nextLevel,
  percentFewer,
  readsLabel,
  resultSentence,
  voteRow,
  voteSamples,
} from '@/lib/sandbox/callbudget';

const SLUG = 'callbudget';

function optionClass(selected: boolean) {
  return [
    'min-h-11 min-w-11 px-3 rounded-lg border text-ui tabular-nums',
    selected
      ? 'bg-accent-fill text-on-accent border-transparent'
      : 'border-border text-text hover:bg-surface',
  ].join(' ');
}

function CallsRow({ label, calls, strong, cells, animate }: {
  label: string;
  calls: number;
  strong: boolean;
  cells: number;
  animate: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-ui text-text min-w-0">{label}</span>
        <span className="shrink-0">
          <span className="font-display text-title tabular-nums text-text">{formatCalls(calls)}</span>{' '}
          <span className="text-ui text-text-secondary">calls</span>
        </span>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {cellFills(calls, cells).map((fill, i) => (
          <div key={i} className="h-3 flex-1 rounded-sm border border-border overflow-hidden">
            <div
              className={[
                'h-full',
                strong ? 'bg-text' : 'bg-text-tertiary',
                animate ? 'transition-[width] duration-200 ease-out' : '',
              ].join(' ')}
              style={{ width: `${fill * 100}%` }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CallBudgetSandbox() {
  const reduced = useReducedMotion();
  const historyLabelId = useId();
  const votesLabelId = useId();
  const [history, setHistory] = useState(data.ecf.headlineLevel);
  const [reads, setReads] = useState(() => (voteSamples().includes(3) ? 3 : voteSamples()[0]));

  const level = levelAt(history);
  const cells = cellCount();
  const vote = voteRow(reads);
  const last = isLastLevel(history);
  const safe = vote.falseInStockPct === 0;
  const pool = data.pool.pharmacies.length;

  return (
    <SandboxFrame
      slug={SLUG}
      title="Count the calls to find the drug"
      lede={
        <>
          My simulation searches {pool} real Boston pharmacies for {data.drug.name}. Pick how many
          past calls my ranker learned from, then compare it with calling in a shuffled order.
        </>
      }
      note={<>Simulated. The pharmacies are real NPPES records. The call outcomes are synthetic, and there’s zero PHI.</>}
      source={{ label: 'callbudget on GitHub', href: data.source.repo }}
    >
      <div className="flex flex-col gap-6 min-w-0">
        <div className="flex flex-col gap-3">
          <p id={historyLabelId} className="text-ui text-text-secondary">
            Past calls my ranker learned from, per pharmacy
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-labelledby={historyLabelId} className="flex flex-wrap gap-2">
              {historyLevels().map((h) => (
                <button
                  key={h}
                  type="button"
                  data-testid={`sandbox-${SLUG}-option`}
                  aria-pressed={h === history}
                  aria-label={`${h} past ${h === 1 ? 'call' : 'calls'} per pharmacy`}
                  onClick={() => setHistory(h)}
                  className={optionClass(h === history)}
                >
                  {h}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid={`sandbox-${SLUG}-run`}
              onClick={() => setHistory(nextLevel(history))}
              className="min-h-11 px-4 rounded-lg border border-border text-ui text-text hover:bg-surface"
            >
              {last ? 'Clear call history' : 'Add call history'}
            </button>
          </div>
        </div>

        <div data-testid={`sandbox-${SLUG}-result`} className="flex flex-col gap-4 min-w-0">
          <p className="text-ui text-text-secondary">
            Expected calls to find {data.drug.name}, simulated
          </p>
          <CallsRow label="Shuffled order" calls={level.shuffled} strong={false} cells={cells} animate={!reduced} />
          <CallsRow label="My ranker" calls={level.ranker} strong cells={cells} animate={!reduced} />
          <p aria-live="polite" className="text-body text-text text-pretty">
            {resultSentence(level)}
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-5">
          <p id={votesLabelId} className="text-ui font-medium text-text">
            Reading “in stock” off a call
          </p>
          <p className="text-ui text-text-secondary text-pretty">
            I rigged the extractor to misread {data.votes.misreadPct}% of answers. It reads each answer
            several times and abstains when the reads disagree. {data.votes.calls} simulated calls,{' '}
            {data.votes.trialsPerPharmacy} at each of {data.votes.pharmacies} pharmacies.
          </p>
          <div role="group" aria-labelledby={votesLabelId} className="flex flex-wrap gap-2">
            {voteSamples().map((n) => (
              <button
                key={n}
                type="button"
                data-testid={`sandbox-${SLUG}-vote`}
                aria-pressed={n === reads}
                onClick={() => setReads(n)}
                className={optionClass(n === reads)}
              >
                {readsLabel(n)}
              </button>
            ))}
          </div>
          <dl aria-live="polite" className="flex flex-wrap gap-x-8 gap-y-3">
            <div className="flex flex-col">
              <dt className="text-ui text-text-secondary">False “in stock”</dt>
              <dd className="flex items-center gap-1.5 text-ui text-text">
                {safe ? (
                  <Check aria-hidden="true" className="size-4 text-success" />
                ) : (
                  <X aria-hidden="true" className="size-4 text-text" />
                )}
                <span className="font-display text-lead tabular-nums">{formatPct(vote.falseInStockPct)}</span>
                <span className="text-text-secondary">{safe ? 'safe' : 'unsafe'}</span>
              </dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-ui text-text-secondary">Abstained</dt>
              <dd className="font-display text-lead tabular-nums text-text">{formatPct(vote.abstainedPct)}</dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-ui text-text-secondary">Right when it answered</dt>
              <dd className="font-display text-lead tabular-nums text-text">{formatPct(vote.decidedAccuracyPct)}</dd>
            </div>
          </dl>
        </div>

        <details className="border-t border-border pt-4 text-ui text-text-secondary">
          <summary className="min-h-11 flex items-center cursor-pointer text-text">
            Where these numbers come from
          </summary>
          <div className="flex flex-col gap-4 pt-2 min-w-0">
            <p className="text-pretty">
              Each value is the mean of {data.ecf.seeds} seeded simulated worlds. The shuffled order is
              the mean of {data.ecf.shufflesPerSeed} random call orders per world. My ranker calls in
              order of predicted stock, from a model trained on the logged calls. The real inputs are
              NPPES pharmacies, RxNorm {data.drug.rxcui} and the openFDA shortage window starting{' '}
              {data.drug.shortageStart}. The call outcomes are synthetic.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <caption className="sr-only">Expected calls to find the drug by call history, simulated</caption>
                <thead>
                  <tr className="text-text">
                    <th scope="col" className="py-1 pr-3 font-normal">Past calls</th>
                    <th scope="col" className="py-1 pr-3 font-normal">Shuffled</th>
                    <th scope="col" className="py-1 pr-3 font-normal">My ranker</th>
                    <th scope="col" className="py-1 font-normal">Fewer calls</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ecf.levels.map((l) => (
                    <tr key={l.historyPerPharmacy} className="border-t border-border">
                      <td className="py-1 pr-3">{l.historyPerPharmacy}</td>
                      <td className="py-1 pr-3">{formatCallsExact(l.shuffled)}</td>
                      <td className="py-1 pr-3">{formatCallsExact(l.ranker)}</td>
                      <td className="py-1">{percentFewer(l)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-pretty break-words">
              From <span className="font-mono">runs/ecf_curve.json</span>, written by{' '}
              <span className="font-mono">scripts/build_chart.py</span> at commit{' '}
              <span className="font-mono">{data.source.commit.slice(0, 7)}</span>. I never committed
              that file. Rerunning the script at that commit reproduces it, and the README chart, byte
              for byte. The vote table is the one in my README.
            </p>
            <details>
              <summary className="min-h-11 flex items-center cursor-pointer text-text">
                The {pool} pharmacies
              </summary>
              <p className="pb-2 text-pretty">
                NPPES business records: the first {data.pool.recordsRead} in my cache, with duplicates
                merged by {data.pool.dedupKey}. Names are as NPPES lists them.
              </p>
              <ul className="flex flex-col gap-1">
                {data.pool.pharmacies.map((p) => (
                  <li key={`${p.name}-${p.zip}`} className="flex justify-between gap-3 min-w-0">
                    <span className="min-w-0 break-words text-text">{p.name}</span>
                    <span className="shrink-0 tabular-nums">{p.zip}</span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </details>
      </div>
    </SandboxFrame>
  );
}
