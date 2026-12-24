#!/usr/bin/env node
/**
 * build-callbudget.mjs: writes src/data/sandbox/callbudget.json for the
 * CallBudget sandbox, from a local clone of the public repo
 * github.com/DevanshuNEU/callbudget.
 *
 * Reads these files of the clone:
 *   data/boston_pharmacies.json   tracked. NPPES pharmacy records (names, ZIPs).
 *   data/shortage_calendar.json   tracked. The openFDA Adderall shortage window.
 *   README.md                     tracked. The reliability ablation table and the
 *                                 headline ECF wording ("~4.3", "~2.3", "47%").
 *   runs/ecf_curve.json           NOT tracked (runs/ is gitignored). Written by the
 *                                 tracked scripts/build_chart.py, which also draws the
 *                                 tracked figures/ecf_flywheel.png. Rerunning that
 *                                 script at the commit below (CALLBUDGET_OFFLINE=1)
 *                                 gives a byte-identical ecf_curve.json and PNG, so
 *                                 the values are reproducible from public code. The
 *                                 script checks the values against the README.
 *
 * The 19-pharmacy pool is rebuilt here the way the project builds it:
 * resolve(load_boston_pharmacies(limit=28)), keeping the first record per
 * lowercased name and ZIP (src/callbudget/data/identity.py).
 *
 * The clone may not exist on CI; the JSON it writes is committed.
 * Run from frontend/: node scripts/sandbox/build-callbudget.mjs
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLONE = '/Users/devanshu/Desktop/work/callbudget';
const REPO_URL = 'https://github.com/DevanshuNEU/callbudget';
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '../../src/data/sandbox/callbudget.json');

// scripts/build_chart.py and scripts/reliability_ablation.py both call
// load_boston_pharmacies(limit=28) and then resolve().
const RECORDS_READ = 28;
// ecf_curve() in src/callbudget/evals/grade.py: seeds=(1,2,3,4,5), and the
// shuffled baseline averages 400 random orders per seed.
const SEEDS = 5;
const SHUFFLES = 400;
// The history level the site's "4.3 to 2.3 (47%)" headline quotes.
const HEADLINE_LEVEL = 15;

function git(...args) {
  return execFileSync('git', ['-C', CLONE, ...args], { encoding: 'utf8' }).trim();
}

function isTracked(path) {
  return git('ls-files', '--', path) === path;
}

function read(path) {
  return readFileSync(join(CLONE, path), 'utf8');
}

function fail(message) {
  throw new Error(`build-callbudget: ${message}`);
}

const commit = git('rev-parse', 'HEAD');

// Pharmacies: the first 28 NPPES records, deduplicated on (name, ZIP).
const records = JSON.parse(read('data/boston_pharmacies.json')).slice(0, RECORDS_READ);
const seen = new Map();
for (const r of records) {
  const key = `${r.name.trim().toLowerCase()}|${r.zip}`;
  if (!seen.has(key)) seen.set(key, { name: r.name, zip: r.zip });
}
const pharmacies = [...seen.values()];

const shortage = JSON.parse(read('data/shortage_calendar.json'));

// The ECF curve.
const curve = JSON.parse(read('runs/ecf_curve.json'));
if (curve.n_pharmacies !== pharmacies.length) {
  fail(`ecf_curve.json has ${curve.n_pharmacies} pharmacies, the rebuilt pool has ${pharmacies.length}`);
}
if (curve.levels.length !== curve.baseline.length || curve.levels.length !== curve.learned.length) {
  fail('ecf_curve.json arrays differ in length');
}
const round4 = (x) => Math.round(x * 10000) / 10000;
const levels = curve.levels.map((h, i) => ({
  historyPerPharmacy: h,
  shuffled: round4(curve.baseline[i]),
  ranker: round4(curve.learned[i]),
}));

// The reliability ablation table, from the README.
const readme = read('README.md');
const rowRe = /^\|\s*(\d+)\s*\|\s*([\d.]+)%\s*\|\s*([\d.]+)%\s*\|\s*([\d.]+)%\s*\|$/gm;
const tableStart = readme.indexOf('| Samples | False "in stock" | Abstained | Decided accuracy |');
if (tableStart < 0) fail('README reliability table not found');
const tableText = readme.slice(tableStart, readme.indexOf('\n\n', tableStart));
const votes = [...tableText.matchAll(rowRe)].map((m) => ({
  samples: Number(m[1]),
  falseInStockPct: Number(m[2]),
  abstainedPct: Number(m[3]),
  decidedAccuracyPct: Number(m[4]),
}));
if (votes.map((v) => v.samples).join(',') !== '1,3,5') fail('expected vote rows 1, 3, 5');
const ablation = readme.match(/\((\d+) pharmacies x (\d+) trials, (\d+) calls\)/);
if (!ablation) fail('README ablation size line not found');
const misread = readme.match(/unreliable extractor \((\d+)% misread\)/);
if (!misread) fail('README misread rate not found');

// The headline the README states must be what the curve says.
const head = levels.find((l) => l.historyPerPharmacy === HEADLINE_LEVEL);
const pct = Math.round(((head.shuffled - head.ranker) / head.shuffled) * 100);
for (const [needle, ok] of [
  ['~4.3 calls', head.shuffled.toFixed(1) === '4.3'],
  ['toward ~2.3', head.ranker.toFixed(1) === '2.3'],
  ['about\n47% fewer', pct === 47],
]) {
  if (!readme.includes(needle)) fail(`README no longer says "${needle}"`);
  if (!ok) fail(`curve disagrees with README "${needle}"`);
}

const files = [
  'data/boston_pharmacies.json',
  'data/shortage_calendar.json',
  'README.md',
  'scripts/build_chart.py',
  'scripts/reliability_ablation.py',
  'figures/ecf_flywheel.png',
  'runs/ecf_curve.json',
].map((path) => ({ path, tracked: isTracked(path) }));

const out = {
  source: {
    repo: REPO_URL,
    commit,
    files,
    note:
      'runs/ecf_curve.json is gitignored in the public repo. It is the output of the tracked ' +
      'scripts/build_chart.py, which also renders the tracked figures/ecf_flywheel.png; rerunning ' +
      `that script at ${commit.slice(0, 7)} with CALLBUDGET_OFFLINE=1 reproduces both byte for byte. ` +
      'The vote table is copied from README.md, which matches scripts/reliability_ablation.py rerun at the same commit.',
    framing: [
      'simulated',
      '19-pharmacy Boston pool',
      '4.3 to 2.3 expected calls',
      'call outcomes are synthetic',
      'Real inputs are NPPES pharmacies, RxNorm and the FDA shortage window; call outcomes are synthetic, with zero PHI.',
    ],
  },
  drug: {
    name: 'Adderall XR 20 mg',
    rxcui: curve.rxcui,
    shortageStart: shortage.start,
    shortageSource: shortage.source,
  },
  pool: {
    recordsRead: RECORDS_READ,
    dedupKey: 'name and ZIP',
    pharmacies,
  },
  ecf: {
    seeds: SEEDS,
    shufflesPerSeed: SHUFFLES,
    headlineLevel: HEADLINE_LEVEL,
    levels,
  },
  votes: {
    misreadPct: Number(misread[1]),
    pharmacies: Number(ablation[1]),
    trialsPerPharmacy: Number(ablation[2]),
    calls: Number(ablation[3]),
    rows: votes,
  },
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${OUT} (${pharmacies.length} pharmacies, ${levels.length} levels, ${votes.length} vote rows)`);
