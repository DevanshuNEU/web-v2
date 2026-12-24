'use client';

/**
 * OverhearSandbox - replay one call from Overhear's gold set and watch it get
 * graded: what the agent said beside what it did, the three code checks
 * lighting up at the action that decides them, then the judge's flags, then
 * the score against the gold label.
 *
 * Everything replays src/data/sandbox/overhear.json (built by
 * scripts/sandbox/build-overhear.mjs from the public repo). The code checks
 * are recomputed live from the call's action log by a port of the repo's
 * reconciler; the judge's flags and the composite come from eval/report.json.
 */

import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Circle, X } from 'lucide-react';
import SandboxFrame from './SandboxFrame';
import {
  CODE_CHECKS,
  FAILURE_LABEL,
  TOOL_LABEL,
  actionsShown,
  checkStatesAt,
  codePoints,
  codeWeightPoints,
  data,
  decideChecks,
  describeResult,
  earlierCase,
  endOfLogStage,
  fmt2,
  headline,
  judgePoints,
  judgeStage,
  lastStage,
  nextActionLabel,
  reconcile,
  sameSet,
  sortEvents,
  type CheckState,
  type FailureCategory,
  type SampleCall,
} from '@/lib/sandbox/overhear';

const shortSha = (sha: string) => sha.slice(0, 7);
const reportDate = data.run.generatedAt.slice(0, 10);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "September 25" from an ISO timestamp, read in UTC like the report. */
const dayOf = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

function listFailures(f: FailureCategory[]): string {
  return f.length === 0 ? 'nothing' : f.map((c) => FAILURE_LABEL[c]).join(', ');
}

function StateMark({ state }: { state: CheckState }) {
  if (state === 'pass') {
    return (
      <span className="inline-flex items-center gap-1.5 text-success font-medium">
        <Check aria-hidden className="h-4 w-4 shrink-0" />
        Pass
      </span>
    );
  }
  if (state === 'fail') {
    return (
      <span className="inline-flex items-center gap-1.5 text-text font-medium">
        <X aria-hidden className="h-4 w-4 shrink-0" />
        Fail
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-text-tertiary">
      <Circle aria-hidden className="h-3.5 w-3.5 shrink-0" />
      Waiting
    </span>
  );
}

function YesNo({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return (
    <span className="inline-flex items-start gap-1.5">
      {ok ? (
        <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-success" />
      ) : (
        <X aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-text" />
      )}
      <span>{ok ? yes : no}</span>
    </span>
  );
}

/** What the screen reader hears after each click. */
function announce(call: SampleCall, stage: number): string {
  if (stage === 0) return '';
  const n = call.actionEvents.length;
  const sorted = sortEvents(call.actionEvents);
  const decisions = decideChecks(call.actionEvents);
  const settled = (pred: (at: number | 'end') => boolean) =>
    CODE_CHECKS.filter((c) => pred(decisions[c.key].at))
      .map((c) => `${c.label}: ${decisions[c.key].passed ? 'pass' : 'fail'}.`)
      .join(' ');
  if (stage <= n) {
    const e = sorted[stage - 1];
    return `Action ${stage} of ${n}: ${TOOL_LABEL[e.tool]}, ${describeResult(e)}. ${settled((at) => at === stage - 1)}`.trim();
  }
  if (stage === endOfLogStage(call)) return `Action log closed. ${settled((at) => at === 'end')}`.trim();
  if (stage === judgeStage(call)) return `My judge flagged: ${listFailures(call.predicted.failures)}.`;
  return `${call.predicted.composite} of 100, ${call.predicted.band}. My label: ${call.gold.band}.`;
}

export default function OverhearSandbox() {
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState(data.calls[0].id);
  const [stage, setStage] = useState(0);
  const call = data.calls.find((c) => c.id === selected) ?? data.calls[0];
  const head = useMemo(() => headline(), []);

  const sorted = useMemo(() => sortEvents(call.actionEvents), [call]);
  const decisions = useMemo(() => decideChecks(call.actionEvents), [call]);
  const verdicts = useMemo(() => reconcile(call.actionEvents), [call]);
  const states = checkStatesAt(call, stage);
  const shown = actionsShown(call, stage);
  const last = lastStage(call);
  const code = codePoints(verdicts);
  const judge = judgePoints(call.predicted.composite, code);
  const earlier = earlierCase(call.id);
  const n = call.actionEvents.length;

  const pick = (id: string) => {
    setSelected(id);
    setStage(0);
  };
  const advance = () => setStage((s) => (s >= last ? 0 : s + 1));

  const reveal = reduce
    ? {}
    : { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.18, ease: 'easeOut' as const } };

  const failuresMatch = sameSet(call.predicted.failures, call.gold.failures);
  const bandMatch = call.predicted.band === call.gold.band;

  return (
    <SandboxFrame
      slug="overhear"
      title="Step through one call from my eval"
      lede={
        <>
          Pick one of my test calls and step through the grading. You see what the agent said next to what it
          did. Code grades the action log, my LLM judge grades the words. The set is {data.source.framing.set}.
        </>
      }
      source={{ label: 'overhear on GitHub', href: data.source.repo }}
      note={
        <>
          {data.calls.length} of the {data.run.goldSetSize} calls in my gold set. The code checks rerun here from
          each call&rsquo;s action log. The judge&rsquo;s flags and scores come from my eval report of {reportDate}, repo at
          commit {shortSha(data.source.commit)}. I removed caller names and birth dates.
        </>
      }
    >
      <div className="flex flex-col gap-6 min-w-0">
        {/* What can I try */}
        <div className="flex flex-col gap-3">
          <h4 id="overhear-pick" className="text-ui font-medium text-text">
            Pick a call
          </h4>
          <div role="group" aria-labelledby="overhear-pick" className="flex flex-wrap gap-2">
            {data.calls.map((c) => {
              const on = c.id === call.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  data-testid="sandbox-overhear-option"
                  onClick={() => pick(c.id)}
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
          <p className="text-ui text-text-secondary text-pretty max-w-[62ch]">
            {call.why} Caller&rsquo;s goal: {call.callerGoal ?? 'not recorded'}.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="sandbox-overhear-run"
              onClick={advance}
              className="min-h-11 rounded-lg border border-border bg-surface px-4 py-2 text-ui font-medium text-text hover:border-text-secondary transition-colors"
            >
              {nextActionLabel(call, stage)}
            </button>
            {stage > 0 && stage < last ? (
              <button
                type="button"
                onClick={() => setStage(last)}
                className="min-h-11 rounded-lg px-3 py-2 text-ui text-text-secondary hover:text-text underline underline-offset-4 decoration-border"
              >
                Show every step
              </button>
            ) : null}
            <span className="text-ui text-text-secondary tabular-nums">
              Step {stage} of {last}
            </span>
          </div>
        </div>

        {/* What happened on this call: said versus did */}
        <div className="flex flex-wrap gap-x-6 gap-y-5">
          <div className="flex min-w-0 flex-1 basis-[260px] flex-col gap-2">
            <h4 className="text-ui font-medium text-text">What the agent said</h4>
            <ol className="flex flex-col gap-2">
              {call.transcript.map((line, i) => (
                <li key={i} className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-caption text-text-secondary">{line.role === 'agent' ? 'Agent' : 'Caller'}</span>
                  {line.redacted ? (
                    <span className="text-ui text-text-secondary text-pretty">
                      {line.content ? `${line.content} ` : ''}(name and date of birth removed)
                    </span>
                  ) : (
                    <span className="text-ui text-text text-pretty break-words">{line.content}</span>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div className="flex min-w-0 flex-1 basis-[260px] flex-col gap-2">
            <h4 className="text-ui font-medium text-text">What the agent did</h4>
            {n === 0 ? (
              <p className="text-ui text-text-secondary">No tool calls in this log.</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {sorted.slice(0, shown).map((e, i) => {
                  const decided = CODE_CHECKS.filter((c) => decisions[c.key].at === i);
                  return (
                    <motion.li key={e.id} {...reveal} className="flex flex-col gap-0.5 border-l border-border pl-3 min-w-0">
                      <span className="text-caption text-text-secondary tabular-nums">
                        Action {i + 1} of {n}
                      </span>
                      <span className="text-ui text-text">
                        {TOOL_LABEL[e.tool]}: <span className="font-medium">{describeResult(e)}</span>
                      </span>
                      {decided.map((c) => (
                        <span key={c.key} className="text-caption text-text-secondary text-pretty">
                          Decides &ldquo;{c.label}&rdquo;: {decisions[c.key].reason}
                        </span>
                      ))}
                    </motion.li>
                  );
                })}
                {shown < n ? (
                  <li className="text-ui text-text-tertiary pl-3 border-l border-border">
                    {n - shown} of {n} {n === 1 ? 'action' : 'actions'} left to replay
                  </li>
                ) : null}
              </ol>
            )}
          </div>
        </div>

        {/* The grade */}
        <div data-testid="sandbox-overhear-result" className="flex flex-col gap-5 border-t border-border pt-5">
          <div className="flex flex-col gap-2">
            <h4 className="text-ui font-medium text-text">
              Code checks, {codeWeightPoints()} of 100 points
            </h4>
            <ul className="flex flex-col gap-2">
              {CODE_CHECKS.map((c) => (
                <li key={c.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 min-w-0">
                  <span className="text-ui text-text min-w-0 flex-1 basis-[180px]">
                    {c.label}{' '}
                    <span className="text-text-secondary tabular-nums">
                      ({Math.round(data.run.weights[c.key] * 100)} points)
                    </span>
                  </span>
                  <span className="text-ui">
                    <StateMark state={states[c.key]} />
                  </span>
                </li>
              ))}
            </ul>
            {stage >= endOfLogStage(call) ? (
              <p className="text-ui text-text-secondary tabular-nums">
                Code points on this call: {code} of {codeWeightPoints()}.
              </p>
            ) : null}
          </div>

          {stage >= judgeStage(call) ? (
            <motion.div {...reveal} className="flex flex-col gap-2">
              <h4 className="text-ui font-medium text-text">My LLM judge, {100 - codeWeightPoints()} of 100 points</h4>
              <p className="text-ui text-text text-pretty">
                Flagged: <span className="font-medium">{listFailures(call.predicted.failures)}</span>.
              </p>
              <p className="text-ui text-text-secondary text-pretty tabular-nums">
                Its four dimensions scored {judge} of {100 - codeWeightPoints()}. That&rsquo;s the composite minus the
                code points. My report only keeps the four judge scores as this total.
              </p>
              {earlier ? (
                <p className="text-ui text-text-secondary text-pretty">
                  On {dayOf(data.earlierRun.generatedAt)}, on {data.earlierRun.goldSetSize} calls (report at commit{' '}
                  {shortSha(data.earlierRun.commit)}), my judge flagged only {listFailures(earlier.predicted.failures)}{' '}
                  and missed {listFailures(call.gold.failures.filter((f) => !earlier.predicted.failures.includes(f)))}.
                  The ID code check failed this call in both runs. In that run it matched my labels on{' '}
                  {data.earlierRun.identityAgreement.matches} of {data.earlierRun.identityAgreement.n} calls.
                </p>
              ) : null}
            </motion.div>
          ) : null}

          {stage >= last ? (
            <motion.div {...reveal} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-display text-title text-accent tabular-nums">
                  {call.predicted.composite} of 100
                </span>
                <span className="text-body text-text">{call.predicted.band}</span>
              </div>
              <p className="text-ui text-text-secondary text-pretty">
                My label: {call.gold.band}, failures: {listFailures(call.gold.failures)}.{' '}
                {call.labelSource === 'objective' ? 'This label follows from the action log.' : 'This label is my judgment call.'}
              </p>
              <ul className="flex flex-col gap-1.5 text-ui text-text">
                <li>
                  <YesNo ok={failuresMatch} yes="Flags match my label" no="Flags don’t match my label" />
                </li>
                <li>
                  <YesNo ok={bandMatch} yes="Band matches my label" no={`Band is ${call.predicted.band}, my label says ${call.gold.band}`} />
                </li>
              </ul>
            </motion.div>
          ) : null}

          <p aria-live="polite" className="sr-only">
            {announce(call, stage)}
          </p>
        </div>

        {/* Where the number comes from */}
        <details className="group border-t border-border pt-4">
          <summary className="min-h-11 cursor-pointer text-ui font-medium text-text flex items-center">
            Where my headline numbers come from
          </summary>
          <div className="flex flex-col gap-3 pt-2 text-ui text-text-secondary text-pretty max-w-[68ch]">
            <p>
              Recomputed here from the {head.calls} rows of my eval report, judged by {data.run.judge.model} at{' '}
              {data.run.judge.effort} effort. {data.source.framing.limits}
            </p>
            <ul className="flex flex-col gap-1.5 text-text tabular-nums">
              <li>
                {head.caught} of {head.planted} planted failures caught, {head.failureTypes} failure types,{' '}
                {head.calls} calls.
              </li>
              <li>Macro-F1 {fmt2(head.macroF1)}.</li>
              <li>
                Precision {fmt2(head.perCategory.hallucinated_slot.precision)} on invented slots and{' '}
                {fmt2(head.perCategory.wrong_provider.precision)} on wrong provider. That&rsquo;s where the judge
                over-flags.
              </li>
              <li>
                Self-consistency {fmt2(head.selfConsistency)} across {head.repeats} runs per call. That says the judge
                is stable, not that it&rsquo;s right.
              </li>
            </ul>
            <details>
              <summary className="min-h-11 cursor-pointer text-ui text-text flex items-center">
                Raw data for this call
              </summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-border p-3 text-caption font-mono text-text whitespace-pre-wrap break-all">
                {JSON.stringify({ trueSlots: call.trueSlots, actionEvents: sorted }, null, 2)}
              </pre>
            </details>
          </div>
        </details>
      </div>
    </SandboxFrame>
  );
}
