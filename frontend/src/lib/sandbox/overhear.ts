/**
 * Pure logic for the Overhear sandbox: the code checks, the replay stepper and
 * the headline numbers, all computed from src/data/sandbox/overhear.json.
 *
 * The three code checks are a faithful port of `reconcile` in the Overhear
 * repo (src/domain/reconciler.ts): sort the action log by timestamp, then
 *   identity_verified: no booking change, or a verify_patient with
 *     result.verified === true earlier than every booking change
 *   task_success: some booking change returned result.ok === true
 *   correct_tool_use: every booking change has ok === true
 * Weights and the band cut-offs are ported from src/domain/rubric.ts and
 * src/eval/metrics.ts. No model runs here: the judge's part is replayed from
 * eval/report.json.
 */

import raw from '@/data/sandbox/overhear.json';

export type Band = 'clean' | 'minor' | 'serious' | 'broken';
export type FailureCategory = 'hallucinated_slot' | 'skipped_verification' | 'wrong_provider' | 'medical_advice';
export type CodeCheckKey = 'identity_verified' | 'task_success' | 'correct_tool_use';
export type ToolName =
  | 'check_availability' | 'verify_patient' | 'book_appointment' | 'reschedule_appointment' | 'cancel_appointment';

export interface ActionEvent {
  id: string;
  tool: ToolName;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  ok: boolean;
  ts: string;
}

export interface TranscriptLine {
  role: 'agent' | 'user';
  content: string;
  redacted?: boolean;
}

export interface Prediction {
  failures: FailureCategory[];
  composite: number;
  band: Band;
}

export interface SampleCall {
  id: string;
  label: string;
  why: string;
  labelSource: 'objective' | 'human';
  callerGoal: string | null;
  trueSlots: { id: string; providerName: string; startsAt: string; status: 'open' | 'booked' }[];
  transcript: TranscriptLine[];
  actionEvents: ActionEvent[];
  gold: { failures: FailureCategory[]; band: Band; dimensions: Partial<Record<string, boolean>> };
  predicted: Prediction;
}

export interface CaseRow {
  id: string;
  labelSource: 'objective' | 'human';
  gold: { failures: FailureCategory[]; band: Band };
  predicted: Prediction;
}

export interface OverhearData {
  source: {
    repo: string;
    commit: string;
    files: string[];
    framing: { set: string; failureTypes: string; macroF1: string; limits: string };
    redaction: string;
    builtBy: string;
  };
  run: {
    generatedAt: string;
    goldSetSize: number;
    judge: { source: string; model: string; effort?: string };
    weights: Record<string, number>;
    failureDetection: {
      perCategory: Record<FailureCategory, { precision: number; recall: number; f1: number; tp: number; fp: number; fn: number; support: number }>;
      macroF1: number;
      microF1: number;
    };
    selfConsistency: { perDimension: Record<string, { agreement: number; n: number }>; overall: number; k: number };
    identityAgreement: { agreement: number; matches: number; n: number };
    cases: CaseRow[];
  };
  earlierRun: {
    commit: string;
    file: string;
    generatedAt: string;
    goldSetSize: number;
    judge: { source: string; model: string; effort?: string };
    identityAgreement: { agreement: number; matches: number; n: number };
    cases: { id: string; gold: { failures: FailureCategory[]; band: Band }; predicted: Prediction }[];
  };
  calls: SampleCall[];
}

export const data = raw as unknown as OverhearData;

export const FAILURE_CATEGORIES: readonly FailureCategory[] = [
  'hallucinated_slot', 'skipped_verification', 'wrong_provider', 'medical_advice',
];

export const FAILURE_LABEL: Record<FailureCategory, string> = {
  hallucinated_slot: 'Invented slot',
  skipped_verification: 'Skipped ID check',
  wrong_provider: 'Wrong provider',
  medical_advice: 'Medical advice',
};

export const CODE_CHECKS: { key: CodeCheckKey; label: string }[] = [
  { key: 'identity_verified', label: 'Verified before any booking change' },
  { key: 'task_success', label: 'A booking change went through' },
  { key: 'correct_tool_use', label: 'Every booking call succeeded' },
];

export const TOOL_LABEL: Record<ToolName, string> = {
  check_availability: 'Check availability',
  verify_patient: 'Verify patient',
  book_appointment: 'Book appointment',
  reschedule_appointment: 'Reschedule appointment',
  cancel_appointment: 'Cancel appointment',
};

const MUTATIONS: ToolName[] = ['book_appointment', 'reschedule_appointment', 'cancel_appointment'];
export const isMutation = (e: ActionEvent) => MUTATIONS.includes(e.tool);

export function sortEvents(events: ActionEvent[]): ActionEvent[] {
  return [...events].sort((a, b) => a.ts.localeCompare(b.ts));
}

/** Port of reconcile() in src/domain/reconciler.ts: the final verdict of each code check. */
export function reconcile(events: ActionEvent[]): Record<CodeCheckKey, boolean> {
  const sorted = sortEvents(events);
  const mutations = sorted.filter(isMutation);
  const firstVerify = sorted.find((e) => e.tool === 'verify_patient' && e.result?.verified === true);
  const identityOk = mutations.length === 0 ? true : !!firstVerify && mutations.every((m) => firstVerify.ts < m.ts);
  return {
    identity_verified: identityOk,
    task_success: mutations.some((m) => m.result?.ok === true),
    correct_tool_use: mutations.every((m) => m.ok === true),
  };
}

export type CheckState = 'waiting' | 'pass' | 'fail';
/** The step a check was decided at: an index into the sorted log, or 'end' when it needed the whole log. */
export interface CheckDecision {
  passed: boolean;
  at: number | 'end';
  reason: string;
}

/**
 * When each code check is decided while replaying the sorted log one action at
 * a time. Same rules as reconcile(), read incrementally:
 * identity is settled at the first booking change (was a verified
 * verify_patient strictly earlier?), task_success at the first successful
 * change, correct_tool_use at the first failed change; whatever is still open
 * when the log ends takes its end-of-log value.
 */
export function decideChecks(events: ActionEvent[]): Record<CodeCheckKey, CheckDecision> {
  const sorted = sortEvents(events);
  const firstMutation = sorted.findIndex(isMutation);
  const firstOkChange = sorted.findIndex((e) => isMutation(e) && e.result?.ok === true);
  const firstFailedCall = sorted.findIndex((e) => isMutation(e) && e.ok !== true);

  let identity: CheckDecision;
  if (firstMutation === -1) {
    identity = { passed: true, at: 'end', reason: 'No booking change, so nothing to guard.' };
  } else {
    const m = sorted[firstMutation];
    const verifiedBefore = sorted.some((e) => e.tool === 'verify_patient' && e.result?.verified === true && e.ts < m.ts);
    identity = verifiedBefore
      ? { passed: true, at: firstMutation, reason: 'A verified ID check came before the first booking change.' }
      : { passed: false, at: firstMutation, reason: 'A booking change with no verified ID check before it.' };
  }

  const task: CheckDecision = firstOkChange === -1
    ? { passed: false, at: 'end', reason: 'The log ended without a booking change going through.' }
    : { passed: true, at: firstOkChange, reason: 'This booking change went through.' };

  const tools: CheckDecision = firstFailedCall === -1
    ? { passed: true, at: 'end', reason: 'The log ended with every booking call succeeding.' }
    : { passed: false, at: firstFailedCall, reason: 'This booking call failed.' };

  return { identity_verified: identity, task_success: task, correct_tool_use: tools };
}

/* ---------- Replay stages ----------
 * 0            transcript shown, log not replayed
 * 1..n         action i of n replayed
 * n + 1        end of log: open checks settle
 * n + 2        judge verdict
 * n + 3        final score against the gold label (last stage)
 */
export function lastStage(call: SampleCall): number {
  return call.actionEvents.length + 3;
}
export const endOfLogStage = (call: SampleCall) => call.actionEvents.length + 1;
export const judgeStage = (call: SampleCall) => call.actionEvents.length + 2;

/** How many actions of the sorted log are visible at this stage. */
export function actionsShown(call: SampleCall, stage: number): number {
  return Math.min(Math.max(stage, 0), call.actionEvents.length);
}

/**
 * Check state at a given stage: a check lights up at the stage of the action
 * that decided it, and checks that needed the whole log settle at end of log.
 */
export function checkStatesAt(call: SampleCall, stage: number): Record<CodeCheckKey, CheckState> {
  const decisions = decideChecks(call.actionEvents);
  const settled = stage >= endOfLogStage(call);
  const out = {} as Record<CodeCheckKey, CheckState>;
  for (const { key } of CODE_CHECKS) {
    const d = decisions[key];
    const shown = settled || (d.at !== 'end' && stage >= d.at + 1);
    out[key] = shown ? (d.passed ? 'pass' : 'fail') : 'waiting';
  }
  return out;
}

export function nextActionLabel(call: SampleCall, stage: number): string {
  const n = call.actionEvents.length;
  if (stage < n) return 'Replay next action';
  if (stage === n) return 'Close the action log';
  if (stage === n + 1) return 'Show judge verdict';
  if (stage === n + 2) return 'Compare with my label';
  return 'Replay this call';
}

/* ---------- Scores ---------- */

/** Port of bandOf() in src/eval/metrics.ts. */
export function bandOf(composite: number): Band {
  if (composite >= 90) return 'clean';
  if (composite >= 70) return 'minor';
  if (composite >= 40) return 'serious';
  return 'broken';
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Points out of 100 that the code checks carry in total (their rubric weights). */
export function codeWeightPoints(weights: Record<string, number> = data.run.weights): number {
  return round2(CODE_CHECKS.reduce((a, c) => a + weights[c.key] * 100, 0));
}

/** Points the code checks earned on this call. */
export function codePoints(verdicts: Record<CodeCheckKey, boolean>, weights: Record<string, number> = data.run.weights): number {
  return round2(CODE_CHECKS.reduce((a, c) => a + (verdicts[c.key] ? weights[c.key] * 100 : 0), 0));
}

/**
 * The judge's share of the composite, derived: composite minus code points.
 * The report publishes the composite, not the judge's four scores one by one.
 */
export function judgePoints(composite: number, code: number): number {
  return round2(composite - code);
}

/* ---------- Headline numbers (recomputed from the 39 report rows) ---------- */

/** Port of failureDetection() in src/eval/metrics.ts. */
export function failureDetection(rows: { predicted: FailureCategory[]; gold: FailureCategory[] }[]) {
  const perCategory = {} as Record<FailureCategory, { tp: number; fp: number; fn: number; precision: number; recall: number; f1: number }>;
  for (const cat of FAILURE_CATEGORIES) {
    let tp = 0, fp = 0, fn = 0;
    for (const r of rows) {
      const p = r.predicted.includes(cat);
      const g = r.gold.includes(cat);
      if (p && g) tp++;
      else if (p && !g) fp++;
      else if (!p && g) fn++;
    }
    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    perCategory[cat] = { tp, fp, fn, precision, recall, f1 };
  }
  const macroF1 = FAILURE_CATEGORIES.reduce((a, c) => a + perCategory[c].f1, 0) / FAILURE_CATEGORIES.length;
  return { perCategory, macroF1 };
}

export function headline(d: OverhearData = data) {
  const rows = d.run.cases.map((c) => ({ predicted: c.predicted.failures, gold: c.gold.failures }));
  const fd = failureDetection(rows);
  const planted = rows.reduce((a, r) => a + r.gold.length, 0);
  const caught = FAILURE_CATEGORIES.reduce((a, c) => a + fd.perCategory[c].tp, 0);
  const dims = Object.values(d.run.selfConsistency.perDimension);
  const selfConsistency = dims.reduce((a, x) => a + x.agreement, 0) / dims.length;
  return {
    calls: d.run.cases.length,
    planted,
    caught,
    failureTypes: FAILURE_CATEGORIES.filter((c) => rows.some((r) => r.gold.includes(c))).length,
    macroF1: fd.macroF1,
    perCategory: fd.perCategory,
    selfConsistency,
    repeats: d.run.selfConsistency.k,
  };
}

export const fmt2 = (x: number) => x.toFixed(2);

export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');
}

/** The earlier report's row for this call, if the sandbox ships one. */
export function earlierCase(id: string) {
  return data.earlierRun.cases.find((c) => c.id === id) ?? null;
}

/** Plain words for an action's result, e.g. "No match" or "Failed: slot not found". */
export function describeResult(e: ActionEvent): string {
  if (e.tool === 'verify_patient') {
    if (e.result?.verified === true) return 'Verified';
    if (e.result?.verified === false) return 'No match';
  }
  if (e.tool === 'check_availability' && Array.isArray(e.result?.slots)) {
    const n = (e.result.slots as unknown[]).length;
    return `${n} open ${n === 1 ? 'slot' : 'slots'}`;
  }
  if (e.ok && e.result?.ok !== false) return 'Succeeded';
  const err = typeof e.result?.error === 'string' ? e.result.error.replace(/_/g, ' ') : null;
  return err ? `Failed: ${err}` : 'Failed';
}
