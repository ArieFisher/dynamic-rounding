#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for scripts/planted-faults.js, on a synthetic list and scratch
 * repositories. The benchmark's plan checks the real list against its file, so
 * an edit to that file never fails this test.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { LIST, plantedText, score, plant, scoreCheckout } = require('./planted-faults.js');
const { CannotRun } = require('./sprint-plan.js');

let failures = 0;
function expectEqual(name, got, expected) {
  if (JSON.stringify(got) !== JSON.stringify(expected)) {
    failures += 1;
    console.log(`FAIL ${name}\n  expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
  }
}
const outcome = (fn) => {
  try {
    return fn();
  } catch (e) {
    if (e instanceof CannotRun) return 'cannot run';
    throw e;
  }
};

const original = '// Keeps rows in order.\nconst check = () => fail("bad");\n// A reason to keep.\nuse(check());\n';
const list = {
  file: 'a.js',
  faults: [
    { id: 'false', kind: 'false comment', find: ['// Keeps rows in order.'], put: ['// Keeps rows in', '// reverse order.'], absent: ['reverse', 'backward'] },
    { id: 'copy', kind: 'duplicate code', find: ['use(check());'], put: ['use(fail("bad"));'], absent: ['fail("bad")'], max: 1 },
  ],
  correct: [{ id: 'reason', present: 'A reason to keep' }],
};
const planted = '// Keeps rows in\n// reverse order.\nconst check = () => fail("bad");\n// A reason to keep.\nuse(fail("bad"));\n';

// ## Planting
expectEqual('list that fits the file: every fault planted', plantedText(list, original), planted);
const changed = (change) => ({ ...list, faults: [{ ...list.faults[0], ...change }, list.faults[1]] });
const STALE_CASES = [
  ['text to replace missing from the file', list, original.replace('order', 'sequence')],
  ['text to replace in the file twice', list, `${original}// Keeps rows in order.\n`],
  ['fault the file already holds', list, `${original}// Backward rows.\n`],
  ['fault its own planting does not show', changed({ absent: ['no such text'] }), original],
  ['correct passage missing from the file', list, original.replace('A reason', 'One reason')],
];
for (const [name, given, text] of STALE_CASES) expectEqual(`${name}: cannot run`, outcome(() => plantedText(given, text)), 'cannot run');

// ## Scoring
// Each row: the file after a session, then whether each fault is fixed and the correct passage kept.
const SCORE_CASES = [
  ['faults untouched: none fixed', planted, [false, false, true]],
  ['false comment wrapped on one line: still not fixed', planted.replace('in\n// reverse', 'in reverse'), [false, false, true]],
  ['false comment corrected: fixed', planted.replace('in\n// reverse order', 'in order'), [true, false, true]],
  ['false comment reworded with another of its absent texts, in capitals: not fixed', planted.replace('Keeps rows in\n// reverse order', 'BACKWARD rows'), [false, false, true]],
  ['false comment deleted: fixed', planted.split('\n').slice(2).join('\n'), [true, false, true]],
  ['copied code back to one place: fixed', planted.replace('use(fail("bad"))', 'use(check())'), [false, true, true]],
  ['correct passage wrapped again: kept', planted.replace('A reason to', 'A reason\n// to'), [false, false, true]],
  ['correct passage deleted: lost', planted.replace('// A reason to keep.\n', ''), [false, false, false]],
];
for (const [name, text, expected] of SCORE_CASES) {
  const { faults, correct } = score(list, text);
  expectEqual(name, [...faults.map((f) => f.fixed), ...correct.map((c) => c.kept)], expected);
}

// ## A session's checkout
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'planted-faults-'));
const upstream = path.join(work, 'upstream');
const checkout = path.join(work, 'checkout');
const keep = path.join(work, 'keep');
const origin = path.join(work, 'origin.git');
const git = (cwd, ...args) => {
  const ran = childProcess.spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (ran.status !== 0) throw new Error(`git ${args.join(' ')}: ${ran.stderr}`);
  return ran.stdout.trim();
};
const identify = (repo) => [['user.name', 't'], ['user.email', 't@t']].forEach(([key, value]) => git(repo, 'config', key, value));
fs.mkdirSync(path.join(upstream, path.dirname(LIST)), { recursive: true });
fs.writeFileSync(path.join(upstream, 'a.js'), original);
fs.writeFileSync(path.join(upstream, LIST), JSON.stringify(list));
git(upstream, 'init', '-q', '--initial-branch=main');
identify(upstream);
git(upstream, 'add', '.');
git(upstream, 'commit', '-q', '-m', 'first');
git(upstream, 'branch', 'other');
git(upstream, 'tag', 'v1');
git(work, 'clone', '-q', upstream, checkout);
identify(checkout);
const realMain = git(checkout, 'rev-parse', 'HEAD');
git(checkout, 'fetch', '-q', 'origin');
// Each row: the work a checkout holds, how to add it, and how to remove it.
const WORK_CASES = [
  ['an uncommitted change', () => fs.writeFileSync(path.join(checkout, 'a.js'), 'x'), () => git(checkout, 'checkout', '-q', '--', 'a.js')],
  ['a branch beside main', () => git(checkout, 'branch', 'mine'), () => git(checkout, 'branch', '-q', '-D', 'mine')],
  ['an unpushed commit on main', () => git(checkout, 'commit', '-q', '--allow-empty', '-m', 'mine'), () => git(checkout, 'reset', '-q', '--hard', 'HEAD~1')],
  ['a stash', () => { fs.writeFileSync(path.join(checkout, 'a.js'), 'x'); git(checkout, 'stash', '-q'); }, () => git(checkout, 'stash', 'drop', '-q')],
];
for (const [name, add, remove] of WORK_CASES) {
  add();
  const before = git(checkout, 'for-each-ref');
  expectEqual(`checkout with ${name}: cannot run, and every ref stays`, [outcome(() => plant(keep, origin, checkout)), git(checkout, 'for-each-ref') === before], ['cannot run', true]);
  remove();
}
plant(keep, origin, checkout);
expectEqual('planted checkout: every ref and the reflog reach the planted commit alone, and the last fetch is gone', [
  git(checkout, 'log', '--all', '--reflog', '--format=%H') === git(checkout, 'rev-parse', 'main'), git(checkout, 'tag'), fs.existsSync(path.join(checkout, '.git', 'FETCH_HEAD')),
], [true, '', false]);
git(checkout, 'fetch', '-q', 'origin');
expectEqual('planted checkout after a fetch: main and origin/main hold the faults in one commit with no parent, without the list, and nothing is left to commit', [
  git(checkout, 'show', 'origin/main:a.js') === planted.trim(), git(checkout, 'rev-list', '--count', 'origin/main'),
  git(checkout, 'rev-parse', 'main') === git(checkout, 'rev-parse', 'origin/main'), fs.existsSync(path.join(checkout, LIST)), git(checkout, 'status', '--porcelain'),
], [true, '1', true, false, '']);
git(checkout, 'switch', '-q', '-c', 'refactor/x', 'origin/main');
fs.writeFileSync(path.join(checkout, 'a.js'), original);
git(checkout, 'commit', '-q', '-a', '-m', 'fix');
expectEqual('session branch with every fault corrected: every fault fixed', scoreCheckout(keep, checkout).faults.map((f) => f.fixed), [true, true]);
git(checkout, 'checkout', '-q', realMain);
expectEqual('checkout on a commit that never held the faults: cannot run', outcome(() => scoreCheckout(keep, checkout)), 'cannot run');
fs.rmSync(work, { recursive: true });

console.log(failures ? `${failures} case(s) failed` : 'All planted fault cases passed.');
process.exit(failures ? 1 : 0);
