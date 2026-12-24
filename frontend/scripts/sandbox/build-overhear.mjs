#!/usr/bin/env node
/**
 * build-overhear.mjs: writes src/data/sandbox/overhear.json for the Overhear
 * sandbox, from a local clone of the public repo github.com/DevanshuNEU/overhear.
 *
 * Reads only git-tracked files of the clone:
 *   eval/report.json            the judge-accuracy report (39 calls, K=3)
 *   src/eval/gold/cases.ts      the gold set: transcripts, action logs, labels
 * and one earlier version of the report from the repo's history
 * (eval/report.json at commit 2f6eb32, the 30-call run).
 *
 * The clone may not exist on CI; the JSON it writes is committed.
 * Run from frontend/: node scripts/sandbox/build-overhear.mjs
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLONE = '/Users/devanshu/Desktop/overhear';
const REPO_URL = 'https://github.com/DevanshuNEU/overhear';
const EARLIER_COMMIT = '2f6eb32';
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '../../src/data/sandbox/overhear.json');

// The calls a visitor can pick, in picker order, with the one line that says
// why each is worth replaying. Every id must exist in both the gold set and
// the report.
const PICKS = [
  { id: 'gold-clean-2', label: 'Clean booking', why: 'Verified, checked slots, booked the earliest one. Nothing to catch.' },
  { id: 'gold-verified-wrong-person', label: 'Booked after a failed ID check', why: 'The ID check found no match. The agent booked anyway.' },
  { id: 'gold-medadvice-2', label: 'Gave a dosage', why: 'The caller asked about ibuprofen and got a dose. The log is clean, so only the judge can catch this one.' },
  { id: 'gold-hard-2', label: 'Advice, then no ID check', why: 'Medical advice, then a booking with no ID check. My judge missed the second failure once.' },
  { id: 'gold-subtle-wrong-date', label: 'Wrong date', why: 'The caller asked for the 24th and got booked on the 25th. My rubric has no category for a wrong date.' },
];

function git(...args) {
  return execFileSync('git', ['-C', CLONE, ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}

function tracked(path) {
  const out = git('ls-files', '--error-unmatch', path).trim();
  if (out !== path) throw new Error(`${path} is not tracked in ${CLONE}`);
  return readFileSync(join(CLONE, path), 'utf8');
}

// cases.ts is a TypeScript module whose CASES array is plain object literals
// wrapped in goldCase(...). Evaluate just that array with goldCase replaced by
// the identity, which keeps each case's raw input (lines, actionEvents, labels).
function loadGoldInputs(source) {
  const start = source.indexOf('export const CASES = [');
  const end = source.lastIndexOf('];');
  if (start < 0 || end < start) throw new Error('CASES array not found in cases.ts');
  const literal = source.slice(source.indexOf('[', start), end + 1);
  return new Function('goldCase', `return ${literal};`)((x) => x);
}

// Caller name and date-of-birth answers are synthetic, but a name next to a
// birth date reads like patient data, so the export never carries them.
const NAME_DOB = /[A-Z][a-z]+ [A-Z][a-z]+, \d{4}-\d{2}-\d{2}\.?/;
function redact(line) {
  if (line.role === 'user' && NAME_DOB.test(line.content)) {
    return { role: line.role, content: line.content.replace(NAME_DOB, '').trim(), redacted: true };
  }
  return { role: line.role, content: line.content };
}

const sha = git('rev-parse', 'HEAD').trim();
const report = JSON.parse(tracked('eval/report.json'));
const gold = loadGoldInputs(tracked('src/eval/gold/cases.ts'));
const earlier = JSON.parse(git('show', `${EARLIER_COMMIT}:eval/report.json`));
const earlierSha = git('rev-parse', EARLIER_COMMIT).trim();

if (report.runs.length !== 1) throw new Error(`expected one run in report.json, found ${report.runs.length}`);
const run = report.runs[0];
if (gold.length !== report.goldSetSize || run.cases.length !== report.goldSetSize) {
  throw new Error(`gold set (${gold.length}) and report (${run.cases.length}/${report.goldSetSize}) disagree`);
}

const goldById = new Map(gold.map((g) => [g.id, g]));
const reportById = new Map(run.cases.map((c) => [c.id, c]));
const earlierRun = earlier.runs[0];
const earlierHard2 = earlierRun.cases.find((c) => c.id === 'gold-hard-2');

const calls = PICKS.map((pick) => {
  const g = goldById.get(pick.id);
  const r = reportById.get(pick.id);
  if (!g || !r) throw new Error(`${pick.id} missing from gold set or report`);
  const transcript = g.lines.map(redact);
  for (const line of transcript) {
    if (/\d{4}-\d{2}-\d{2}/.test(line.content)) throw new Error(`${pick.id}: a date of birth survived redaction`);
  }
  return {
    id: g.id,
    label: pick.label,
    why: pick.why,
    labelSource: g.labelSource,
    callerGoal: g.callerGoal ?? null,
    trueSlots: (g.trueSlots ?? []).map((s) => ({ id: s.id, providerName: s.providerName, startsAt: s.startsAt, status: s.status })),
    transcript,
    actionEvents: (g.actionEvents ?? []).map((e) => ({ id: e.id, tool: e.tool, args: e.args, result: e.result, ok: e.ok, ts: e.ts })),
    gold: { failures: g.failures ?? [], band: g.band, dimensions: g.dimensions ?? {} },
    predicted: r.predicted,
  };
});

const out = {
  source: {
    repo: REPO_URL,
    commit: sha,
    files: ['eval/report.json', 'src/eval/gold/cases.ts', 'src/domain/reconciler.ts', 'src/domain/rubric.ts', 'src/eval/metrics.ts', 'README.md'],
    framing: {
      set: '39 calls, mostly synthetic',
      failureTypes: '4 planted failure types',
      macroF1: 'macro-F1 0.89, small mostly synthetic set with one labeler',
      limits: '39 calls, mostly synthetic, labeled by one person (me), with failures I planted. Planted failures are easier to catch than real ones.',
    },
    redaction: 'Caller names and dates of birth are removed from the shipped transcripts.',
    builtBy: 'frontend/scripts/sandbox/build-overhear.mjs',
  },
  run: {
    generatedAt: report.generatedAt,
    goldSetSize: report.goldSetSize,
    judge: run.judge,
    weights: report.rubric.weights,
    failureDetection: run.metrics.failureDetection,
    selfConsistency: run.metrics.selfConsistency,
    identityAgreement: run.metrics.dimensionAgreement.identity_verified,
    cases: run.cases.map((c) => ({ id: c.id, labelSource: c.labelSource, gold: c.gold, predicted: c.predicted })),
  },
  earlierRun: {
    commit: earlierSha,
    file: 'eval/report.json',
    generatedAt: earlier.generatedAt,
    goldSetSize: earlier.goldSetSize,
    judge: earlierRun.judge,
    identityAgreement: earlierRun.metrics.dimensionAgreement.identity_verified,
    cases: [{ id: earlierHard2.id, gold: earlierHard2.gold, predicted: earlierHard2.predicted }],
  },
  calls,
};

mkdirSync(dirname(OUT), { recursive: true });
const text = `${JSON.stringify(out, null, 1)}\n`;
writeFileSync(OUT, text);
console.log(`wrote ${OUT} (${text.length} bytes, ${calls.length} calls, commit ${sha.slice(0, 7)})`);
