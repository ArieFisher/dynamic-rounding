#!/usr/bin/env node
/**
 * Self-test for scripts/sprint-plan.js, the sprint folder validator.
 *
 * Checks invented sprint folders against hand-worked results, then runs the
 * script on a scratch repository to check its exit codes.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { checkSprint, branchPrefixes } = require('./sprint-plan.js');

const SCRIPT = path.join(__dirname, 'sprint-plan.js');
const PREFIXES = ['feature', 'fix', 'chore', 'refactor', 'plan', 'docs'];
let failures = 0;

function fail(name, detail) {
  failures++;
  console.error(`FAIL ${name}\n  ${detail}`);
}

function sprint(version = 1) {
  return `---\nplan_version: ${version}\n---\n# Sprint\n\n## Simplicity\n\n1. Size: smaller.\n`;
}

function task(id, fields = {}, body = null) {
  const f = { id, branch_prefix: 'feature', plan_version: 1, ...fields };
  const front = Object.entries(f)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : v}`)
    .join('\n');
  return `---\n${front}\n---\n${body ?? '## Goal\n\nDo one thing.\n\n## Acceptance tests\n\n- The suite passes.\n'}`;
}

function folder(entries) {
  return new Map(Object.entries(entries));
}

const ONE_TASK = { 'sprint.md': sprint(), 'tasks/a.md': task('a') };

// ## Validity of a sprint folder
// Each row: the folder at HEAD, the folder at the merge base (null for a new
// sprint), and a fragment of each expected error. An empty list means valid.
const CASES = [
  ['new sprint with one task at version 1: valid', ONE_TASK, null, []],
  ['dependency on an existing task, area set: valid',
    { 'sprint.md': sprint(), 'tasks/a.md': task('a', { area: 'core' }), 'tasks/b.md': task('b', { depends_on: ['a'], area: 'core' }) }, null, []],
  ['CRLF line ends: valid', { 'sprint.md': sprint().replace(/\n/g, '\r\n'), 'tasks/a.md': task('a').replace(/\n/g, '\r\n') }, null, []],
  ['no sprint.md: missing sprint file', { 'tasks/a.md': task('a') }, null, ['no sprint.md']],
  ['no task file: no task error', { 'sprint.md': sprint() }, null, ['no task file']],
  ['sprint.md with no Simplicity section: error', { 'sprint.md': '---\nplan_version: 1\n---\n# Sprint\n', 'tasks/a.md': task('a') }, null, ['no ## Simplicity']],
  ['sprint.md with no front matter: error', { 'sprint.md': '# Sprint\n## Simplicity\n', 'tasks/a.md': task('a') }, null, ['sprint.md: no front matter']],
  ['front matter line without a colon: error', { 'sprint.md': sprint(), 'tasks/a.md': '---\nid a\n---\n' }, null, ['not "key: value"']],
  ['stray file in the folder: error', { ...ONE_TASK, 'notes.md': 'x' }, null, ['notes.md: not sprint.md']],
  ['id differs from the file name: error', { 'sprint.md': sprint(), 'tasks/a.md': task('b') }, null, ['id does not match']],
  ['file name not kebab-case: error', { 'sprint.md': sprint(), 'tasks/A_b.md': task('A_b') }, null, ['not a kebab-case id']],
  ['unknown branch prefix: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { branch_prefix: 'claude' }) }, null, ['branch_prefix is not one of']],
  ['missing branch prefix: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { branch_prefix: undefined }) }, null, ['branch_prefix']],
  ['depends_on not a list: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { depends_on: 'b' }) }, null, ['depends_on is not a list']],
  ['empty goal: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', {}, '## Goal\n\n## Acceptance tests\n\n- Passes.\n') }, null, ['no text under ## Goal']],
  ['no acceptance test item: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', {}, '## Goal\n\nDo it.\n\n## Acceptance tests\n\nSee above.\n') }, null, ['no - item under ## Acceptance tests']],
  ['plan_version not an integer: error', { 'sprint.md': sprint('one'), 'tasks/a.md': task('a') }, null, ['sprint.md: plan_version is not a positive integer']],
  ['dependency on a missing task: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { depends_on: ['z'] }) }, null, ['depends_on names no task: z']],
  ['two tasks depending on each other: cycle',
    { 'sprint.md': sprint(), 'tasks/a.md': task('a', { depends_on: ['b'] }), 'tasks/b.md': task('b', { depends_on: ['a'] }) }, null, ['cycle: a -> b -> a']],
  ['task depending on itself: cycle', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { depends_on: ['a'] }) }, null, ['cycle: a -> a']],
  ['new sprint at version 2: error', { 'sprint.md': sprint(2), 'tasks/a.md': task('a') }, null, ['plan_version is 2, expected 1']],
  ['task above the sprint version: error', { 'sprint.md': sprint(1), 'tasks/a.md': task('a', { plan_version: 2 }) }, null, ['above the sprint', 'must be 1']],
  ['replan changing one task to version 2: valid',
    { 'sprint.md': sprint(2), 'tasks/a.md': task('a'), 'tasks/b.md': task('b', { plan_version: 2, area: 'new' }) },
    { 'sprint.md': sprint(1), 'tasks/a.md': task('a'), 'tasks/b.md': task('b') }, []],
  ['replan that removes a task and raises the version: valid',
    { 'sprint.md': sprint(2), 'tasks/a.md': task('a') },
    { 'sprint.md': sprint(1), 'tasks/a.md': task('a'), 'tasks/b.md': task('b') }, []],
  ['replan that keeps the sprint version: error',
    { 'sprint.md': sprint(1), 'tasks/a.md': task('a', { area: 'x' }) },
    ONE_TASK, ['plan_version is 1, expected 2', 'must be 2']],
  ['replan that skips a version: error',
    { 'sprint.md': sprint(3), 'tasks/a.md': task('a', { plan_version: 3, area: 'x' }) },
    ONE_TASK, ['plan_version is 3, expected 2', 'must be 2']],
  ['replan adding a task at the old version: error',
    { 'sprint.md': sprint(2), 'tasks/a.md': task('a'), 'tasks/b.md': task('b') },
    ONE_TASK, ['tasks/b.md: added or changed, so plan_version must be 2']],
  ['unchanged folder: valid', ONE_TASK, ONE_TASK, []],
];

for (const [name, head, base, expected] of CASES) {
  const errors = checkSprint(folder(head), base && folder(base), PREFIXES);
  const missing = expected.filter((frag) => !errors.some((e) => e.includes(frag)));
  if (missing.length || (!expected.length && errors.length)) {
    fail(name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(errors)}`);
  }
}

// ## Branch prefixes read from AGENTS.md
const PREFIX_CASES = [
  ['the Prefixes line: the prefixes before Never',
    '- **Prefixes,** each: `feature/` (new), `docs/` (docs). Never `claude/` or `session/`.', ['feature', 'docs']],
  ['no Prefixes line: cannot run', '- Something else.', null],
];
for (const [name, text, expected] of PREFIX_CASES) {
  let got;
  try {
    got = branchPrefixes(text);
  } catch (_) {
    got = null;
  }
  if (JSON.stringify(got) !== JSON.stringify(expected)) fail(name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
}
const agents = fs.readFileSync(path.join(__dirname, '..', 'AGENTS.md'), 'utf8');
const live = branchPrefixes(agents);
if (!live.includes('feature') || live.includes('claude')) fail('this repository\'s AGENTS.md: feature listed, claude not', JSON.stringify(live));

// ## Exit codes on a scratch repository
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-plan-test-'));
function git(...args) {
  childProcess.execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'ignore' });
}
function write(rel, text) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
}
function run(...args) {
  return childProcess.spawnSync('node', [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' }).status;
}
function commitOn(branch, files) {
  git('checkout', '-q', '-b', branch, 'main');
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  git('add', '-A');
  git('commit', '-q', '-m', branch);
}

git('init', '-q', '-b', 'main');
write('AGENTS.md', '- **Prefixes,** `feature/` (x). Never `claude/`.\n');
write('docs/sprint-plans/old.md', '# A historical plan\n');
git('add', '-A');
git('commit', '-q', '-m', 'base');
commitOn('valid', { 'docs/sprint-plans/s/sprint.md': sprint(), 'docs/sprint-plans/s/tasks/a.md': task('a') });
commitOn('invalid', { 'docs/sprint-plans/s/sprint.md': sprint(), 'docs/sprint-plans/s/tasks/a.md': task('a', { depends_on: ['z'] }) });
commitOn('flat', { 'docs/sprint-plans/old.md': '# Edited\n', 'README.md': 'x\n' });
commitOn('no-prefixes', { 'AGENTS.md': 'none\n', 'docs/sprint-plans/s/sprint.md': sprint(), 'docs/sprint-plans/s/tasks/a.md': task('a') });

const EXIT_CASES = [
  ['valid new sprint folder: exit 0', ['--range', 'main', 'valid'], 0],
  ['invalid sprint folder: exit 1', ['--range', 'main', 'invalid'], 1],
  ['change outside any sprint folder: exit 0', ['--range', 'main', 'flat'], 0],
  ['AGENTS.md with no prefixes: exit 2', ['--range', 'main', 'no-prefixes'], 2],
  ['unknown revision: exit 2', ['--range', 'main', 'nowhere'], 2],
  ['no arguments: exit 2', [], 2],
];
for (const [name, args, expected] of EXIT_CASES) {
  const status = run(...args);
  if (status !== expected) fail(name, `expected exit ${expected}, got ${status}`);
}
fs.rmSync(dir, { recursive: true, force: true });

if (failures) {
  console.error(`${failures} case(s) failed`);
  process.exit(1);
}
console.log('sprint-plan self-test: all cases pass');
