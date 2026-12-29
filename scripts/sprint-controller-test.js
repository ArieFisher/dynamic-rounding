#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for scripts/sprint-controller.js.
 *
 * Checks one controller pass's actions on invented sprint states against
 * hand-worked results, and checks the GitHub calls and workflow inputs the
 * controller writes against the workflow files that read them.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  decide, act, DASHBOARD_FILLS, elapsedText, clockText, pullOf, halt, activeSprints, sprintIssue, readHalts, checkNewSprint, manualTests, parseRunTitle, mergedSince, readOpen, pass, advanceLogs,
  noChangeLine, parseNoChange, readNoChange, postNoChange, planChangeAction, sessionRuns, recentRunTries, planChangeTasks, retroContext, fiveHourReset, usageLimitBody, readUsageLimit, sessionLine, PageFull, CAPS, AGENTS, AGENT_TABLE,
  agentTableLines,
} = require('./sprint-controller.js');
const { CannotRun, dependencyGraph } = require('./sprint-plan.js');

const WORKFLOWS = path.join(__dirname, '..', '.github', 'workflows');
let failures = 0;

function fail(name, detail) {
  failures++;
  process.stderr.write(`FAIL ${name}\n  ${detail}\n`);
}

function expectEqual(name, got, expected) {
  if (JSON.stringify(got) !== JSON.stringify(expected)) {
    fail(name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
  }
}

const task = (id, fields = {}) => ({ id, branchPrefix: 'feature', dependsOn: [], planVersion: 1, ...fields });
// 14:00 UTC on 2026-12-07; the invented sprint started then, and a pass
// runs an hour later.
const T = Date.parse('2026-12-07T14:00:00Z');
const MINUTE = 60000;
const merged = (head, fields = {}) => ({ number: 1, head, body: '', labels: [], mergedAt: T + 30 * MINUTE, ...fields });
const pull = (head, fields = {}) => ({ number: 7, head, created: 5, nodeId: 'N7', draft: false, autoMerge: true, mergeableState: 'blocked', checking: true, failed: false, ...fields });
const run = (taskId, mode = 'run', fields = {}) => ({ mode, task: taskId, planVersion: 1, agent: 'claude', active: false, created: 10, started: 0, ended: 0, published: false, ...fields });
const runs = (n, taskId, mode, fields = {}) => Array.from({ length: n }, () => run(taskId, mode, fields));
const noChange = (taskId, fields = {}) => ({ task: taskId, planVersion: 1, created: T + 30 * MINUTE, ...fields });
// A usage-limit halt that began at 14:59 UTC, whose limit resets at 15:20
// UTC; the default pass runs at 15:00 UTC, before the reset. Its comments are
// the ones posted since it began.
const FIVE_HOUR = 'A sprint session stopped on the Claude usage limit: You\'ve hit your 5-hour limit · resets 3:20pm (UTC).';
const haltComment = (body, fields = {}) => ({ app: true, body, created: T + 59 * MINUTE, ...fields });
const usageHalt = (fields = {}) => ({ at: T + 59 * MINUTE, comments: [haltComment(FIVE_HOUR)], ...fields });
const PERSON_HALT = { at: null, comments: [] };
const AFTER_RESET = T + 81 * MINUTE;

function state(fields = {}) {
  return {
    repo: 'o/r', slug: 's', planVersion: 1, tasks: [task('a')], errors: [], startSha: 'abc123', startTime: T, now: T + 60 * MINUTE, budgetStart: 0,
    halt: null, resumes: 0, haltSpans: [], planChangeOpen: false, merged: [], open: [], runs: [], branches: [], noChange: [], mainMoved: false, ...fields,
  };
}

function show(a) {
  switch (a.kind) {
    case 'dispatch': return `dispatch ${a.mode} ${a.task || '-'} ${a.branch}`;
    case 'close': case 'update': case 'merge': case 'auto-merge': return `${a.kind} #${a.number}`;
    case 'delete-branch': return `delete ${a.branch}`;
    case 'plan-change': return `plan-change ${a.title}`;
    case 'complete': return `complete minor=${a.minor}`;
    default: return a.kind;
  }
}

const A1 = 'feature/s-a-v1';
const B1 = 'feature/s-b-v1';
const C1 = 'feature/s-c-v1';

// ## Actions of one controller pass
// Three finished sessions on Claude Code across tasks a and c that published
// nothing.
const runUrl = (n) => ({ url: `https://github.com/o/r/actions/runs/${n}` });
const STALLED_RUNS = [run('a', 'run', { created: 10, ...runUrl(1) }), run('c', 'run', { created: 11, ...runUrl(2) }), run('a', 'run', { created: 12, ...runUrl(3) })];
const STALLED = { tasks: [task('a'), task('b'), task('c')], runs: STALLED_RUNS };
function stalledHalt() {
  return decide(state(STALLED)).find((a) => a.kind === 'halt');
}

// Three open pull requests, #1 to #3, newest first, as GitHub lists them. Task
// d waits on b, and e on d. The arguments hold the fields that differ from a
// pull request behind main, for #1, #2, and #3.
function threeOpen(a = {}, b = {}, c = {}, fields = {}) {
  const behind = (number, head, own) => pull(head, { number, mergeableState: 'behind', ...own });
  return state({
    tasks: [task('a'), task('b'), task('c'), task('d', { dependsOn: ['b'] }), task('e', { dependsOn: ['d'] })],
    open: [behind(3, C1, c), behind(2, B1, b), behind(1, A1, a)],
    ...fields,
  });
}
const CHECKING = { mergeableState: 'blocked', checking: true };

// Each row: a sprint state and the pass's actions, in order. The sprint
// dashboard actions have their own cases below.
const PASS_CASES = [
  ['three behind main: the one two tasks wait on first, then the oldest', threeOpen(), ['update #2', 'update #1', 'update #3']],
  ['one waited on by one task, a newer one by a chain of two: the newer first',
    threeOpen({}, {}, {}, { tasks: [task('a'), task('b'), task('c'), task('d', { dependsOn: ['b'] }), task('e', { dependsOn: ['d'] }), task('f', { dependsOn: ['a'] })] }), ['update #2', 'update #1', 'update #3']],
  ['one waited on only by a done task: no place before an older one',
    threeOpen({}, {}, {}, { tasks: [task('a'), task('b'), task('c'), task('d', { dependsOn: ['b'] })], merged: [merged('feature/s-d-v1')] }), ['update #1', 'update #2', 'update #3']],
  ['one able to merge, a more waited on one behind main: the merge first', threeOpen({ mergeableState: 'clean', checking: false, autoMerge: false }), ['merge #1', 'update #2', 'update #3']],
  ['one with checks running, two behind main: nothing', threeOpen(CHECKING), []],
  ['one with its merge state unknown and checks running, two behind main: nothing', threeOpen({ mergeableState: 'unknown' }), []],
  ['one blocked with every check finished, two behind main: both updated, the most waited on first', threeOpen({ ...CHECKING, checking: false }), ['update #2', 'update #3']],
  ['one draft with checks running, two behind main: both updated, the most waited on first', threeOpen({ ...CHECKING, draft: true }), ['update #2', 'update #3']],
  ['most waited on is a draft: the others updated', threeOpen({}, { draft: true }), ['update #1', 'update #3']],
  ['most waited on has an unknown merge state and no check running: the others updated', threeOpen({}, { mergeableState: 'unknown', checking: false }), ['update #1', 'update #3']],
  ['most waited on failed a check: retry session for it, the others updated', threeOpen({}, { failed: true }), ['dispatch retry b feature/s-b-v1', 'update #1', 'update #3']],
  ['most waited on conflicts: conflict session for it, the others updated', threeOpen({}, { mergeableState: 'dirty' }), ['dispatch conflict b feature/s-b-v1', 'update #1', 'update #3']],
  ['most waited on has a session running: the others updated', threeOpen({}, CHECKING, {}, { runs: [run('b', 'retry', { active: true })] }), ['update #1', 'update #3']],
  ['one with checks running and auto-merge off, two behind main: auto-merge turned on, none updated', threeOpen({ ...CHECKING, autoMerge: false }), ['auto-merge #1']],
  ['replan pull request and task pull requests behind main: the replan pull request first',
    threeOpen({}, {}, {}, { planChangeOpen: true, open: [pull(B1, { number: 2, mergeableState: 'behind' }), pull('plan/s-v2', { number: 8, mergeableState: 'behind' })] }), ['update #8', 'update #2']],
  ['one ready task: run dispatched', state(), [`dispatch run a ${A1}`]],
  ['person\'s halt after the reset time: nothing', state({ halt: PERSON_HALT, now: AFTER_RESET }), []],
  ['usage-limit halt before its reset: nothing', state({ halt: usageHalt() }), []],
  ['usage-limit halt after its reset: label removed, nothing else', state({ halt: usageHalt(), now: AFTER_RESET }), ['resume']],
  ['usage-limit halt with a person\'s comment after its reset: nothing',
    state({ halt: usageHalt({ comments: [haltComment(FIVE_HOUR), haltComment('Wait.', { app: false })] }), now: AFTER_RESET }), []],
  ['usage-limit halt after its reset with the resume cap used: nothing', state({ halt: usageHalt(), resumes: 3, now: AFTER_RESET }), []],
  ['usage-limit halt after its reset, one resume left: label removed', state({ halt: usageHalt(), resumes: 2, now: AFTER_RESET }), ['resume']],
  ['sprint App\'s halt with no comment after the reset time: nothing', state({ halt: usageHalt({ comments: [] }), now: AFTER_RESET }), []],
  ['stalled halt after the reset time: nothing', state({ halt: usageHalt({ comments: [haltComment(stalledHalt().reason)] }), now: AFTER_RESET }), []],
  ['halt at a cap after the reset time: nothing',
    state({ halt: usageHalt({ comments: [haltComment('All 3 replans used, the cap.')] }), now: AFTER_RESET }), []],
  ['sprint folder does not parse: halt', state({ errors: ['no task file'] }), ['halt']],
  ['three finished sessions on one agent published nothing: halt', state(STALLED), ['halt']],
  ['three such sessions and a running one: halt', state({ ...STALLED, runs: [...STALLED_RUNS, run('c', 'run', { created: 13, active: true })] }), ['halt']],
  ['two such sessions and a running one: no halt',
    state({ ...STALLED, runs: [...STALLED_RUNS.slice(1), run('c', 'run', { created: 13, active: true })] }), [`dispatch run a ${A1}`, `dispatch run b ${B1}`]],
  ['three such sessions on opencode between sessions on Claude Code that published: halt',
    state({ tasks: [task('a'), task('b'), task('c'), task('d')], runs: [run('b', 'run', { created: 10, agent: 'opencode' }), run('a', 'run', { created: 11, published: true }),
      run('d', 'run', { created: 12, agent: 'opencode' }), run('c', 'run', { created: 13, published: true }), run('b', 'run', { created: 14, agent: 'opencode' })] }), ['halt']],
  ['three such sessions on opencode, of tasks that now run on Claude Code: halt',
    state({ ...STALLED, runs: STALLED_RUNS.map((r) => ({ ...r, agent: 'opencode' })) }), ['halt']],
  ['three such sessions in a row, not all on one agent: halt',
    state({ ...STALLED, runs: [run('a', 'run', { created: 10 }), run('b', 'run', { created: 11, agent: 'opencode' }), run('c', 'run', { created: 12 })] }), ['halt']],
  ['three such sessions of one task on opencode, a replan on Claude Code published between them: halt',
    state({ tasks: [task('a'), task('b')], merged: [merged(A1)], runs: [run('b', 'run', { created: 10, agent: 'opencode' }), run('b', 'run', { created: 11, agent: 'opencode' }),
      run('-', 'replan', { created: 12, published: true }), run('b', 'run', { created: 13, agent: 'opencode' })] }), ['halt']],
  ['three such sessions across a task and a replan: halt',
    state({ runs: [run('a', 'run', { created: 10 }), run('-', 'replan', { created: 11 }), run('a', 'run', { created: 12 })] }), ['halt']],
  ['three retry sessions on an open pull request that published nothing: halt, pull request left open',
    state({ open: [pull(A1, { failed: true, created: 5 })], runs: [run('a', 'run', { created: 4, published: true }), ...[6, 7, 8].map((created) => run('a', 'retry', { created }))] }), ['halt']],
  ['three such retry sessions before the last halt ended: retry session, pull request left open',
    state({ open: [pull(A1, { failed: true, created: 5 })], budgetStart: 20, runs: [run('a', 'run', { created: 4, published: true }), ...[6, 7, 8].map((created) => run('a', 'retry', { created }))] }),
    [`dispatch retry a ${A1}`]],
  ['three such sessions of one task: halt, no plan-change issue',
    state({ ...STALLED, runs: [run('a', 'run', { created: 10 }), run('a', 'run', { created: 11 }), run('a', 'run', { created: 12 })] }), ['halt']],
  ['last of three such sessions published: no halt',
    state({ ...STALLED, runs: [...STALLED_RUNS.slice(0, 2), run('b', 'run', { created: 12, published: true })] }),
    [`dispatch run a ${A1}`, `dispatch run b ${B1}`, `dispatch run c ${C1}`]],
  ['two such sessions since the last halt ended: no halt', state({ ...STALLED, budgetStart: 11 }), [`dispatch run a ${A1}`, `dispatch run b ${B1}`, `dispatch run c ${C1}`]],
  ['dependency not done: dependent waits',
    state({ tasks: [task('a'), task('b', { dependsOn: ['a'] })] }), [`dispatch run a ${A1}`]],
  ['dependency done: dependent dispatched',
    state({ tasks: [task('a'), task('b', { dependsOn: ['a'] })], merged: [merged(A1)] }), [`dispatch run b ${B1}`]],
  ['one of two dependencies done: dependent waits, other dependency dispatched',
    state({ tasks: [task('a'), task('b'), task('c', { dependsOn: ['a', 'b'] })], merged: [merged(A1)] }), [`dispatch run b ${B1}`]],
  ['both dependencies done: dependent dispatched',
    state({ tasks: [task('a'), task('b'), task('c', { dependsOn: ['a', 'b'] })], merged: [merged(A1), merged(B1)] }), ['dispatch run c feature/s-c-v1']],
  ['five ready tasks: four dispatched, the per-pass cap',
    state({ tasks: ['a', 'b', 'c', 'd', 'e'].map((id) => task(id)) }),
    ['a', 'b', 'c', 'd'].map((id) => `dispatch run ${id} feature/s-${id}-v1`)],
  ['five ready tasks, a chain of two waiting on the last and one task on the fourth: those two first, the third left out',
    state({ tasks: [...['a', 'b', 'c', 'd', 'e'].map((id) => task(id)), task('f', { dependsOn: ['e'] }), task('g', { dependsOn: ['f'] }), task('h', { dependsOn: ['d'] })] }),
    ['e', 'd', 'a', 'b'].map((id) => `dispatch run ${id} feature/s-${id}-v1`)],
  ['sprint tries at three per task: halt',
    state({ runs: runs(3, 'a', 'conflict') }), ['halt']],
  ['sprint tries at the cap before the last halt ended: dispatched',
    state({ runs: runs(3, 'a', 'conflict'), budgetStart: 20 }), [`dispatch run a ${A1}`]],
  ['task at two tries, one a retry session: plan-change issue',
    state({ runs: [run('a', 'run', { published: true }), run('a', 'retry', { published: true })] }), ['plan-change Plan change: s/a']],
  ['task at two tries, one a conflict session: plan-change issue',
    state({ runs: [run('a', 'run', { published: true }), run('a', 'conflict', { published: true })] }), ['plan-change Plan change: s/a']],
  ['task at one try: dispatched', state({ runs: [run('a', 'run')] }), [`dispatch run a ${A1}`]],
  ['task at two tries before the last halt ended: dispatched',
    state({ runs: [run('a', 'run'), run('a', 'retry')], budgetStart: 20 }), [`dispatch run a ${A1}`]],
  ['tries at an older plan version: dispatched',
    state({ tasks: [task('a', { planVersion: 2 }), task('b')], planVersion: 2, merged: [merged(B1)], runs: runs(3, 'a', 'run', { published: true }) }),
    ['dispatch run a feature/s-a-v2']],
  ['task with a running session: nothing', state({ runs: [run('a', 'run', { active: true })], branches: [A1] }), []],
  ['dead branch: deleted, then the task dispatched', state({ branches: [A1, 'main', 'feature/other'] }), [`delete ${A1}`, `dispatch run a ${A1}`]],
  ['open pull request from an older plan version: closed, task dispatched',
    state({ tasks: [task('a', { planVersion: 2 })], planVersion: 2, open: [pull(A1)] }), ['close #7', 'dispatch run a feature/s-a-v2']],
  ['conflict: conflict session',
    state({ open: [pull(A1, { mergeableState: 'dirty' })] }), [`dispatch conflict a ${A1}`]],
  ['conflict after a conflict session, one try since the last halt ended: closed, task runs again',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], budgetStart: 20, runs: [run('a', 'run', { created: 4, published: true }), run('a', 'conflict', { created: 30, published: true })] }),
    ['close #7', `dispatch run a ${A1}`]],
  ['conflict after a conflict session that published nothing: conflict session',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], runs: [run('a', 'run', { published: true }), run('a', 'conflict')] }), [`dispatch conflict a ${A1}`]],
  ['conflict after a conflict session at two tries: closed, plan-change issue',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], runs: [run('a', 'run', { published: true }), run('a', 'conflict', { published: true })] }), ['close #7', 'plan-change Plan change: s/a']],
  ['failed check: retry session', state({ open: [pull(A1, { failed: true })] }), [`dispatch retry a ${A1}`]],
  ['failed check after a retry session on this pull request: closed, plan-change issue',
    state({ open: [pull(A1, { failed: true })], runs: [run('a', 'run', { published: true }), run('a', 'retry', { published: true })] }), ['close #7', 'plan-change Plan change: s/a']],
  ['failed check after a retry session that published nothing: retry session',
    state({ open: [pull(A1, { failed: true })], runs: [run('a', 'run', { published: true }), run('a', 'retry')] }), [`dispatch retry a ${A1}`]],
  ['failed check after a retry session on an earlier pull request: retry session',
    state({ open: [pull(A1, { failed: true, created: 20 })], runs: [run('a'), run('a', 'retry')] }), [`dispatch retry a ${A1}`]],
  ['failed check while a session runs: nothing',
    state({ open: [pull(A1, { failed: true })], runs: [run('a', 'retry', { active: true })] }), []],
  ['behind main with auto-merge on: branch updated', state({ open: [pull(A1, { mergeableState: 'behind' })] }), ['update #7']],
  ['checks pending with auto-merge on: nothing', state({ open: [pull(A1)] }), []],
  ['checks pending with auto-merge off: auto-merge turned on', state({ open: [pull(A1, { autoMerge: false })] }), ['auto-merge #7']],
  ['mergeable with auto-merge off: merged', state({ open: [pull(A1, { autoMerge: false, mergeableState: 'clean' })] }), ['merge #7']],
  ['draft with auto-merge off: nothing', state({ open: [pull(A1, { autoMerge: false, draft: true, mergeableState: 'clean' })] }), []],
  ['plan-change issue open: replan dispatched, no task',
    state({ planChangeOpen: true, tasks: [task('a'), task('b')], open: [pull(A1, { failed: true })] }),
    ['dispatch replan - plan/s-v2', `dispatch retry a ${A1}`]],
  ['plan-change issue open while a replan runs: nothing',
    state({ planChangeOpen: true, runs: [run('-', 'replan', { active: true })] }), []],
  ['plan-change issue open with a replan pull request open: nothing',
    state({ planChangeOpen: true, open: [pull('plan/s-v2')] }), []],
  ['main moved during the pass, a task ready: no task',
    state({ mainMoved: true }), []],
  ['main moved during the pass, a task pull request with a failed check: no retry session',
    state({ mainMoved: true, open: [pull(A1, { failed: true })] }), []],
  ['main moved during the pass, every task done: sprint not completed',
    state({ mainMoved: true, merged: [merged(A1)] }), []],
  ['plan-change issue open after a merged replan that left the plan version alone: replan dispatched',
    state({ planChangeOpen: true, merged: [merged('plan/s-v2')] }), ['dispatch replan - plan/s-v2']],
  ['plan-change issue open after a replan for this plan version merged: replan dispatched',
    state({ planChangeOpen: true, planVersion: 2, merged: [merged('plan/s-v2')] }), ['dispatch replan - plan/s-v3']],
  ['replan pull request behind main: branch updated, no second replan',
    state({ planChangeOpen: true, open: [pull('plan/s-v2', { mergeableState: 'behind' })] }), ['update #7']],
  ['replan pull request with a failed check: closed, new replan dispatched',
    state({ planChangeOpen: true, open: [pull('plan/s-v2', { failed: true })] }), ['close #7', 'dispatch replan - plan/s-v2']],
  ['replan pull request in conflict: closed, new replan dispatched',
    state({ planChangeOpen: true, open: [pull('plan/s-v2', { mergeableState: 'dirty' })] }), ['close #7', 'dispatch replan - plan/s-v2']],
  ['plan branch of another sprint whose slug starts with s-v: left alone',
    state({ open: [pull('plan/s-visual-v1')] }), [`dispatch run a ${A1}`]],
  ['replan pull request from an older sprint plan version: closed',
    state({ planVersion: 2, open: [pull('plan/s-v2')] }), ['close #7', `dispatch run a ${A1}`]],
  ['replan pull request with a failed check while a replan runs: nothing',
    state({ planChangeOpen: true, open: [pull('plan/s-v2', { failed: true })], runs: [run('-', 'replan', { active: true })] }), []],
  ['plan-change issue open after three replans: halt',
    state({ planChangeOpen: true, runs: runs(3, '-', 'replan') }), ['halt']],
  ['task at its try cap before another ready task: plan-change issue, no dispatch',
    state({ tasks: [task('a'), task('b')], runs: runs(3, 'a', 'run', { published: true }) }), ['plan-change Plan change: s/a']],
  ['every task done: sprint complete with the minor label of any merged pull request, then the retrospective session',
    state({
      tasks: [task('a'), task('b')],
      merged: [
        merged(A1, { body: '## Tested\n\n- x\n\n## Manual tests\n\n- [ ] Check one.\n- [x] Done.\n' }),
        merged(B1, { body: '## Manual tests\n\n- [ ] Check two.\n' }),
        merged('docs/other', { labels: ['minor'], body: '## Manual tests\n\n- [ ] Not a task.\n' }),
      ],
    }),
    ['complete minor=true', 'dispatch retro - docs/s-sprint-log']],
  ['no-change result at the task\'s plan version: task done, dependent dispatched',
    state({ tasks: [task('a'), task('b', { dependsOn: ['a'] })], noChange: [noChange('a')] }), [`dispatch run b ${B1}`]],
  ['no-change result at an older plan version: task runs again',
    state({ tasks: [task('a', { planVersion: 2 })], planVersion: 2, noChange: [noChange('a')] }), ['dispatch run a feature/s-a-v2']],
  ['no-change result for a task not in the plan: nothing done', state({ noChange: [noChange('z')] }), [`dispatch run a ${A1}`]],
  ['every task done, one by a no-change result: sprint complete, then the retrospective session',
    state({ tasks: [task('a'), task('b')], merged: [merged(A1)], noChange: [noChange('b')] }), ['complete minor=false', 'dispatch retro - docs/s-sprint-log']],
  ['every task done while halted: sprint not complete', state({ merged: [merged(A1)], halt: PERSON_HALT }), []],
];

for (const [name, s, expected] of PASS_CASES) {
  expectEqual(name, decide(s).filter((a) => !a.kind.endsWith('-dashboard')).map(show), expected);
}

// ## Agent of each session started
// Each row: a sprint state, and each session started with its agent.
const AGENT_CASES = [
  ['three ready tasks: claude, opencode, claude', state({ tasks: [task('a'), task('b'), task('c')] }),
    ['run a claude', 'run b opencode', 'run c claude']],
  ['tasks listed out of id order: agents by id order', state({ tasks: [task('c'), task('a'), task('b')] }),
    ['run c claude', 'run a claude', 'run b opencode']],
  ['retry of the second task: opencode',
    state({ tasks: [task('a'), task('b')], merged: [merged(A1)], open: [pull(B1, { failed: true })] }), ['retry b opencode']],
  ['conflict of the second task: opencode',
    state({ tasks: [task('a'), task('b')], merged: [merged(A1)], open: [pull(B1, { mergeableState: 'dirty' })] }), ['conflict b opencode']],
  ['second task holding claude: claude, and the other two alternate',
    state({ tasks: [task('a'), task('b', { agent: 'claude' }), task('c')] }), ['run a claude', 'run b claude', 'run c opencode']],
  ['every task holding opencode: opencode alone',
    state({ tasks: [task('a', { agent: 'opencode' }), task('b', { agent: 'opencode' })] }), ['run a opencode', 'run b opencode']],
  ['retry of a task holding claude: claude',
    state({ tasks: [task('a'), task('b', { agent: 'claude' })], merged: [merged(A1)], open: [pull(B1, { failed: true })] }), ['retry b claude']],
  ['replan of a sprint whose task holds opencode: claude',
    state({ tasks: [task('a', { agent: 'opencode' })], planChangeOpen: true, runs: [run('a', 'run', { active: true })] }), ['replan - claude']],
  ['replan: claude', state({ planChangeOpen: true, runs: [run('a', 'run', { active: true })] }), ['replan - claude']],
  ['retrospective session: claude', state({ merged: [merged(A1)] }), ['retro - claude']],
];
for (const [name, s, expected] of AGENT_CASES) {
  expectEqual(name, decide(s).filter((a) => a.kind === 'dispatch').map((a) => `${a.mode} ${a.task || '-'} ${a.agent}`), expected);
}

// ## Sprint dashboard actions of one controller pass
// Each row: a sprint state, the dashboard issue GitHub holds, and the
// dashboard action, or null for none.
const chain = [task('a'), task('b', { dependsOn: ['a'] }), task('c', { dependsOn: ['b'] })];
const dashboardOf = (s) => decide(s).find((a) => a.kind.endsWith('-dashboard'));
const issueOf = (s, fields = {}) => ({ number: 9, body: dashboardOf(s).body, state: 'open', ...fields });
const A_MERGED_B_OPEN = state({ tasks: chain, merged: [merged(A1)], open: [pull(B1)] });
const mergedAll = ['a', 'b', 'c'].map((id, i) => merged(`feature/s-${id}-v1`, { number: i + 1, mergedAt: T + [30, 60, 120][i] * MINUTE }));
const noChangeAll = ['a', 'b', 'c'].map((id, i) => noChange(id, { created: T + [30, 60, 120][i] * MINUTE }));
const DASHBOARD_CASES = [
  ['no dashboard: opened', state({ tasks: chain }), null, 'open'],
  ['a task\'s status changed: rewritten', A_MERGED_B_OPEN, issueOf(state({ tasks: chain })), 'patch open'],
  ['same text: nothing written', A_MERGED_B_OPEN, issueOf(A_MERGED_B_OPEN), null],
  ['same text stored with CRLF line ends: nothing written',
    A_MERGED_B_OPEN, issueOf(A_MERGED_B_OPEN, { body: dashboardOf(A_MERGED_B_OPEN).body.replace(/\n/g, '\r\n') }), null],
  ['same text, dashboard closed by hand: reopened', A_MERGED_B_OPEN, issueOf(A_MERGED_B_OPEN, { state: 'closed' }), 'patch open'],
  ['every task merged: closed', state({ tasks: chain, merged: mergedAll }), issueOf(A_MERGED_B_OPEN), 'patch closed'],
  ['every task done by a no-change result: closed', state({ tasks: chain, noChange: noChangeAll }), issueOf(A_MERGED_B_OPEN), 'patch closed'],
  ['halted: rewritten', state({ tasks: chain, halt: PERSON_HALT }), issueOf(A_MERGED_B_OPEN), 'patch open'],
  ['halted, no session running, a later pass: nothing written',
    state({ tasks: chain, halt: PERSON_HALT, now: T + 120 * MINUTE }), issueOf(state({ tasks: chain, halt: PERSON_HALT })), null],
  ['running, a later pass: rewritten',
    { ...A_MERGED_B_OPEN, now: T + 120 * MINUTE }, issueOf(A_MERGED_B_OPEN), 'patch open'],
  ['halted with every task merged: rewritten, left open', state({ tasks: chain, merged: mergedAll, halt: PERSON_HALT }), issueOf(A_MERGED_B_OPEN), 'patch open'],
  ['usage-limit halt ended by the pass: nothing written', state({ tasks: chain, halt: usageHalt(), now: AFTER_RESET }), issueOf(A_MERGED_B_OPEN), null],
  ['halted with a sprint folder that does not parse: nothing written',
    state({ tasks: chain, halt: PERSON_HALT, errors: ['no task file'] }), issueOf(A_MERGED_B_OPEN), null],
  ['pass that halts: nothing written', state(STALLED), issueOf(state({ tasks: chain })), null],
];
const showDashboard = (a) => (a.kind === 'open-dashboard' ? 'open' : `patch ${a.state}`);
for (const [name, s, dashboard, expected] of DASHBOARD_CASES) {
  const action = dashboardOf({ ...s, dashboard });
  expectEqual(name, action ? showDashboard(action) : null, expected);
}
expectEqual('usage-limit halt ended: the comment holds the reset time',
  decide(state({ halt: usageHalt(), now: AFTER_RESET }))[0].comment,
  'The 5-hour usage limit reset at 2026-12-07 15:20 UTC, so the sprint controller removes the sprint-halt label and the sprint resumes.');
expectEqual('every task done: the dashboard lists the manual tests of the task pull requests, each with its number',
  /\n### Manual tests\n\n((?:- .*\n)+)/.exec(dashboardOf(state({
    tasks: [task('a'), task('b')],
    merged: [merged(A1, { number: 3, body: '## Manual tests\n\n- [ ] Check one.\n- [x] Done.\n' }), merged(B1, { number: 4 }), merged('docs/other', { body: '## Manual tests\n\n- [ ] Not a task.\n' })],
  })).body)[1], '- [ ] Check one. (#3)\n');
expectEqual('a task not done: no manual tests listed',
  dashboardOf(state({ tasks: [task('a'), task('b')], merged: [merged(A1, { body: '## Manual tests\n\n- [ ] Check one.\n' })] })).body.includes('### Manual tests'), false);

// ## Session line posted on a sprint session's pull request
// Each row: the session stats, the mode, and the line, or null.
const SESSION_LINE_CASES = [
  ['run not stopped at the cap', { subtype: 'success', num_turns: 34, duration_ms: 22 * MINUTE }, 'run', 'Sprint session in run mode: 34 turns, 22m.'],
  ['stopped at the turn cap, over an hour', { subtype: 'error_max_turns', num_turns: 81, duration_ms: 61 * MINUTE }, 'retry',
    'Sprint session in retry mode: 81 turns, 1h 1m, stopped at the turn cap.'],
  ['one minute', { subtype: 'success', num_turns: 2, duration_ms: MINUTE }, 'conflict', 'Sprint session in conflict mode: 2 turns, 1m.'],
  ['20 seconds: 1m', { subtype: 'success', num_turns: 1, duration_ms: 20000 }, 'run', 'Sprint session in run mode: 1 turn, 1m.'],
  ['turn count as text: null', { subtype: 'success', num_turns: '$(id)', duration_ms: MINUTE }, 'run', null],
  ['no duration: null', { subtype: 'success', num_turns: 3 }, 'run', null],
  ['negative duration: null', { subtype: 'success', num_turns: 3, duration_ms: -1 }, 'run', null],
  ['unknown mode: null', { subtype: 'success', num_turns: 3, duration_ms: MINUTE }, 'other', null],
  ['no stats: null', null, 'run', null],
  ['one model and an effort', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['claude-opus-5-5'], effort: 'medium' }, 'run',
    'Sprint session in run mode: 3 turns, 1m, on `claude-opus-5-5` at medium effort.'],
  ['model with slashes, at the turn cap', { subtype: 'error_max_turns', num_turns: 80, duration_ms: MINUTE,
    models: ['deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214'], effort: 'high' }, 'run',
    'Sprint session in run mode: 80 turns, 1m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort, stopped at the turn cap.'],
  ['two models, no effort', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['claude-opus-5-5', 'claude-haiku-5-5'] }, 'run',
    'Sprint session in run mode: 3 turns, 1m, on `claude-opus-5-5`, `claude-haiku-5-5`.'],
  ['six models: the first five', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'] }, 'run',
    'Sprint session in run mode: 3 turns, 1m, on `m1`, `m2`, `m3`, `m4`, `m5`.'],
  ['model name with a space or backquote: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['a b', '`x`', 'ok'] }, 'run',
    'Sprint session in run mode: 3 turns, 1m, on `ok`.'],
  ['model name that reads as a web address: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE,
    models: ['https://x.test/a', 'ftp://x.test', 'www.x.test', 'WWW.x.test', 'ok'] }, 'run',
    'Sprint session in run mode: 3 turns, 1m, on `ok`.'],
  ['unknown effort: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['ok'], effort: 'turbo' }, 'run',
    'Sprint session in run mode: 3 turns, 1m, on `ok`.'],
  ['effort with no model: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: 'ok', effort: 'high' }, 'run',
    'Sprint session in run mode: 3 turns, 1m.'],
];
for (const [name, stats, mode, expected] of SESSION_LINE_CASES) expectEqual(name, sessionLine(stats, mode), expected);

// ## Session line printed by the command for an output folder
// Each row: the text of session-stats.json, or null for no file, and the
// command's output.
const SESSION_COMMAND_CASES = [
  ['stats file: the line', JSON.stringify({ subtype: 'success', num_turns: 5, duration_ms: 3 * MINUTE }), 'Sprint session in run mode: 5 turns, 3m.\n'],
  ['file that is not JSON: nothing', 'not json', ''],
  ['no file: nothing', null, ''],
];
for (const [name, text, expected] of SESSION_COMMAND_CASES) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-session-line-'));
  if (text !== null) fs.writeFileSync(path.join(out, 'session-stats.json'), text);
  const printed = childProcess.execFileSync(process.execPath, [path.join(__dirname, 'sprint-controller.js'), '--session-line', 'run', out], {
    env: { ...process.env, GH_TOKEN: 'unused', GITHUB_REPOSITORY: 'o/r' }, encoding: 'utf8',
  });
  fs.rmSync(out, { recursive: true });
  expectEqual(name, printed, expected);
}

// ## Facts of a sprint's log
// The command reads a retrospective session's output folder: the sprint
// dashboard, the session runs as --retro-context writes them, and each run's
// saved output.
{
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-log-facts-'));
  fs.writeFileSync(path.join(out, 'dashboard.json'), JSON.stringify({ body: '> [!TIP]\r\n> **Complete**\r\n', comments: [] }));
  fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify([
    run('-', 'replan', { id: 4, planVersion: 2, created: 40, published: true, url: 'https://x.test/runs/4' }),
    run('a', 'run', { id: 2, agent: 'opencode', created: 31, url: 'https://x.test/runs/2' }),
    run('a', 'run', { id: 1, created: 30, published: true, url: 'https://x.test/runs/1' }),
  ]));
  for (const id of [1, 4]) {
    fs.mkdirSync(path.join(out, 'runs', String(id)), { recursive: true });
    fs.writeFileSync(path.join(out, 'runs', String(id), 'session-stats.json'), JSON.stringify({ subtype: 'success', num_turns: id, duration_ms: 3 * MINUTE }));
  }
  const printed = childProcess.execFileSync(process.execPath, [path.join(__dirname, 'sprint-controller.js'), '--log-facts', out], { env: { PATH: process.env.PATH }, encoding: 'utf8' });
  fs.rmSync(out, { recursive: true });
  expectEqual('log facts: the log line, the dashboard, then each session in start order with its session line', printed, [
    '', '# Sprint Log', '', '## Sprint dashboard', '', '> [!TIP]', '> **Complete**', '', '## Session lines', '',
    '- [run a v1](https://x.test/runs/1), published: Sprint session in run mode: 1 turn, 3m.',
    '- [run a v1](https://x.test/runs/2), published nothing: The run saved no numbers.',
    '- [replan to v2](https://x.test/runs/4), published: Sprint session in replan mode: 4 turns, 3m.',
    '',
  ].join('\n'));
}

// ## Reset time read from a usage-limit halt comment
// Each row: the halt comment, the time the halt began, and the reset time.
const HALTED = Date.parse('2026-12-07T21:59:00Z');
const lead = 'A sprint session stopped on the Claude usage limit: ';
const fiveHour = (reset) => `${lead}You've hit your 5-hour limit · resets ${reset}`;
const RESET_CASES = [
  ['reset later the same day', fiveHour('11:20pm (UTC).'), HALTED, Date.parse('2026-12-07T23:20:00Z')],
  ['reset clock time before the halt time: the next day', fiveHour('2:10am (UTC).'), HALTED, Date.parse('2026-12-08T02:10:00Z')],
  ['reset at the halt time: already passed', fiveHour('9:59pm (UTC).'), HALTED, Date.parse('2026-12-07T21:59:00Z')],
  ['reset minutes before the halt time: already passed', fiveHour('9:50pm (UTC).'), HALTED, Date.parse('2026-12-07T21:50:00Z')],
  ['halt just after midnight, reset late the day before: already passed',
    fiveHour('11:50pm (UTC).'), Date.parse('2026-12-08T00:10:00Z'), Date.parse('2026-12-07T23:50:00Z')],
  ['halt late in the day, reset early the next day', fiveHour('3am (UTC).'), Date.parse('2026-12-07T23:30:00Z'), Date.parse('2026-12-08T03:00:00Z')],
  ['no minutes', fiveHour('11pm (UTC).'), HALTED, Date.parse('2026-12-07T23:00:00Z')],
  ['12am: midnight', fiveHour('12am (UTC).'), HALTED, Date.parse('2026-12-08T00:00:00Z')],
  ['12pm: noon', fiveHour('12pm (UTC).'), HALTED, Date.parse('2026-12-08T12:00:00Z')],
  ['curly apostrophe', `${lead}You\u2019ve hit your 5-hour limit · resets 11:20pm (UTC).`, HALTED, Date.parse('2026-12-07T23:20:00Z')],
  ['monthly spend limit naming a 5-hour reset: null',
    `${lead}You've hit your org's monthly spend limit · ask your admin to raise it · your 5-hour limit resets 3:40pm (UTC).`, HALTED, null],
  ['time zone other than UTC: null', fiveHour('11:20pm (America/Toronto).'), HALTED, null],
  ['hour 13: null', fiveHour('13:20pm (UTC).'), HALTED, null],
  ['unreadable text: null', fiveHour('soon.'), HALTED, null],
  ['no body: null', null, HALTED, null],
];
for (const [name, body, haltedAt, expected] of RESET_CASES) expectEqual(name, fiveHourReset(body, haltedAt), expected);

// ## Halt comment for stalled sessions
expectEqual('stalled halt: lists each session with its run', stalledHalt().reason,
  'The last 3 sprint sessions on claude published nothing, so a cause outside the plan, such as an expired Claude sign-in or an empty DeepInfra balance, may stop every session on that agent:\n'
  + '- run a: https://github.com/o/r/actions/runs/1\n- run c: https://github.com/o/r/actions/runs/2\n- run a: https://github.com/o/r/actions/runs/3\n\n'
  + 'Remove the sprint-halt label once the cause is fixed.');
expectEqual('stalled halt: no reset read', fiveHourReset(stalledHalt().reason, HALTED), null);

// ## Halt comment for a usage limit
// Each row: the session's message and the comment.
const USAGE_LIMIT_CASES = [
  ['5-hour limit: the sprint controller removes the label', 'You\'ve hit your 5-hour limit · resets 11:20pm (UTC)',
    `${lead}You've hit your 5-hour limit · resets 11:20pm (UTC). The sprint controller removes the sprint-halt label at its first pass after the reset, unless it already did so for ${CAPS.resumes} halts of this sprint or a person comments here; then remove the label after the reset.`],
  ['monthly spend limit: a person removes the label', 'You\'ve hit your org\'s monthly spend limit · your 5-hour limit resets 3:40pm (UTC)',
    `${lead}You've hit your org's monthly spend limit · your 5-hour limit resets 3:40pm (UTC). Remove the sprint-halt label after the limit lifts.`],
  ['message ending with a period: one period', 'You\'ve hit your usage limit.',
    `${lead}You've hit your usage limit. Remove the sprint-halt label after the limit lifts.`],
];
for (const [name, message, expected] of USAGE_LIMIT_CASES) expectEqual(name, usageLimitBody(message), expected);

// ## Status of each task on the sprint dashboard
// Each row: a sprint state, and each task's fill and status after the pass.
function statusesOf(body) {
  const fills = new Map([...body.matchAll(/^ {2}class (\S+) (\w+)$/gm)].flatMap(([, nodes, fill]) => nodes.split(',').map((node) => [node, fill])));
  return Object.fromEntries([...body.matchAll(/^ {2}(t_\w+)\["([^<]*)<br\/>(.*)"\]$/gm)].map(([, node, id, text]) => [id, `${fills.get(node) || 'no fill'}: ${text}`]));
}
const STATUS_CASES = [
  ['chain at the start: the first task on its first try, the rest waiting',
    state({ tasks: chain }), { a: 'progress: running · try 1 of 2', b: 'no fill: waiting', c: 'no fill: waiting' }],
  ['first merged, second with an open pull request: each with its pull request',
    A_MERGED_B_OPEN, { a: 'done: merged · #1', b: 'progress: merging · #7', c: 'no fill: waiting' }],
  ['second try running: try 2 of 2',
    state({ tasks: chain, merged: [merged(A1)], runs: [run('b'), run('b', 'run', { active: true })] }), { a: 'done: merged · #1', b: 'progress: running · try 2 of 2', c: 'no fill: waiting' }],
  ['retry running: fixing a failed check', state({ open: [pull(A1, { failed: true })], runs: [run('a', 'retry', { active: true })] }), { a: 'progress: fixing a failed check · #7' }],
  ['retry started by the pass: fixing a failed check', state({ open: [pull(A1, { failed: true })] }), { a: 'progress: fixing a failed check · #7' }],
  ['conflict started by the pass: fixing a conflict', state({ open: [pull(A1, { mergeableState: 'dirty' })] }), { a: 'progress: fixing a conflict · #7' }],
  ['pull request closed by the pass after a run and a conflict session: failed at the try cap',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], runs: [run('a', 'run', { published: true }), run('a', 'conflict', { published: true })] }), { a: 'failed: 2 tries failed' }],
  ['dependency done while a plan-change issue is open: ready',
    state({ tasks: chain, merged: [merged(A1)], planChangeOpen: true }), { a: 'done: merged · #1', b: 'ready: ready', c: 'no fill: waiting' }],
  ['task at its try cap: tries failed', state({ runs: runs(3, 'a', 'run', { published: true }) }), { a: 'failed: 3 tries failed' }],
  ['task at its try cap before the last halt ended: its first try', state({ runs: runs(3, 'a', 'run'), budgetStart: 20 }), { a: 'progress: running · try 1 of 2' }],
  ['task done by a no-change result: no change', state({ noChange: [noChange('a')] }), { a: 'done: no change' }],
  ['run at an older plan version still running: its try at that plan version',
    state({ tasks: [task('a', { planVersion: 2 })], planVersion: 2, runs: [run('a', 'run', { active: true })] }), { a: 'progress: running · try 1 of 2' }],
  ['halted with a failed check: check failed', state({ halt: PERSON_HALT, open: [pull(A1, { failed: true })] }), { a: 'progress: check failed · #7' }],
  ['halted with a conflict: conflict', state({ halt: PERSON_HALT, open: [pull(A1, { mergeableState: 'dirty' })] }), { a: 'progress: conflict · #7' }],
  ['draft pull request: draft', state({ open: [pull(A1, { draft: true })] }), { a: 'progress: draft · #7' }],
  ['halted after a task\'s last tries failed: tries failed',
    state({ tasks: chain, merged: [merged(A1)], halt: PERSON_HALT, runs: runs(3, 'b', 'run') }), { a: 'done: merged · #1', b: 'failed: 3 tries failed', c: 'no fill: waiting' }],
];
for (const [name, s, expected] of STATUS_CASES) expectEqual(name, statusesOf(dashboardOf(s).body), expected);

// ## Alert at the top of the sprint dashboard
// Each row: a sprint state and the alert's lines.
const alertOf = (s) => {
  const body = dashboardOf(s).body;
  return body.slice(0, body.indexOf('\n\n')).split('\n');
};
const running = (...facts) => ['> [!NOTE]', '> **Running**', '>', ...facts.map((fact) => `> - ${fact}`)];
const timed = (taskId, mode, from, to, fields = {}) => run(taskId, mode, { created: T + from * MINUTE, started: T + from * MINUTE, ended: T + to * MINUTE, ...fields });
const LONG_CAUSE = 'x'.repeat(301);
const LONG_RUNS = `${'word '.repeat(59)}https://github.com/o/r/actions/runs/123`;
const ALERT_CASES = [
  ['no session yet: no tries', state({ tasks: chain, runs: [] }), running('0 of 3 tasks done', '1h 0m elapsed', '0 tries · 0m agent time')],
  ['a halt that ended: the halted part of the elapsed time',
    state({ tasks: chain, haltSpans: [[T + 10 * MINUTE, T + 40 * MINUTE]] }), running('0 of 3 tasks done', '1h 0m elapsed, 30m of it halted', '0 tries · 0m agent time')],
  ['a try that ended and one running: agent time to the pass',
    state({ tasks: chain, merged: [merged(A1)], runs: [timed('a', 'run', 5, 15, { published: true }), timed('b', 'run', 40, 40, { active: true })] }),
    running('1 of 3 tasks done', '1h 0m elapsed', '2 tries · 30m agent time')],
  ['a run of a task the plan no longer holds: no tries, no agent time',
    state({ tasks: chain, runs: [timed('z', 'run', 5, 35)] }), running('0 of 3 tasks done', '1h 0m elapsed', '0 tries · 0m agent time')],
  ['a replan: counted beside the tries',
    state({ tasks: chain, runs: [timed('a', 'run', 5, 15), timed('-', 'replan', 20, 25, { published: true })], planChangeOpen: true }),
    running('0 of 3 tasks done', '1h 0m elapsed', '1 try and 1 replan · 15m agent time')],
  ['every task merged: elapsed time and halted part to the last merge',
    state({ tasks: chain, merged: mergedAll, haltSpans: [[T + 100 * MINUTE, T + 150 * MINUTE]], now: T + 200 * MINUTE }),
    ['> [!TIP]', '> **Complete**', '>', '> - 3 of 3 tasks done', '> - 2h 0m elapsed, 20m of it halted', '> - 0 tries · 0m agent time']],
  ['halted by the sprint App: its comment', state({ halt: usageHalt() }), ['> [!CAUTION]', '> **Halted**', '>', `> ${FIVE_HOUR}`]],
  ['halted for stalled sessions: each line of the comment quoted',
    state({ halt: usageHalt({ comments: [haltComment('Three failed:\n- run a\n\nRemove the label.')] }) }),
    ['> [!CAUTION]', '> **Halted**', '>', '> Three failed:', '> - run a', '>', '> Remove the label.']],
  ['cause past 300 characters with spaces: cut at the last space, with a link to the comment',
    state({ halt: usageHalt({ comments: [haltComment(LONG_RUNS, { url: 'https://github.com/o/r/issues/9#issuecomment-1' })] }) }),
    ['> [!CAUTION]', '> **Halted**', '>', `> ${'word '.repeat(58)}word … [Read the whole comment](https://github.com/o/r/issues/9#issuecomment-1)`]],
  ['cause past 300 characters with no space: cut at 300, with a link to the comment',
    state({ halt: usageHalt({ comments: [haltComment(LONG_CAUSE, { url: 'https://github.com/o/r/issues/9#issuecomment-1' })] }) }),
    ['> [!CAUTION]', '> **Halted**', '>', `> ${LONG_CAUSE.slice(0, 300)} … [Read the whole comment](https://github.com/o/r/issues/9#issuecomment-1)`]],
  ['halted by a person: how to resume', state({ halt: PERSON_HALT }), ['> [!CAUTION]', '> **Halted**', '>', '> The sprint-halt label is on this issue. Remove it to resume.']],
];
for (const [name, s, expected] of ALERT_CASES) expectEqual(name, alertOf(s), expected);

// ## Tasks table of the sprint dashboard
// Each row: a sprint state and the table's rows, the Total row included.
const FILES = 'https://github.com/o/r/blob/main/docs/sprint-plans/s';
const taskLink = (taskId) => `[${taskId}](${FILES}/tasks/${taskId}.md)`;
const tableOf = (s) => /\n\| --- \| --- \| ---: \| ---: \| --- \|\n((?:\|.*\n)+)/.exec(dashboardOf(s).body)[1].trimEnd().split('\n');
const TABLE_CASES = [
  ['no session yet: every task in task file order, no tries, the pass\'s time on the task it starts, blank time and agent on the rest', state({ tasks: chain }),
    [`| ${taskLink('a')} | running · try 1 of 2 | 0 | started 10:00 am |  |`, `| ${taskLink('b')} | waiting | 0 |  |  |`, `| ${taskLink('c')} | waiting | 0 |  |  |`, '| **Total** | 0 done | 0 | 0m |  |']],
  ['a later task tried first: its row before the tasks with no try, with its session\'s start',
    state({ tasks: [task('a'), task('b'), task('c')], runs: [timed('c', 'run', 1, 11, { active: true })] }),
    [`| ${taskLink('c')} | running · try 1 of 2 | 1 | started 9:01 am | Claude Code |`, `| ${taskLink('a')} | running · try 1 of 2 | 0 | started 10:00 am |  |`, `| ${taskLink('b')} | running · try 1 of 2 | 0 | started 10:00 am |  |`, '| **Total** | 0 done | 1 | 59m |  |']],
  ['a replan and a task done with no try: the replan first, the task with no tries and blank time and agent',
    state({ tasks: [task('a')], noChange: [noChange('a')], runs: [timed('-', 'replan', 5, 9, { published: true })] }),
    ['| replan to v1 | published |  | 4m | Claude Code |', `| ${taskLink('a')} | no change | 0 |  |  |`, '| **Total** | 1 done | 0 | 4m |  |']],
  ['tasks in the order of their first try, with failed tries, agent time or start, and agent',
    state({ tasks: [task('a'), task('b')], open: [pull(A1)], runs: [timed('b', 'run', 1, 11, { agent: 'opencode' }), timed('a', 'run', 2, 5), timed('a', 'run', 6, 10, { published: true })] }),
    [`| ${taskLink('b')} | running · try 2 of 2 | 1 (1 failed) | started 10:00 am | opencode |`, `| ${taskLink('a')} | merging · #7 | 2 (1 failed) | 7m | Claude Code |`, '| **Total** | 0 done | 3 (2 failed) | 17m |  |']],
  ['a replan between tries: its own row, no tries',
    state({ tasks: [task('a', { planVersion: 2 })], planVersion: 2, runs: [timed('a', 'run', 1, 4), timed('-', 'replan', 5, 9, { planVersion: 2, published: true }), timed('a', 'run', 10, 12, { planVersion: 2, active: true, agent: 'opencode' })] }),
    [`| ${taskLink('a')} | running · try 1 of 2 | 2 (1 failed) | started 9:10 am | Claude Code, opencode |`, '| replan to v2 | published |  | 4m | Claude Code |', '| **Total** | 0 done | 2 (1 failed) | 57m |  |']],
  ['a task merged while a session on it runs: its agent time to the pass',
    state({ tasks: [task('a')], merged: [merged(A1)], runs: [timed('a', 'retry', 40, 40, { active: true })] }),
    [`| ${taskLink('a')} | merged · #1 | 1 | 20m | Claude Code |`, '| **Total** | 1 done | 1 | 20m |  |']],
  ['a replan running: its start, and the Total counts it to the pass',
    state({ tasks: [task('a')], planChangeOpen: true, runs: [timed('a', 'run', 1, 4), timed('-', 'replan', 5, 5, { planVersion: 2, active: true })] }),
    [`| ${taskLink('a')} | ready | 1 (1 failed) | 3m | Claude Code |`, '| replan to v2 | running |  | started 9:05 am | Claude Code |', '| **Total** | 0 done | 1 (1 failed) | 58m |  |']],
];
for (const [name, s, expected] of TABLE_CASES) expectEqual(name, tableOf(s), expected);

// ## Sprint dashboard text
const TWO = [task('a'), task('b-c', { dependsOn: ['a'] })];
expectEqual('two tasks, one merged after a failed try and one this pass starts: the alert, the time of the pass, names with statuses, the fills, the Tasks table with linked names, the caption, and the plan link',
  dashboardOf(state({
    tasks: TWO, now: T + 192 * MINUTE,
    merged: [merged(A1, { number: 11, mergedAt: T + 90 * MINUTE })],
    runs: [timed('a', 'run', 10, 20), timed('a', 'run', 30, 44, { published: true })],
  })).body,
  [
    '> [!NOTE]',
    '> **Running**',
    '>',
    '> - 1 of 2 tasks done',
    '> - 3h 12m elapsed',
    '> - 2 tries · 24m agent time',
    '',
    'Last updated Dec 7, 12:12 pm EST',
    '',
    '```mermaid',
    'flowchart TD',
    '  t_a["a<br/>merged · #11"]',
    '  t_b_c["b-c<br/>running · try 1 of 2"]',
    '  t_a --> t_b_c',
    '  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328',
    '  class t_a done',
    '  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328',
    '  class t_b_c progress',
    '  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328',
    '  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328',
    '```',
    '',
    '### Tasks',
    '',
    '| Task | Result | Tries | Agent time | Ran on |',
    '| --- | --- | ---: | ---: | --- |',
    `| ${taskLink('a')} | merged · #11 | 2 (1 failed) | 24m | Claude Code |`,
    `| ${taskLink('b-c')} | running · try 1 of 2 | 0 | started 12:12 pm |  |`,
    '| **Total** | 1 done | 2 (1 failed) | 24m |  |',
    '',
    'Agent time: the total length of the sessions\' workflow runs.',
    'While a session runs, its row shows when the session started, and the Total counts the session up to the last update.',
    '',
    'Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.',
    '',
    `Plan: [sprint.md](${FILES}/sprint.md)`,
    '',
  ].join('\n'));
expectEqual('sprint at xhigh effort: the caption holds it for task sessions on Claude Code alone',
  /^Claude Code runs .*$/m.exec(dashboardOf(state({ claudeEffort: 'xhigh' })).body)[0].match(/at \w+ effort/g),
  ['at xhigh effort', 'at high effort', 'at high effort']);
const COMPLETE_BODY = dashboardOf(state({ tasks: chain, merged: mergedAll })).body;
expectEqual('every task merged: no plan link, no last update, and no line on a running session', ['Plan: ', 'Last updated', 'While a session runs'].filter((text) => COMPLETE_BODY.includes(text)), []);
expectEqual('halted: the time of the pass under the alert',
  dashboardOf(state({ halt: PERSON_HALT })).body.split('\n\n')[1], 'Last updated Dec 7, 10:00 am EST');

// ## Contrast of the sprint dashboard fills
// Each fill gives the node's text color a contrast of at least 4.5 to 1, the
// WCAG minimum for text, computed with the WCAG relative luminance.
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
expectEqual('contrast of white against black: 21', Math.round(contrast('#ffffff', '#000000')), 21);
for (const [state, style] of Object.entries(DASHBOARD_FILLS)) {
  const fill = /fill:(#[0-9a-f]{6})/.exec(style)[1];
  const color = /color:(#[0-9a-f]{6})/.exec(style)[1];
  expectEqual(`${state} fill: text at 4.5 to 1 or more`, contrast(fill, color) >= 4.5, true);
}

// ## No-change result first line read back
const NO_CHANGE_CASES = [
  ['line written here: read back', `${noChangeLine('a-b', 2)}\n\nThe goal already holds.`, { task: 'a-b', planVersion: 2 }],
  ['CRLF line ends: read', 'No change: a v1\r\nText.', { task: 'a', planVersion: 1 }],
  ['line alone: read', 'No change: a v1', { task: 'a', planVersion: 1 }],
  ['first line with more text after it: null', 'No change: a v1 because', null],
  ['the line below another first line: null', 'Note\nNo change: a v1', null],
  ['plan version 0: null', 'No change: a v0', null],
  ['no body: null', null, null],
];
for (const [name, body, expected] of NO_CHANGE_CASES) expectEqual(name, parseNoChange(body), expected);

// ## Newest tries in run mode of a task
// Each row: the sprint's session runs and the run ids of task a's newest
// finished tries in run mode at plan version 1, newest first.
const tryRun = (id, fields = {}) => run('a', 'run', { id, created: id, ...fields });
const RECENT_TRIES_CASES = [
  ['no tries: none', [], []],
  ['two tries: both, newest first', [tryRun(1), tryRun(2)], [2, 1]],
  ['a try that published, then one that did not: both', [tryRun(1, { published: true }), tryRun(2)], [2, 1]],
  ['try still running: left out', [tryRun(1), tryRun(2, { active: true })], [1]],
  ['retry and conflict sessions, another task, an older plan version: left out',
    [tryRun(1), tryRun(2, { mode: 'retry' }), tryRun(3, { mode: 'conflict' }), tryRun(4, { task: 'b' }), tryRun(5, { planVersion: 2 })], [1]],
  ['more tries than the try cap: the newest at the cap', [tryRun(1), tryRun(2), tryRun(3)], [3, 2].slice(0, CAPS.tries)],
];
for (const [name, sessionRunsOf, expected] of RECENT_TRIES_CASES) expectEqual(name, recentRunTries(sessionRunsOf, 'a', 1), expected);

// ## Tasks the titles of open plan-change issues name
// Each row: the titles and the tasks of sprint s they name, among a, b-c,
// and d.
const PLAN_CHANGE_TASK_CASES = [
  ['title with a summary and one without: both tasks', ['Plan change: s/a: stopped at the turn cap', 'Plan change: s/b-c'], ['a', 'b-c']],
  ['two issues on one task: the task once', ['Plan change: s/a', 'Plan change: s/a: needs a person'], ['a']],
  ['another sprint, an unknown task, another title: none', ['Plan change: t/a', 'Plan change: s/z', 'Sprint: s'], []],
];
for (const [name, titles, expected] of PLAN_CHANGE_TASK_CASES) expectEqual(name, planChangeTasks(titles, 's', new Set(['a', 'b-c', 'd'])), expected);

// ## Elapsed time written in hours and minutes
const ELAPSED_CASES = [
  ['zero', 0, '0m'],
  ['one minute', MINUTE, '1m'],
  ['119 seconds: whole minutes', 119000, '1m'],
  ['59 minutes: minutes alone', 59 * MINUTE, '59m'],
  ['one hour: zero minutes kept', 60 * MINUTE, '1h 0m'],
  ['3 hours 12 minutes', 192 * MINUTE, '3h 12m'],
  ['more than a day: hours keep counting', 26 * 60 * MINUTE + 5 * MINUTE, '26h 5m'],
];
for (const [name, ms, expected] of ELAPSED_CASES) expectEqual(name, elapsedText(ms), expected);

// ## Clock time written in the sprint dashboard's time zone
const CLOCK_CASES = [
  ['afternoon in winter: standard time', '2026-12-22T22:58:45Z', '5:58 pm'],
  ['same UTC time in summer: daylight time', '2026-07-22T22:58:45Z', '6:58 pm'],
  ['midnight: 12 am', '2026-12-22T05:00:00Z', '12:00 am'],
  ['noon: 12 pm', '2026-12-22T17:00:00Z', '12:00 pm'],
];
for (const [name, time, expected] of CLOCK_CASES) expectEqual(name, clockText(Date.parse(time)), expected);

// ## Plan pull request number read from the plan commit's subject
const PULL_CASES = [
  ['squash merge subject: the number', 'plan: a refactor pass over ten extension files (#986)', 986],
  ['no number: null', 'plan: a refactor pass', null],
  ['number before the end: null', 'plan (#986) and more', null],
  ['two numbers: the last', 'revert (#3) of (#4)', 4],
  ['empty subject: null', '', null],
];
for (const [name, subject, expected] of PULL_CASES) expectEqual(name, pullOf(subject), expected);

// ## Manual tests read from a pull request body
const MANUAL_CASES = [
  ['two unchecked boxes and a checked one: two', '## Manual tests\n\n- [ ] One.\n- [x] Done.\n- [ ] Two.\n', ['- [ ] One.', '- [ ] Two.']],
  ['boxes under another heading: none', '## Tested\n\n- [ ] Not this.\n', []],
  ['section ended by the next heading: the boxes before it', '## Manual tests\n- [ ] One.\n## Notes\n- [ ] Not this.\n', ['- [ ] One.']],
  ['subheading inside the section: boxes under it kept', '## Manual tests\n### Chrome\n- [ ] One.\n', ['- [ ] One.']],
  ['CRLF line ends: read', '## Manual tests\r\n\r\n- [ ] One.\r\n', ['- [ ] One.']],
  ['no body: none', null, []],
];
for (const [name, body, expected] of MANUAL_CASES) expectEqual(name, manualTests(body), expected);

// ## Run titles the session workflow writes
// The run-name line of the session workflow, filled in, reads back.
const session = fs.readFileSync(path.join(WORKFLOWS, 'sprint-session.yml'), 'utf8');
const runName = /^run-name: (.+)$/m.exec(session);
if (!runName) {
  fail('session workflow run-name: found', 'no run-name line');
} else {
  const fill = (inputs) => runName[1].replace(/\$\{\{ inputs\.(\w+)( \|\| '-')? \}\}/g, (_, key, dash) => inputs[key] || (dash ? '-' : ''));
  const TITLE_CASES = [
    ['task run: mode, task, version, agent', fill({ sprint: 's', mode: 'retry', task: 'a-b', plan_version: '2', agent: 'opencode' }), 's',
      { mode: 'retry', task: 'a-b', planVersion: 2, agent: 'opencode' }],
    ['replan run with no task: dash', fill({ sprint: 's', mode: 'replan', task: '', plan_version: '3', agent: 'claude' }), 's',
      { mode: 'replan', task: '-', planVersion: 3, agent: 'claude' }],
    ['retrospective run with no task: dash', fill({ sprint: 's', mode: 'retro', task: '', plan_version: '2', agent: 'claude' }), 's',
      { mode: 'retro', task: '-', planVersion: 2, agent: 'claude' }],
    ['run started before the agent input: Claude Code', 'sprint s run a v1', 's', { mode: 'run', task: 'a', planVersion: 1, agent: 'claude' }],
    ['other sprint: null', fill({ sprint: 't', mode: 'run', task: 'a', plan_version: '1', agent: 'claude' }), 's', null],
    ['unknown mode: null', 'sprint s fix a v1 claude', 's', null],
    ['unknown agent: null', 'sprint s run a v1 other', 's', null],
    ['replan on opencode, which the agent table holds no row for: null', 'sprint s replan - v2 opencode', 's', null],
  ];
  for (const [name, title, slug, expected] of TITLE_CASES) expectEqual(name, parseRunTitle(title, slug), expected);
}

// The lines after lines[i] indented deeper than it.
const blockAfter = (lines, i) => {
  const indent = lines[i].search(/\S/);
  const end = lines.findIndex((line, j) => j > i && line.trim() && line.search(/\S/) <= indent);
  return lines.slice(i + 1, end < 0 ? undefined : end);
};
// The lines of the session workflow's step of that name, from its name
// line to the next step, or an empty list.
const stepLines = (name) => {
  const lines = session.split('\n');
  const start = lines.findIndex((line) => line.trim() === `- name: ${name}`);
  return start < 0 ? [] : [lines[start], ...blockAfter(lines, start)];
};
// The value of key in the session workflow's step of that name, or undefined.
const stepKey = (name, key) => {
  const lines = stepLines(name);
  const keyIndent = lines.length && lines[0].search(/\S/) + 2;
  const line = lines.find((l) => l.search(/\S/) === keyIndent && l.trim().startsWith(`${key}: `));
  return line && line.trim().slice(key.length + 2);
};
// The run script of the session workflow's step of that name, without the
// block's indentation, as YAML reads it, or null. A here-document in a step
// ends only on an unindented line.
const workflowStep = (name) => {
  const lines = stepLines(name);
  const oneLine = lines.map((line) => /^ +run: (?!\|$)(.+)$/.exec(line)).find(Boolean);
  if (oneLine) return oneLine[1];
  const run = lines.findIndex((line) => /^ +run: \|$/.test(line));
  if (run < 0) return null;
  const block = blockAfter(lines, run);
  const indent = block[0].search(/\S/);
  return block.map((line) => line.slice(indent)).join('\n');
};
const agentSession = fs.readFileSync(path.join(__dirname, 'agent-session.sh'), 'utf8');
// The text of the agent session script's function of that name, from its
// first line to its closing brace, or an empty string.
const sessionFunction = (name) => (new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?\\n\\}$`, 'm').exec(agentSession) || [''])[0];
// Runs a step's script under the shell GitHub runs a step in, from the
// repository root, with RUNNER_TEMP holding files, a map from a path to its
// text, and the copy of the agent session script the prepare step takes. A
// file under bin/ is a command stub that comes first on PATH.
// Returns the step's exit status, what it printed, the outputs it set, the
// files it left in the output folder, by path inside it, and the text of
// each RUNNER_TEMP file keep names, or null for none.
function runStep(script, files, env = {}, keep = []) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-step-'));
  const out = path.join(temp, 'sprint-out');
  fs.mkdirSync(out);
  fs.mkdirSync(path.join(temp, 'bin'));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(temp, file)), { recursive: true });
    fs.writeFileSync(path.join(temp, file), text, { mode: file.startsWith('bin/') ? 0o755 : 0o644 });
  }
  fs.copyFileSync(path.join(__dirname, 'agent-session.sh'), path.join(temp, 'agent-session.sh'));
  fs.writeFileSync(path.join(temp, 'step.sh'), script);
  fs.writeFileSync(path.join(temp, 'outputs'), '');
  const ran = childProcess.spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', path.join(temp, 'step.sh')], {
    cwd: path.join(__dirname, '..'), encoding: 'utf8',
    env: { ...process.env, PATH: `${path.join(temp, 'bin')}:${process.env.PATH}`, RUNNER_TEMP: temp, GITHUB_OUTPUT: path.join(temp, 'outputs'), ...env },
  });
  const left = Object.fromEntries(fs.readdirSync(out, { recursive: true }).sort()
    .filter((f) => fs.statSync(path.join(out, f)).isFile()).map((f) => [f, fs.readFileSync(path.join(out, f), 'utf8')]));
  const outputs = fs.readFileSync(path.join(temp, 'outputs'), 'utf8');
  const kept = Object.fromEntries(keep.map((f) => [f, fs.existsSync(path.join(temp, f)) ? fs.readFileSync(path.join(temp, f), 'utf8') : null]));
  fs.rmSync(temp, { recursive: true });
  return { status: ran.status, printed: ran.stdout, outputs, left, kept };
}
// ## Halt files the session workflow writes from a session's output
// Each row: the session step's outcome, the session's result, its standard
// error, and the halt files the detection step writes, with their text.
const detectHalt = workflowStep('Detect a usage limit');
if (!detectHalt) {
  fail('session workflow halt detection step: found', 'no step of that name with a run script');
} else {
  // The session's output as stream-json: an assistant line, then its result.
  const result = (fields) => [
    JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'Working.' }] } }),
    JSON.stringify({ type: 'result', subtype: 'success', num_turns: 1, duration_ms: 1000, ...fields }),
  ].join('\n');
  const HALT_FILE_CASES = [
    ['usage limit in the result: usage-limit file alone', 'failure',
      result({ is_error: true, result: 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)' }), '',
      { 'usage-limit.txt': 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n' }],
    ['usage limit in standard error: usage-limit file alone', 'failure', '', 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n',
      { 'usage-limit.txt': 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n' }],
    ['usage limit in the result of a later leg: usage-limit file alone', 'failure',
      `${result({ result: 'Reviewed.' })}\n${result({ is_error: true, result: 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)' })}`, '',
      { 'usage-limit.txt': 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n' }],
    ['failed sign-in: no file', 'failure', result({ is_error: true, api_error_status: 401, result: 'Failed to authenticate. API Error: 401' }), '', {}],
    ['successful session: no file', 'success', result({ is_error: false, result: 'Done.' }), '', {}],
  ];
  for (const [name, outcome, json, err, expected] of HALT_FILE_CASES) {
    expectEqual(name, runStep(detectHalt, { 'session.jsonl': json, 'session.err': err }, { OUTCOME: outcome }).left, expected);
  }
}

// ## Usage-limit halt read from a session's output folder
// Each row: the text of usage-limit.txt and the halt body the controller
// reads.
const LIMIT = 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)';
const USAGE_LIMIT_FILE_CASES = [
  ['file the detection step writes: its message', `${LIMIT}\n`, usageLimitBody(LIMIT)],
  ['message over 200 characters: cut at 200', `${'x'.repeat(250)}\n`, usageLimitBody('x'.repeat(200))],
];
for (const [name, text, expected] of USAGE_LIMIT_FILE_CASES) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-halt-'));
  fs.writeFileSync(path.join(out, 'usage-limit.txt'), text);
  expectEqual(name, readUsageLimit(out), expected);
  fs.rmSync(out, { recursive: true });
}

// ## Session stats the session workflow records from a session's output
// Each row: the agent, the files the run step wrote, the turn cap, and the
// stats file the record step leaves, or null for none. The start mark sits
// three minutes before the time the date stub prints.
const recordStats = workflowStep('Record the session\'s figures');
const recordEnv = (agent, maxTurns = '80') => ({ AGENT: agent, MAX_TURNS: maxTurns, PROVIDER: 'deepinfra', LLM: 'm', EFFORT: 'high' });
// The opencode stub prints stats.json, opencode's statistics reply, when the
// row holds one.
const marked = (files) => ({ 'session-start-ms': '1000000\n', 'bin/date': `#!/bin/sh\necho ${1000000 + 3 * MINUTE}\n`,
  'bin/opencode': '#!/bin/sh\ncat "$RUNNER_TEMP/stats.json"\n', ...files });
if (!recordStats) {
  fail('session workflow stats step: found', 'no step of that name with a run script');
} else {
  const claudeResult = (fields) => JSON.stringify({ type: 'result', subtype: 'success', num_turns: 4, duration_ms: 9000, ...fields });
  const claudeInit = (model = 'claude-opus-5-5') => JSON.stringify({ type: 'system', subtype: 'init', model });
  const claudeOutput = (...results) => [claudeInit(), ...results].join('\n');
  const steps = (count, lastReason = 'tool-calls') => Array.from({ length: count }, (_, i) => [
    JSON.stringify({ type: 'step_start', timestamp: 1000 + i * 100 }),
    JSON.stringify({ type: 'step_finish', timestamp: 1000 + i * 100 + 50, part: { reason: i === count - 1 ? lastReason : 'tool-calls' } }),
  ]).flat().join('\n');
  const legs = (...texts) => texts.join(`\n${JSON.stringify({ type: 'background_wait', timestamp: 1, jobs: [] })}\n`);
  const figures = (input = null, output = null, cacheRead = null, cacheWrite = null, cost = null) => ({ input, output, cache_read: cacheRead, cache_write: cacheWrite, cost });
  const claude = (turns, subtype, models, model = 'claude-opus-5-5', usage = figures()) => ({ subtype, num_turns: turns, duration_ms: 3 * MINUTE, models, model, effort: 'high', ...usage });
  const opencode = (turns, subtype) => ({ subtype, num_turns: turns, duration_ms: 3 * MINUTE, models: ['deepinfra/m'], model: 'deepinfra/m', effort: 'high', ...figures() });
  const STATS_CASES = [
    ['Claude Code result: its turns and models, its init line\'s model, the effort passed, the time since the start mark', 'claude',
      { 'session.jsonl': claudeOutput(claudeResult({ modelUsage: { 'claude-sonnet-5-5': {}, 'claude-haiku-5-5': {} } })) }, '80',
      claude(4, 'success', ['claude-haiku-5-5', 'claude-sonnet-5-5'], undefined, figures(0, 0, 0, 0))],
    ['Claude Code results of three session legs: turns summed, models joined', 'claude',
      { 'session.jsonl': claudeOutput(claudeResult({ num_turns: 30, modelUsage: { a: {} } }), claudeResult({ num_turns: 2 }), claudeResult({ num_turns: 3, modelUsage: { b: {}, a: {} } })) }, '80',
      claude(35, 'success', ['a', 'b'], undefined, figures(0, 0, 0, 0))],
    ['Claude Code leg stopped at the cap, then a later leg: stopped at the cap', 'claude',
      { 'session.jsonl': claudeOutput(claudeResult({ num_turns: 80, subtype: 'error_max_turns' }), claudeResult({ num_turns: 2 })) }, '80',
      claude(82, 'error_max_turns', [])],
    ['Claude Code init lines of two session legs: the first line\'s model', 'claude',
      { 'session.jsonl': [claudeInit(), claudeResult(), claudeInit('claude-haiku-5-5'), claudeResult()].join('\n') }, '80',
      claude(8, 'success', [])],
    ['Claude Code output with no init line: no model', 'claude', { 'session.jsonl': claudeResult() }, '80', claude(4, 'success', [], null)],
    ['Claude Code output with no result: no stats', 'claude', { 'session.jsonl': claudeOutput() }, '80', null],
    ['no Claude Code output: no stats', 'claude', {}, '80', null],
    ['opencode steps under the cap: count', 'opencode', { 'session.jsonl': steps(3) }, '80', opencode(3, 'success')],
    ['opencode steps at the cap: stopped at the cap', 'opencode', { 'session.jsonl': steps(2) }, '2', opencode(2, 'error_max_turns')],
    ['opencode steps at the cap, the last one ending on stop: not stopped at the cap', 'opencode', { 'session.jsonl': steps(2, 'stop') }, '2',
      opencode(2, 'success')],
    ['opencode legs each under the cap, over it in sum: steps summed, not stopped at the cap', 'opencode',
      { 'session.jsonl': legs(steps(2), steps(1), steps(2, 'stop')) }, '3', opencode(5, 'success')],
    ['opencode first leg at the cap ending on a tool call: stopped at the cap', 'opencode',
      { 'session.jsonl': legs(steps(2), steps(1, 'stop')) }, '2', opencode(3, 'error_max_turns')],
    ['opencode steps with a line that is not JSON: that line skipped', 'opencode', { 'session.jsonl': `not json\n${steps(3)}\nnot json` }, '80',
      opencode(3, 'success')],
    ['opencode output with no step: no stats', 'opencode', { 'session.jsonl': JSON.stringify({ type: 'error', timestamp: 1 }) }, '80', null],
    ['no opencode output: no stats', 'opencode', {}, '80', null],
  ];
  for (const [name, agent, files, maxTurns, expected] of STATS_CASES) {
    const { left } = runStep(recordStats, marked(files), recordEnv(agent, maxTurns));
    expectEqual(name, left['session-stats.json'] ? JSON.parse(left['session-stats.json']) : null, expected);
  }

  // ## Tokens and cost the record step writes
  // Each row: the agent, what the session printed for Claude Code or what
  // opencode's statistics command prints, and the stats file's tokens and
  // cost, or null for no stats file.
  const usageResult = (modelUsage) => claudeResult({ modelUsage });
  const USAGE_CASES = [
    ['Claude Code, two models: their counts and costs summed, a missing count as 0', 'claude',
      usageResult({ a: { inputTokens: 1, outputTokens: 2, cacheReadInputTokens: 3, cacheCreationInputTokens: 4, costUSD: 3.5 }, b: { inputTokens: 10, costUSD: 0.25 } }),
      figures(11, 2, 3, 4, 3.75)],
    ['Claude Code, no cost: cost null', 'claude', usageResult({ a: { inputTokens: 1 } }), figures(1, 0, 0, 0)],
    ['Claude Code, several results and a line that is not JSON: the last result\'s', 'claude',
      [usageResult({ a: { inputTokens: 1 } }), 'not json', usageResult({ a: { inputTokens: 5 } })].join('\n'), figures(5, 0, 0, 0)],
    ['Claude Code, a later result with no models: the last result that holds them', 'claude',
      [usageResult({ a: { inputTokens: 5 } }), claudeResult()].join('\n'), figures(5, 0, 0, 0)],
    ['Claude Code, no models: null', 'claude', usageResult({}), figures()],
    ['Claude Code, a model that is not an object and a count as text: both left out', 'claude',
      usageResult({ a: 5, b: { inputTokens: '12', outputTokens: 3, costUSD: 1 } }), figures(0, 3, 0, 0, 1)],
    ['Claude Code, no result: no stats', 'claude', claudeInit(), null],
    ['opencode, tokens at the top: read, with the cost', 'opencode', JSON.stringify({ input: 5, output: 6, cache: { read: 7, write: 8 }, cost: 0.14 }),
      figures(5, 6, 7, 8, 0.14)],
    ['opencode, reasoning counted apart: added to the output', 'opencode', JSON.stringify({ tokens: { input: 5, output: 6, reasoning: 20 } }), figures(5, 26)],
    ['opencode, tokens nested: the first match, depth first, no cache as null', 'opencode',
      JSON.stringify({ totals: { tokens: { input: 1, output: 2 } }, later: { input: 3, output: 4 } }), figures(1, 2)],
    ['opencode, no token counts: tokens null, the cost read', 'opencode', JSON.stringify({ days: [{ input: 'x' }], cost: 1 }), figures(null, null, null, null, 1)],
    ['opencode, reply not JSON: null', 'opencode', 'not json', figures()],
    ['opencode, statistics command failing after part of a reply: null', 'opencode', null, figures()],
  ];
  const usageOf = (stats) => stats && figures(stats.input, stats.output, stats.cache_read, stats.cache_write, stats.cost);
  for (const [name, agent, printed, expected] of USAGE_CASES) {
    const failing = { 'bin/opencode': '#!/bin/sh\nprintf \'{"input": 1,\'\nexit 1\n' };
    const files = agent === 'claude' ? { 'session.jsonl': printed } : { 'session.jsonl': steps(1), ...(printed === null ? failing : { 'stats.json': printed }) };
    const { left } = runStep(recordStats, marked(files), recordEnv(agent));
    expectEqual(name, usageOf(left['session-stats.json'] ? JSON.parse(left['session-stats.json']) : null), expected);
  }

  expectEqual('no start mark: no stats',
    runStep(recordStats, { 'session.jsonl': steps(3) }, recordEnv('opencode')).left, {});
  const ranSession = runStep(workflowStep('Run the session on Claude Code') || '', { 'prompt.md': 'p', 'bin/claude': '#!/bin/bash\n' },
    { AGENT: 'claude', MAX_TURNS: '80', LLM: 'm', EFFORT: 'high' }, ['session-start-ms']);
  expectEqual('run step: writes the start mark the record step reads', Boolean(ranSession.kept['session-start-ms']), true);
}

// ## Session output the record step writes for the diagnosis prompt
// Each row: the agent, what the session printed, and the session-output.txt
// the record step writes.
if (recordStats) {
  const { REASONING } = require('./subagent-log.js');
  const SESSION_OUTPUT_CASES = [
    ['Claude Code: the main thread\'s reasoning, text, and tool calls, a subagent\'s line and a line that is not JSON left out', 'claude', [
      JSON.stringify({ type: 'assistant', message: { content: [{ type: 'thinking', thinking: '' }, { type: 'thinking', thinking: 'The tests come first.' }, { type: 'text', text: 'Running the tests.' }, { type: 'tool_use', name: 'Bash', input: { command: 'node js/tests.js' } }] } }),
      JSON.stringify({ type: 'assistant', parent_tool_use_id: 'x', message: { content: [{ type: 'thinking', thinking: 'A subagent reason.' }, { type: 'text', text: 'A subagent line.' }] } }),
      JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } }),
      'not json',
    ], `${REASONING}The tests come first.\nRunning the tests.\n[Bash] {"command":"node js/tests.js"}\n`],
    ['opencode: its reasoning, text, and tool calls, a step line left out', 'opencode', [
      JSON.stringify({ type: 'reasoning', part: { text: '' } }),
      JSON.stringify({ type: 'reasoning', part: { text: 'The tests come first.' } }),
      JSON.stringify({ type: 'text', part: { text: 'Running the tests.' } }),
      JSON.stringify({ type: 'tool_use', part: { tool: 'shell', state: { input: { command: 'node js/tests.js' } } } }),
      JSON.stringify({ type: 'step_finish', part: { reason: 'tool-calls' } }),
    ], `${REASONING}The tests come first.\nRunning the tests.\n[shell] {"command":"node js/tests.js"}\n`],
    ['tool input over 300 characters: its first 300', 'opencode',
      [JSON.stringify({ type: 'tool_use', part: { tool: 'write', state: { input: { text: 'x'.repeat(400) } } } })],
      `[write] ${`{"text":"${'x'.repeat(400)}"}`.slice(0, 300)}\n`],
  ];
  for (const [name, agent, lines, expected] of SESSION_OUTPUT_CASES) {
    const ran = runStep(recordStats, marked({ 'session.jsonl': lines.join('\n') }), recordEnv(agent), ['session-output.txt']);
    expectEqual(name, ran.kept['session-output.txt'], expected);
  }
}

// ## Subagent prompts the record step writes for a benchmark
// Each row: the agent, what the session printed, and the subagent-prompts.txt
// the record step writes.
if (recordStats) {
  const longPrompt = 'p'.repeat(400);
  const SUBAGENT_PROMPT_CASES = [
    ['Claude Code: each subagent start and follow-up message in full, other tools and a subagent\'s own calls left out', 'claude', [
      JSON.stringify({ type: 'assistant', message: { content: [
        { type: 'tool_use', name: 'Agent', input: { description: 'find a.js', prompt: longPrompt } },
        { type: 'tool_use', name: 'Bash', input: { command: 'ls' } },
        { type: 'tool_use', name: 'SendMessage', input: { to: 'r1', message: 'Round 2.' } }] } }),
      JSON.stringify({ type: 'assistant', parent_tool_use_id: 'x', message: { content: [{ type: 'tool_use', name: 'Agent', input: { description: 'nested', prompt: 'n' } }] } }),
    ], `[Agent] find a.js\n${longPrompt}\n\n[SendMessage] r1\nRound 2.\n\n`],
    ['opencode: each subagent call in full, a follow-up named by its session', 'opencode', [
      JSON.stringify({ type: 'tool_use', part: { tool: 'subagent', state: { input: { description: 'find a.js', prompt: longPrompt } } } }),
      JSON.stringify({ type: 'tool_use', part: { tool: 'subagent', state: { input: { sessionID: 's1', prompt: 'Round 2.' } } } }),
      JSON.stringify({ type: 'tool_use', part: { tool: 'shell', state: { input: { command: 'ls' } } } }),
    ], `[subagent] find a.js\n${longPrompt}\n\n[subagent] s1\nRound 2.\n\n`],
    ['no subagent: an empty file', 'claude',
      [JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'Done.' }] } })], ''],
  ];
  for (const [name, agent, lines, expected] of SUBAGENT_PROMPT_CASES) {
    const ran = runStep(recordStats, marked({ 'session.jsonl': lines.join('\n') }), recordEnv(agent), ['subagent-prompts.txt']);
    expectEqual(name, ran.kept['subagent-prompts.txt'], expected);
  }
}

// ## Files the check command lets through
// Each row: the files in the folder, the command's exit status, and the
// files it leaves.
const CHECK_CASES = [
  ['no file holds the key: passes, files kept', { 'sprint-out/output.md': 'clean' }, 0, { 'output.md': 'clean' }],
  ['a file holds the key: fails, every file removed', { 'sprint-out/output.md': 'clean', 'sprint-out/sub/changes.diff': 'has k3y-value' }, 1, {}],
  ['no files: passes', {}, 0, {}],
];
for (const [name, files, status, left] of CHECK_CASES) {
  const ran = runStep('bash "$RUNNER_TEMP/agent-session.sh" check "$RUNNER_TEMP/sprint-out"', files, { AGENT: 'claude', KEY: 'k3y-value' });
  expectEqual(name, [ran.status, ran.left], [status, left]);
}
const linked = runStep('ln -s "$RUNNER_TEMP/elsewhere.md" "$RUNNER_TEMP/sprint-out/output.md"\nbash "$RUNNER_TEMP/agent-session.sh" check "$RUNNER_TEMP/sprint-out"',
  { 'elsewhere.md': 'clean', 'sprint-out/changes.diff': 'clean' }, { AGENT: 'claude', KEY: 'k3y-value' });
expectEqual('a symbolic link to a clean file: fails, every file removed', [linked.status, linked.left], [1, {}]);

// ## Summary the session workflow prints after the session step
// Each row: the text of summary.md, or null for no file, and the output.
const printSummary = workflowStep('Print the session\'s summary');
if (!printSummary) {
  fail('session workflow summary step: found', 'no step of that name with a run script');
} else {
  const SUMMARY_CASES = [
    ['summary written: printed', 'Merged the fix.\n', 'Merged the fix.\n'],
    ['no summary: one line', null, 'The session wrote no summary.md.\n'],
  ];
  for (const [name, text, expected] of SUMMARY_CASES) {
    expectEqual(name, runStep(printSummary, text === null ? {} : { 'sprint-out/summary.md': text }).printed, expected);
  }
  expectEqual('summary step: runs whether the session step passed or failed', stepKey('Print the session\'s summary', 'if'), '${{ !cancelled() }}');
  expectEqual('summary step: after the session step',
    session.indexOf('- name: Run the session') < session.indexOf('- name: Print the session\'s summary'), true);
}

// ## Diagnoses the gather step gives a session
// Each row: the mode, the task, what the lookup of its newest tries prints,
// or null for a lookup that fails, the runs whose saved output holds a
// diagnosis, and the diagnoses the step leaves. gh fails to download run 13.
const gatherStep = workflowStep('Gather GitHub context');
if (!gatherStep) {
  fail('session workflow gather step: found', 'no step of that name with a run script');
} else {
  const DIAGNOSIS_GATHER_CASES = [
    ['run with two earlier tries, one diagnosed: its diagnosis', 'run', 'a', 'a 12\\na 11\\n', [11], { 'diagnoses/a-11.md': 'Verdict: restart for 11\n' }],
    ['run whose download fails: that diagnosis left out', 'run', 'a', 'a 13\\na 11\\n', [11, 13], { 'diagnoses/a-11.md': 'Verdict: restart for 11\n' }],
    ['run with no earlier try: no diagnoses', 'run', 'a', '', [], {}],
    ['run whose lookup fails: no diagnoses', 'run', 'a', null, [], {}],
    ['replan: the lookup with no task, each named task diagnosed', 'replan', '', 'a 11\\nb 21\\n', [11, 21],
      { 'diagnoses/a-11.md': 'Verdict: restart for 11\n', 'diagnoses/b-21.md': 'Verdict: restart for 21\n' }],
  ];
  for (const [name, mode, taskId, lookup, diagnosed, expected] of DIAGNOSIS_GATHER_CASES) {
    const ran = runStep(gatherStep, {
      'bin/node': `#!/bin/sh\necho "$@" > "$RUNNER_TEMP/node-args"\n${lookup === null ? 'exit 2' : `printf '%b' '${lookup}'`}\n`,
      'bin/gh': `#!/bin/sh\n[ "$3" = 13 ] && exit 1\nmkdir -p "$7"\ncase " ${diagnosed.join(' ')} " in *" $3 "*) echo "Verdict: restart for $3" > "$7/diagnosis.md" ;; esac\n`,
    }, { MODE: mode, SPRINT: 's', TASK: taskId, START: 'abc123' }, ['node-args']);
    expectEqual(name, [ran.status, Object.fromEntries(Object.entries(ran.left).filter(([f]) => f.startsWith('diagnoses/'))), ran.kept['node-args']],
      [0, expected, `scripts/sprint-controller.js --recent-tries s${taskId ? ` ${taskId}` : ''}\n`]);
  }
}

// ## Open issues the gather step gives a session
// Each row: the mode, and the label of the issues each file the step leaves
// holds. gh prints the label it is asked for. The retro row's step fails
// after it writes its list, because the invented sprint has no folder, so
// the rows compare no exit status.
if (gatherStep) {
  const ISSUE_GATHER_CASES = [
    ['run: the open follow-up issues', 'run', { 'follow-up-issues.json': 'follow-up\n' }],
    ['retro: the open follow-up issues', 'retro', { 'follow-up-issues.json': 'follow-up\n' }],
    ['replan: the open plan-change issues', 'replan', { 'plan-change-issues.json': 'plan-change\n' }],
    ['retry: no issues', 'retry', {}],
    ['conflict: no issues', 'conflict', {}],
  ];
  for (const [name, mode, expected] of ISSUE_GATHER_CASES) {
    const ran = runStep(gatherStep, {
      'bin/node': '#!/bin/sh\n',
      'bin/gh': '#!/bin/sh\n[ "$1 $2 $3 $5 $6" = "issue list --label --state open" ] || exit 0\necho "$4"\n',
    }, { MODE: mode, SPRINT: 's', TASK: 'a', START: 'abc123' });
    expectEqual(`issues gathered, ${name}`, ran.left, expected);
  }
}

// ## Diagnosis prompt for a session stopped at the turn cap
// RUNNER_TEMP holds the task file and the instructions, which git's show
// prints; git prints a list of changed files and a diff of the given sizes.
// Each row: the output files beside the session's stats, whether the session
// stopped at the turn cap, and the prompt, or null for no prompt.
const promptStep = workflowStep('Write the diagnosis prompt for a session stopped at the turn cap');
const instructions = fs.readFileSync(path.join(__dirname, '..', '.agents', 'skills', 'sprint-session', 'diagnosis.md'), 'utf8');
if (!promptStep) {
  fail('session workflow diagnosis prompt step: found', 'no step of that name with a run script');
} else {
  const SESSION_TEXT = 'Running the tests.\n[shell] {"command":"node js/tests.js"}\n';
  const promptText = (outFiles, capped, { output = SESSION_TEXT, diffBytes = 10, elapsed = 60 } = {}) => {
    const ran = runStep(promptStep, {
      'bin/git': `#!/bin/sh\ncase "$1 $2" in\n"diff --stat=200") echo " js/a.js | 2 +-" ;;\n"diff origin/main") head -c ${diffBytes} /dev/zero | tr '\\0' d ;;\n"show origin/main:"*) cat "$RUNNER_TEMP/\${2#origin/main:}" ;;\nesac\n`,
      '.agents/skills/sprint-session/diagnosis.md': instructions,
      'docs/sprint-plans/s/tasks/a.md': 'Goal: a.\n',
      'session-output.txt': output,
      'sprint-out/session-stats.json': JSON.stringify({ subtype: capped ? 'error_max_turns' : 'success' }),
      ...Object.fromEntries(outFiles.map((f) => [`sprint-out/${f}`, ''])),
    }, { SPRINT: 's', TASK: 'a', PREPARED_AT: String(Math.floor(Date.now() / 1000) - elapsed) }, ['diagnosis-prompt.md']);
    return [ran.status, ran.outputs, ran.kept['diagnosis-prompt.md']];
  };
  const PROMPT_CASES = [
    ['session stopped at the turn cap: instructions, task file, changes, and the end of its output', [], true,
      [0, 'prompt=true\n', `${instructions}\n## Task file\n\nGoal: a.\n\n## Files changed against main\n\n js/a.js | 2 +-\n\n## Changes against main\n\ndddddddddd\n## End of the session output\n\n${SESSION_TEXT}`]],
    ['session that ended by itself: no prompt', [], false, [0, '', null]],
    ['session at the cap that wrote pull request text: no prompt', ['pull-request.md'], true, [0, '', null]],
    ['session at the cap that wrote a plan change: no prompt', ['plan-change.md'], true, [0, '', null]],
    ['session at the cap that wrote a no-change result: no prompt', ['no-change.md'], true, [0, '', null]],
    ['session stopped on the usage limit: no prompt', ['usage-limit.txt'], true, [0, '', null]],
  ];
  for (const [name, outFiles, capped, expected] of PROMPT_CASES) expectEqual(name, promptText(outFiles, capped), expected);
  expectEqual('session stopped at the turn cap 41 minutes after the prepare step: no prompt',
    promptText([], true, { elapsed: 41 * 60 }), [0, '', null]);
  const [, , longDiff] = promptText([], true, { diffBytes: 50001 });
  expectEqual('changes over 50,000 bytes: the first 50,000 and a line that says so',
    longDiff.includes(`\n## Changes against main\n\n${'d'.repeat(50000)}\n[Cut here: the first 50000 of 50001 bytes.]\n\n## End`), true);
  const fullOutput = Array.from({ length: 3000 }, (_, i) => `line ${String(i).padStart(4, '0')}\n`).join('');
  const [, , cutOutput] = promptText([], true, { output: fullOutput });
  expectEqual('session output over 20,000 bytes: a line that says so, then the last 20,000 bytes',
    cutOutput.slice(cutOutput.indexOf('## End of the session output')),
    `## End of the session output\n\n[Cut here: the last 20000 of ${fullOutput.length} bytes.]\n${fullOutput.slice(-20000)}`);
  expectEqual('diagnosis prompt step: runs for a run session alone, whether the session step passed or failed',
    stepKey('Write the diagnosis prompt for a session stopped at the turn cap', 'if'), "${{ !cancelled() && inputs.mode == 'run' }}");
}

// ## Diagnosis steps of each agent
// Each reads its own key alone, runs with no tools, and leaves the run to the publish job when it fails or reaches its time
// limit.
for (const [step, agent] of [['Diagnose the session on Claude Code', 'claude'], ['Diagnose the session on opencode', 'opencode']]) {
  expectEqual(`${step}: runs when a prompt was written, on its own agent`, stepKey(step, 'if'),
    `${'$'}{{ !cancelled() && steps.diagnose.outputs.prompt == 'true' && inputs.agent == '${agent}' }}`);
  expectEqual(`${step}: its failure leaves the run to the publish job`, stepKey(step, 'continue-on-error'), 'true');
  expectEqual(`${step}: time limit`, stepKey(step, 'timeout-minutes'), '10');
}
expectEqual('Claude Code reply: no tools', sessionFunction('reply_claude').includes('--tools ""'), true);
expectEqual('opencode reply: the diagnose agent', sessionFunction('reply_opencode').includes('--agent diagnose'), true);
for (const [name, option] of [['run_claude', '--settings "$CLAUDE_REASONING" --forward-subagent-text'], ['reply_claude', '--settings "$CLAUDE_REASONING"'],
  ['run_opencode', '--thinking'], ['reply_opencode', '--thinking']]) {
  expectEqual(`${name}: asks the agent for the LLM's reasoning`, sessionFunction(name).includes(option), true);
}

// ## Diagnosis and plan change read from the diagnosis's reply
// Each row: the reply, or null for no reply file, and the files the step
// leaves in the output folder.
const readDiagnosis = workflowStep('Read the diagnosis');
if (!readDiagnosis) {
  fail('session workflow diagnosis reading step: found', 'no step of that name with a run script');
} else {
  const RUN_URL = 'https://github.com/o/r/actions/runs/5';
  const planChange = (body) => `stopped at the turn cap\nA run session on task a stopped at the turn cap of 120 turns in a session leg, and its diagnosis holds that the task needs a replan: ${RUN_URL}\n\n${body}`;
  const DIAGNOSIS_CASES = [
    ['restart verdict: the diagnosis alone', 'Verdict: restart\n\n## Why\nIt looped.\n', { 'diagnosis.md': 'Verdict: restart\n\n## Why\nIt looped.\n' }],
    ['replan verdict: the diagnosis and a plan change with its reasons', 'Verdict: replan\n\n## Why\nToo large.\n',
      { 'diagnosis.md': 'Verdict: replan\n\n## Why\nToo large.\n', 'plan-change.md': planChange('\n## Why\nToo large.\n') }],
    ['verdict after blank lines, in bold and another case: read', '\n\n**VERDICT: Replan**\nToo large.\n',
      { 'diagnosis.md': '**VERDICT: Replan**\nToo large.\n', 'plan-change.md': planChange('Too large.\n') }],
    ['verdict in backticks: read', '`Verdict: restart`\nIt looped.\n', { 'diagnosis.md': '`Verdict: restart`\nIt looped.\n' }],
    ['verdict on a later line: nothing', 'The session looped.\nVerdict: restart\n', {}],
    ['another verdict: nothing', 'Verdict: continue\n', {}],
    ['empty reply: nothing', '', {}],
    ['no reply: nothing', null, {}],
  ];
  for (const [name, reply, expected] of DIAGNOSIS_CASES) {
    const ran = runStep(readDiagnosis, reply === null ? {} : { 'diagnosis-reply.md': reply },
      { TASK: 'a', MAX_TURNS: '120', GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '5' });
    expectEqual(name, [ran.status, ran.left], [0, expected]);
  }
  expectEqual('diagnosis reading step: after both diagnosis steps and before the bundle and the upload',
    session.indexOf('- name: Diagnose the session on opencode') < session.indexOf('- name: Read the diagnosis')
      && session.indexOf('- name: Read the diagnosis') < session.indexOf('- name: Bundle the session\'s commits'), true);
}

// ## Published output the publish step sets
// Each row: the session's mode, the files in its output folder, whether
// `gh pr merge` fails, and the outputs the step sets. git and gh are stubs:
// every git command passes, and gh prints an address. The two cases after
// the table read the body of the pull request the step opens.
const publishStep = workflowStep('Publish the session\'s work');
if (!publishStep) {
  fail('session workflow publish step: found', 'no step of that name with a run script');
} else {
  // gh also writes the body of the pull request it opens into the output
  // folder, and records an issue it opens as a file.
  const ghStub = (mergeFails) => `#!/bin/sh\ncase "$1 $2" in\n"pr merge") exit ${mergeFails ? 1 : 0} ;;\n"issue create") touch "$RUNNER_TEMP/sprint-out/issued" ;;\n"pr create") while [ $# -gt 0 ]; do [ "$1" = --body ] && printf %s "$2" > "$RUNNER_TEMP/sprint-out/body"; shift; done ;;\nesac\necho https://github.com/o/r/pull/7\n`;
  // The controller's --plan-change, --dashboard, and --usage-limit commands
  // would call GitHub; the stub records a halt as a file.
  // git diff --name-only lists the files in CHANGED.
  const publish = (mode, outFiles, { mergeFails = false, dashboard = 'exit 2', changed = '' } = {}) => runStep(publishStep, {
    'bin/git': '#!/bin/sh\n[ "$1" = rev-parse ] && echo abc123\n[ "$1 $2" = "diff --name-only" ] && printf %s "$CHANGED"\nexit 0\n',
    'bin/gh': ghStub(mergeFails),
    'bin/node': `#!/bin/sh\n[ "$2" = --plan-change ] && exit 0\n[ "$2" = --usage-limit ] && { touch "$RUNNER_TEMP/sprint-out/halted"; exit 0; }\n[ "$2" = --dashboard ] && { ${dashboard}; exit 0; }\nexec "${process.execPath}" "$@"\n`,
    ...Object.fromEntries(outFiles.map((f) => [`sprint-out/${f}`, f === 'pull-request.md' ? 'Title\n\nBody.\n' : ''])),
  }, { MODE: mode, BRANCH: A1, SPRINT: 's', TASK: 'a', PLAN_VERSION: '1', START: 'abc123', MAX_TURNS: '80', GH_TOKEN: 'unused', GITHUB_REPOSITORY: 'o/r', CHANGED: changed });
  const PUBLISHED_CASES = [
    ['run with a pull request: published', 'run', ['work.bundle', 'pull-request.md'], false, 'published=true\n'],
    ['run whose auto-merge call fails after the pull request opens: published', 'run', ['work.bundle', 'pull-request.md'], true, 'published=true\n'],
    ['retry with a commit: published', 'retry', ['work.bundle'], false, 'published=true\n'],
    ['run with commits and no pull request text: not published', 'run', ['work.bundle'], false, ''],
    ['retry with no commit: not published', 'retry', [], false, ''],
    ['run that wrote a plan change and no commit: published', 'run', ['plan-change.md'], false, 'published=true\n'],
    ['retrospective with a pull request: published', 'retro', ['work.bundle', 'pull-request.md'], false, 'published=true\n'],
  ];
  for (const [name, mode, outFiles, mergeFails, expected] of PUBLISHED_CASES) {
    expectEqual(name, publish(mode, outFiles, { mergeFails }).outputs, expected);
  }
  expectEqual('retrospective that wrote a plan change and no commit: not published',
    publish('retro', ['plan-change.md']).outputs, '');
  const rejected = publish('retro', ['work.bundle', 'pull-request.md', 'follow-up-1.md'], { changed: '.agents/skills/sprint-session/SKILL.md\n' });
  expectEqual('retrospective that changed a file besides its sprint.md: not published, no follow-up issue opened',
    [rejected.outputs, 'issued' in rejected.left], ['', false]);
  const accepted = publish('retro', ['work.bundle', 'pull-request.md', 'follow-up-1.md']);
  expectEqual('retrospective that changed its sprint.md alone: published, its follow-up issue opened',
    [accepted.outputs, 'issued' in accepted.left], ['published=true\n', true]);
  const halted = (mode) => {
    const ran = publish(mode, ['usage-limit.txt']);
    return [ran.outputs, 'halted' in ran.left];
  };
  expectEqual('run stopped on the usage limit: not published, sprint halted', halted('run'), ['', true]);
  expectEqual('retrospective session stopped on the usage limit: not published, no halt', halted('retro'), ['', false]);
  const bodyOf = (dashboard) => publish('run', ['work.bundle', 'pull-request.md'], { dashboard }).left.body;
  expectEqual('run pull request with a sprint dashboard: its body ends with the sprint line', bodyOf('echo 12'), '\nBody.\n\nSprint: #12');
  expectEqual('run pull request whose dashboard lookup fails: its body alone', bodyOf('exit 2'), '\nBody.');
}

// ## Plan-change issues the session workflow opens
// The controller titles each one, in one form.
expectEqual('session workflow: no plan-change issue opened outside the controller', /issue create --label plan-change/.test(session), false);

// ## Run conclusion of the session workflow
// The run concludes success when the session published, whether the
// session step passed or failed.
for (const step of ['Run the session on Claude Code', 'Run the session on opencode']) {
  expectEqual(`${step}: its failure leaves the run to the publish job`, stepKey(step, 'continue-on-error'), 'true');
}
expectEqual('publish step: a failure after it published leaves the run to the last step', stepKey('Publish the session\'s work', 'continue-on-error'), 'true');
expectEqual('last publish step: runs when the publish step set no published output', stepKey('Fail when the session published nothing', 'if'), '${{ steps.publish.outputs.published != \'true\' }}');
expectEqual('last publish step: fails the run', runStep(workflowStep('Fail when the session published nothing') || '', {}).status, 1);
expectEqual('publish step: id publish', stepKey('Publish the session\'s work', 'id'), 'publish');

// ## Secrets each step of the session job reads
// Each agent's run and diagnosis steps read its own key alone, and no other
// step of the session job reads a secret.
const sessionJob = session.slice(session.indexOf('\n  session:\n'), session.indexOf('\n  publish:\n'));
const envKeys = (name) => {
  const lines = stepLines(name);
  const env = lines.findIndex((line) => line.trim() === 'env:');
  return env < 0 ? [] : blockAfter(lines, env).map((line) => line.trim().split(':')[0]);
};
expectEqual('Claude Code run step: its own key alone', envKeys('Run the session on Claude Code'), ['CLAUDE_CODE_OAUTH_TOKEN']);
expectEqual('opencode run step: its own key alone', envKeys('Run the session on opencode'), ['DEEPINFRA_API_KEY']);
expectEqual('Claude Code diagnosis step: its own key alone', envKeys('Diagnose the session on Claude Code'), ['CLAUDE_CODE_OAUTH_TOKEN']);
expectEqual('opencode diagnosis step: its own key alone', envKeys('Diagnose the session on opencode'), ['DEEPINFRA_API_KEY']);
expectEqual('session job: secrets read in the run and diagnosis steps alone', sessionJob.match(/secrets\.\w+/g),
  ['secrets.CLAUDE_CODE_OAUTH_TOKEN', 'secrets.DEEPINFRA_API_KEY', 'secrets.CLAUDE_CODE_OAUTH_TOKEN', 'secrets.DEEPINFRA_API_KEY']);

// ## Agents the session workflow runs
const prepareStep = workflowStep('Prepare the branch and the commit author') || '';
expectEqual('agents of the agent table', AGENTS, ['claude', 'opencode']);
expectEqual('agent table: one row for each agent and kind of work', new Set(AGENT_TABLE.map((row) => `${row.agent} ${row.work}`)).size, AGENT_TABLE.length);
expectEqual('agent table: every row holds a provider name', AGENT_TABLE.every((row) => typeof row.providerName === 'string' && row.providerName.length > 0), true);
expectEqual('prepare step: copies the agent session script before any other command',
  prepareStep.split('\n')[0], 'cp scripts/agent-session.sh "$RUNNER_TEMP/agent-session.sh"');
// Each row: a session workflow step, and the agent session script command it
// runs.
const AGENT_SESSION_STEP_CASES = [
  ['Install the agent', 'install'],
  ['Run the session on Claude Code', 'run'],
  ['Run the session on opencode', 'run'],
  ['Record the session\'s figures', 'record'],
  ['Diagnose the session on Claude Code', 'reply'],
  ['Diagnose the session on opencode', 'reply'],
];
for (const [step, command] of AGENT_SESSION_STEP_CASES) {
  expectEqual(`${step}: runs the ${command} command`, (workflowStep(step) || '').startsWith(`bash "$RUNNER_TEMP/agent-session.sh" ${command}`), true);
}
// A sprint whose plan holds no claude_effort.
const SPRINT_WITH_NO_EFFORT = '1305-silent-wrong-numbers';
const unknownAgent = runStep(prepareStep, {}, { MODE: 'run', AGENT: 'other', SPRINT: SPRINT_WITH_NO_EFFORT, GITHUB_ENV: '/dev/null' });
expectEqual('prepare step: unknown agent fails the run', [unknownAgent.status, unknownAgent.printed], [2, '']);

// ## Agent table lines the session workflow reads
// Each row: a mode, an agent, the claude_effort of the sprint's plan, and the
// lines, or null when the agent table holds no row for the session. xhigh is
// a value no row of the agent table holds.
const OPUS = (effort) => ['LLM=opus', 'PROVIDER=anthropic', `EFFORT=${effort}`, 'MAX_TURNS=120'];
const DEEPSEEK = ['LLM=deepseek-ai/DeepSeek-V4.1-Flash-1214', 'PROVIDER=deepinfra', 'EFFORT=high', 'MAX_TURNS=120'];
const AGENT_TABLE_CASES = [
  ['run on Claude Code: opus at medium effort', 'run', 'claude', undefined, OPUS('medium')],
  ['retry on Claude Code: opus at medium effort', 'retry', 'claude', undefined, OPUS('medium')],
  ['replan on Claude Code: opus at high effort', 'replan', 'claude', undefined, OPUS('high')],
  ['retrospective on Claude Code: opus at high effort', 'retro', 'claude', undefined, OPUS('high')],
  ['conflict on opencode: the DeepInfra model at high effort', 'conflict', 'opencode', undefined, DEEPSEEK],
  ['run on Claude Code, plan at xhigh: xhigh effort', 'run', 'claude', 'xhigh', OPUS('xhigh')],
  ['conflict on Claude Code, plan at xhigh: xhigh effort', 'conflict', 'claude', 'xhigh', OPUS('xhigh')],
  ['replan on Claude Code, plan at xhigh: high effort', 'replan', 'claude', 'xhigh', OPUS('high')],
  ['run on opencode, plan at xhigh: high effort', 'run', 'opencode', 'xhigh', DEEPSEEK],
  ['replan on opencode: no row', 'replan', 'opencode', undefined, null],
  ['unknown agent: no row', 'run', 'other', undefined, null],
  ['unknown mode: no row', 'fix', 'claude', undefined, null],
];
for (const [name, mode, agent, claudeEffort, lines] of AGENT_TABLE_CASES) {
  let read = null;
  try {
    read = agentTableLines(mode, agent, claudeEffort);
  } catch (err) {
    if (!(err instanceof CannotRun)) throw err;
  }
  expectEqual(name, read, lines);
}
const agentTableCommand = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'sprint-controller.js'), '--agent-table', 'run', 'claude', SPRINT_WITH_NO_EFFORT], { cwd: __dirname, encoding: 'utf8', env: { PATH: process.env.PATH } });
expectEqual('agent table command: one line each', [agentTableCommand.status, agentTableCommand.stdout], [0, `${OPUS('medium').join('\n')}\n`]);
expectEqual('prepare step: reads the agent table and the plan into the environment of the later steps',
  prepareStep.includes('node scripts/sprint-controller.js --agent-table "$MODE" "$AGENT" "$SPRINT" >> "$GITHUB_ENV"'), true);
expectEqual('Claude Code run command: passes the model and the effort', sessionFunction('run_claude').includes('--model "$LLM" --effort "$EFFORT"'), true);
expectEqual('Claude Code run command: denies the wake-up timer', sessionFunction('run_claude').includes('--disallowedTools ScheduleWakeup'), true);

// ## opencode setup of a sprint session
// The checkout holds the guard plugin and the provider definitions; the
// install step writes a sprint session's own choices alone. Each row: what
// opencode's plugin list prints, the jq filter the stand-in applies to the
// written file before it lists it as the configuration opencode loaded, and
// the install step's exit status.
const ROOT = path.join(__dirname, '..');
const installOpencode = workflowStep('Install the agent');
if (!installOpencode) {
  fail('session workflow install step: found', 'no step of that name with a run script');
} else {
  const LISTED = 'ID  VERSION  SOURCE\ncommand-guard  local  /w/.opencode/plugins/command-guard.ts\n';
  const GUARD_CASES = [
    ['plugin listed under its id: step passes', LISTED, '.', 0],
    ['plugin file listed with no id: step fails', 'ID  VERSION  SOURCE\n-  local  /w/.opencode/plugins/command-guard.ts\n', '.', 1],
    ['no plugin listed: step fails', 'No plugins found\n', '.', 1],
    ['web search provider dropped from the loaded configuration: step fails', LISTED, 'del(.websearch)', 1],
    ['step limit dropped from the loaded configuration: step fails', LISTED, 'del(.agents.build.steps)', 1],
    ['diagnose agent permissions dropped from the loaded configuration: step fails', LISTED, 'del(.agents.diagnose.permissions)', 1],
    ['automations setting dropped from the loaded configuration: step fails', LISTED, 'del(.automations)', 1],
  ];
  const opencodeStandIn = (loaded) => '#!/bin/bash\n'
    + `if [ "$1" = debug ]; then jq '[{type: "document", info: (${loaded})}]' "$HOME/.config/opencode/opencode.json"; `
    + 'else cat "$RUNNER_TEMP/list.txt"; fi\n';
  for (const [name, list, loaded, expected] of GUARD_CASES) {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-home-'));
    const { status } = runStep(installOpencode, { 'bin/npm': '#!/bin/bash\n', 'bin/sleep': '#!/bin/bash\n', 'bin/opencode': opencodeStandIn(loaded), 'list.txt': list },
      { HOME: home, AGENT: 'opencode', MAX_TURNS: '80', PROVIDER: 'deepinfra', LLM: 'm', EFFORT: 'high' });
    expectEqual(name, status, expected);
    expectEqual(`${name}; the runner's configuration holds the session's own choices alone`,
      JSON.parse(fs.readFileSync(path.join(home, '.config', 'opencode', 'opencode.json'), 'utf8')),
      { providers: { deepinfra: { models: { m: { body: { reasoning_effort: 'high' } } } } },
        agents: { build: { steps: 80 }, diagnose: { permissions: [{ action: '*', resource: '*', effect: 'deny' }] } },
        websearch: { provider: 'random' }, automations: false });
    fs.rmSync(home, { recursive: true });
  }
}
const guardPlugin = fs.readFileSync(path.join(ROOT, '.opencode', 'plugins', 'command-guard.ts'), 'utf8');
expectEqual('guard plugin: runs the guard script in its opencode form',
  guardPlugin.includes('new URL("../../scripts/command-guard.sh", import.meta.url)') && guardPlugin.includes('spawnSync(GUARD, ["opencode"]'), true);
const opencodeConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'opencode.json'), 'utf8'));
expectEqual('checkout configuration: provider definitions, no model selected',
  [Object.keys(opencodeConfig).includes('providers'), Object.keys(opencodeConfig).includes('model')], [true, false]);
expectEqual('agent table rows for opencode: each a model the checkout configuration defines under its provider',
  AGENT_TABLE.filter((row) => row.agent === 'opencode').map((row) => Object.keys(opencodeConfig.providers[row.provider]?.models || {}).includes(row.llm)), [true]);
expectEqual('opencode run command: selects that model', sessionFunction('run_opencode').includes('--model "$PROVIDER/$LLM"'), true);

// ## Paths a sprint session cannot publish
// Each agent's configuration in the repository holds the settings of every
// later session.
const protectedList = /PROTECTED=\(([^)]*)\)/.exec(publishStep || '');
const protectedPaths = protectedList ? protectedList[1].trim().split(/\s+/) : [];
for (const p of ['.claude/', '.agents/', '.agent/', 'opencode.json', 'opencode.jsonc', '.opencode/', 'scripts/agent-session.sh', 'scripts/commit-to-branch.sh', 'scripts/benchmark.js', 'scripts/benchmark-reply.sh', 'scripts/subagent-log.js', 'scripts/planted-faults.js', 'scripts/refactor-cost.js']) {
  expectEqual(`publish step: ${p} protected`, protectedPaths.includes(p), true);
}

// ## GitHub calls of each action
function fakeGitHub(pages = {}) {
  const calls = [];
  const record = (method) => async (p, body) => {
    calls.push([method, p, body]);
    return pages[p] ?? (method === 'GET' ? [] : {});
  };
  return { repo: 'o/r', calls, get: record('GET'), post: record('POST'), patch: record('PATCH'), put: record('PUT'), delete: record('DELETE') };
}

// The keys under a workflow's workflow_dispatch inputs.
function workflowInputs(file) {
  const text = fs.readFileSync(path.join(WORKFLOWS, file), 'utf8');
  const block = /\n {4}inputs:\n((?: {6}.*\n)+)/.exec(text);
  return block ? [...block[1].matchAll(/^ {6}(\w+):$/gm)].map((m) => m[1]).sort() : [];
}

(async () => {
  const gh = fakeGitHub();
  const log = console.log;
  const error = console.error;
  console.log = () => {};
  await act(gh, { slug: 's', issue: 9 }, [
    { kind: 'dispatch', mode: 'run', task: 'a', agent: 'claude', planVersion: 1, branch: A1 },
    { kind: 'close', number: 7, branch: A1, comment: 'c' },
    { kind: 'resume', comment: 'r' },
    { kind: 'complete', minor: false, since: 'abc123' },
    { kind: 'dispatch', mode: 'retro', task: '', agent: 'claude', planVersion: 1, branch: 'docs/s-sprint-log' },
  ]);
  console.log = log;
  const dispatches = gh.calls.filter(([m, p]) => m === 'POST' && p.endsWith('/dispatches'));
  expectEqual('session dispatch: the session workflow\'s inputs', Object.keys(dispatches[0][2].inputs).sort(), workflowInputs('sprint-session.yml'));
  expectEqual('end bump dispatch: the bump workflow\'s inputs', Object.keys(dispatches[1][2].inputs).sort(), workflowInputs('bump-version.yml'));
  if (!workflowInputs('sprint-session.yml').length) fail('session workflow inputs: found', 'none read');
  expectEqual('close: comment, close, delete the branch',
    gh.calls.filter(([, p]) => /issues\/7|pulls\/7|refs/.test(p)).map(([m, p]) => `${m} ${p}`),
    ['POST issues/7/comments', 'PATCH pulls/7', `DELETE git/refs/heads/${A1}`]);
  expectEqual('resume and complete: the sprint-halt label removed, the comment posted, then the bump started and the sprint-complete label added, on the sprint dashboard',
    gh.calls.filter(([, p]) => /issues\/9|bump/.test(p)).map(([m, p, b]) => `${m} ${p} ${b ? JSON.stringify(b.labels || b.body || '') : ''}`),
    ['DELETE issues/9/labels/sprint-halt ', 'POST issues/9/comments "r"', 'POST actions/workflows/bump-version.yml/dispatches ""', 'POST issues/9/labels ["sprint-complete"]']);
  expectEqual('complete, then the retrospective session: the bump, the sprint-complete label, then the retrospective session started',
    gh.calls.slice(-3).map(([m, p, b]) => `${m} ${p} ${b.inputs ? b.inputs.mode || 'bump' : b.labels}`),
    ['POST actions/workflows/bump-version.yml/dispatches bump', 'POST issues/9/labels sprint-complete', 'POST actions/workflows/sprint-session.yml/dispatches retro']);
  expectEqual('complete: no issue opened', gh.calls.filter(([m, p]) => m === 'POST' && p === 'issues'), []);

  const actQuietly = async (actGh, issue, actions) => {
    console.log = () => {};
    console.error = () => {};
    const failed = await act(actGh, { slug: 's', issue }, actions);
    console.log = log;
    console.error = error;
    return failed;
  };
  const rejecting = fakeGitHub();
  rejecting.put = async () => { throw new Error('rejected'); };
  const failedCount = await actQuietly(rejecting, 9, [
    { kind: 'update', number: 7 },
    { kind: 'delete-branch', branch: B1 },
  ]);
  const closeFails = fakeGitHub();
  closeFails.patch = async () => { throw new Error('rejected'); };
  const closeFailures = await actQuietly(closeFails, 9, [
    { kind: 'close', number: 7, branch: A1, comment: 'c' },
    { kind: 'dispatch', mode: 'run', task: 'a', agent: 'claude', planVersion: 1, branch: A1 },
    { kind: 'dispatch', mode: 'run', task: 'b', agent: 'opencode', planVersion: 1, branch: B1 },
  ]);
  expectEqual('failed close: the dispatch on its branch skipped, the other dispatch runs',
    [closeFailures, closeFails.calls.filter(([, p]) => p.endsWith('/dispatches')).map(([, , b]) => b.inputs.branch)], [2, [B1]]);
  expectEqual('rejected action: counted, and the next action still runs',
    [failedCount, rejecting.calls.map(([m, p]) => `${m} ${p}`)], [1, [`DELETE git/refs/heads/${B1}`]]);

  // ## Sprint dashboard issue written
  // Each row: whether the sprint-dashboard label exists, the dashboard's
  // number before the actions or null, the actions, the calls that write the
  // dashboard, and the count of failed actions. GitHub numbers a new issue 9.
  const DASHBOARD_ACT_CASES = [
    ['open, label exists: label read, issue opened', true, null, [{ kind: 'open-dashboard', body: 'b', closed: false }],
      ['GET labels/sprint-dashboard', 'POST issues Sprint: s sprint-dashboard'], 0],
    ['open, no label: action fails, no issue opened', false, null, [{ kind: 'open-dashboard', body: 'b', closed: false }],
      ['GET labels/sprint-dashboard'], 1],
    ['open closed, then complete: the label added to the issue just opened', true, null,
      [{ kind: 'open-dashboard', body: 'b', closed: true }, { kind: 'complete', minor: false, since: 'abc123' }],
      ['GET labels/sprint-dashboard', 'POST issues Sprint: s sprint-dashboard', 'PATCH issues/9 closed', 'POST actions/workflows/bump-version.yml/dispatches', 'POST issues/9/labels sprint-complete'], 0],
    ['patch to closed: one write to the dashboard', true, 4, [{ kind: 'patch-dashboard', body: 'b', state: 'closed' }], ['PATCH issues/4 closed'], 0],
  ];
  const lastPass = fakeGitHub();
  lastPass.patch = async () => { throw new Error('rejected'); };
  const lastPassFailures = await actQuietly(lastPass, 9, [
    { kind: 'patch-dashboard', body: 'b', state: 'closed' },
    { kind: 'complete', minor: false, since: 'abc123' },
    { kind: 'dispatch', mode: 'retro', task: '', agent: 'claude', planVersion: 1, branch: 'docs/s-sprint-log' },
  ]);
  expectEqual('failed dashboard close: no sprint-complete label, no bump, and no retrospective session in this pass',
    [lastPassFailures, lastPass.calls.filter(([m]) => m === 'POST').length], [3, 0]);

  // ## One pull request moved in a call
  // Each row: the actions, the pull requests GitHub rejects a merge or an
  // update of, the calls accepted, and the count of failed actions.
  const move = (kind, number) => ({ kind, number });
  const MOVED_CASES = [
    ['three updates, the first rejected: the second alone', [move('update', 1), move('update', 2), move('update', 3)], [1], ['PUT pulls/2/update-branch'], 1],
    ['a merge, then an update: the merge alone', [move('merge', 1), move('update', 2)], [], ['PUT pulls/1/merge'], 0],
    ['auto-merge turned on, then an update: both', [move('auto-merge', 1), move('update', 2)], [], ['POST graphql', 'PUT pulls/2/update-branch'], 0],
  ];
  for (const [name, actions, rejected, expected, failuresExpected] of MOVED_CASES) {
    const moveGh = fakeGitHub();
    const put = moveGh.put;
    moveGh.put = async (p, body) => {
      if (rejected.some((number) => p.startsWith(`pulls/${number}/`))) throw new Error('rejected');
      return put(p, body);
    };
    const failed = await actQuietly(moveGh, 9, actions);
    expectEqual(name, [moveGh.calls.map(([m, p]) => `${m} ${p}`), failed], [expected, failuresExpected]);
  }

  for (const [name, labelExists, issue, actions, expected, failuresExpected] of DASHBOARD_ACT_CASES) {
    const dashGh = fakeGitHub({ issues: { number: 9 } });
    const get = dashGh.get;
    dashGh.get = async (p, body) => {
      if (!labelExists && p.startsWith('labels/')) {
        dashGh.calls.push(['GET', p]);
        throw new Error('404');
      }
      return get(p, body);
    };
    const failed = await actQuietly(dashGh, issue, actions);
    expectEqual(name, [dashGh.calls.map(([m, p, b]) => {
      if (m === 'POST' && p === 'issues') return `${m} ${p} ${b.title} ${b.labels.join(',')}`;
      if (m === 'POST' && b.labels) return `${m} ${p} ${b.labels.join(',')}`;
      if (m === 'POST') return `${m} ${p}`;
      if (m === 'PATCH') return `${m} ${p} ${b.state}`;
      return `${m} ${p}`;
    }), failed], [expected, failuresExpected]);
  }

  // ## Halts outside a pass
  // Each row: the sprint dashboards GitHub holds, and the calls that write.
  // GitHub numbers a new issue 9.
  const dashboards = 'issues?labels=sprint-dashboard&state=all&per_page=100&page=1';
  const dashboardIssue = (title, labels) => ({ number: 4, title, body: 'b', state: 'open', labels: labels.map((name) => ({ name })) });
  const HALT_CASES = [
    ['no sprint dashboard: one opened with both labels, the cause commented on it', [],
      [['POST issues', 'Sprint: s', ['sprint-dashboard', 'sprint-halt']], ['POST issues/9/comments', 'r']]],
    ['only another sprint\'s dashboard: one opened for this sprint', [dashboardIssue('Sprint: t', ['sprint-dashboard'])],
      [['POST issues', 'Sprint: s', ['sprint-dashboard', 'sprint-halt']], ['POST issues/9/comments', 'r']]],
    ['sprint dashboard with no halt: the label added, the cause commented', [dashboardIssue('Sprint: s', ['sprint-dashboard'])],
      [['POST issues/4/labels', ['sprint-halt']], ['POST issues/4/comments', 'r']]],
    ['sprint dashboard already halted: nothing written', [dashboardIssue('Sprint: s', ['sprint-dashboard', 'sprint-halt'])], []],
  ];
  for (const [name, issuesNow, expected] of HALT_CASES) {
    const haltGh = fakeGitHub({ [dashboards]: issuesNow, issues: { number: 9 } });
    console.log = () => {};
    await halt(haltGh, 's', 'r');
    console.log = log;
    expectEqual(name, haltGh.calls.filter(([m]) => m === 'POST').map(([, p, b]) => (b.title ? [`POST ${p}`, b.title, b.labels] : [`POST ${p}`, b.labels || b.body])), expected);
  }
  expectEqual('sprint dashboard read: its number, text, state, and label names', await sprintIssue(fakeGitHub({ [dashboards]: [dashboardIssue('Sprint: s', ['sprint-dashboard'])] }), 's'),
    { number: 4, body: 'b', state: 'open', labels: ['sprint-dashboard'] });

  // ## Halts read from the sprint dashboard's events
  // Each row: the sprint dashboard's labels, its events and comments, and the
  // halts read: each halt's start and end, or null while it holds. The
  // sprint started at T.
  const atMinute = (minute) => T + minute * MINUTE;
  const iso = (minute) => new Date(atMinute(minute)).toISOString();
  const comment = (login, body, createdAt = '2026-12-07T15:00:00Z', fields = {}) => ({ user: { login }, body, created_at: createdAt, ...fields });
  const labelEvent = (event, login, minute, name = 'sprint-halt') => ({ event, label: { name }, actor: { login }, created_at: iso(minute) });
  const events = 'issues/4/events?per_page=100&page=1';
  const comments = 'issues/4/comments?per_page=100&page=1';
  const HALTS_CASES = [
    ['not halted, two halts ended, one by the sprint App: budget from the last end, one resume',
      ['sprint-dashboard'], [labelEvent('labeled', 'sprints[bot]', 10), labelEvent('unlabeled', 'sprints[bot]', 20), labelEvent('labeled', 'person', 30), labelEvent('unlabeled', 'person', 40)], [],
      { halt: null, budgetStart: atMinute(40), resumes: 1, haltSpans: [[atMinute(10), atMinute(20)], [atMinute(30), atMinute(40)]] }],
    ['label removed before the sprint started: not counted', ['sprint-dashboard'], [labelEvent('unlabeled', 'sprints[bot]', -5)], [], { halt: null, budgetStart: T, resumes: 0, haltSpans: [] }],
    ['another label added and removed: no halt', ['sprint-dashboard'], [labelEvent('labeled', 'person', 10, 'minor'), labelEvent('unlabeled', 'person', 20, 'minor')], [],
      { halt: null, budgetStart: T, resumes: 0, haltSpans: [] }],
    ['halted by the sprint App: the comments since the halt began, each marked by its account',
      ['sprint-dashboard', 'sprint-halt'], [labelEvent('labeled', 'sprints[bot]', 10), labelEvent('unlabeled', 'sprints[bot]', 20), labelEvent('labeled', 'sprints[bot]', 30)],
      [comment('sprints[bot]', 'Old.', iso(10)), comment('sprints[bot]', 'Cause.', iso(30), { html_url: 'u30' }), comment('person', 'Wait.', iso(31), { html_url: 'u31' })],
      { halt: { at: atMinute(30), comments: [{ app: true, body: 'Cause.', created: atMinute(30), url: 'u30' }, { app: false, body: 'Wait.', created: atMinute(31), url: 'u31' }] },
        budgetStart: atMinute(20), resumes: 1, haltSpans: [[atMinute(10), atMinute(20)], [atMinute(30), null]] }],
    ['halted by a person: a person\'s halt, no comments read', ['sprint-dashboard', 'sprint-halt'], [labelEvent('labeled', 'person', 10)], [comment('sprints[bot]', 'Cause.', iso(10))],
      { halt: { at: null, comments: [] }, budgetStart: T, resumes: 0, haltSpans: [[atMinute(10), null]] }],
    ['label whose last labeled event read comes before the last removal: a person\'s halt, no comments read',
      ['sprint-dashboard', 'sprint-halt'], [labelEvent('labeled', 'sprints[bot]', 10), labelEvent('unlabeled', 'sprints[bot]', 20)], [comment('sprints[bot]', 'Cause.', iso(10))],
      { halt: { at: null, comments: [] }, budgetStart: atMinute(20), resumes: 1, haltSpans: [[atMinute(10), atMinute(20)]] }],
    ['label with no labeled event read: a person\'s halt', ['sprint-dashboard', 'sprint-halt'], [], [], { halt: { at: null, comments: [] }, budgetStart: T, resumes: 0, haltSpans: [] }],
  ];
  for (const [name, labels, eventsNow, commentsNow, expected] of HALTS_CASES) {
    const haltsGh = fakeGitHub({ [events]: eventsNow, [comments]: commentsNow });
    expectEqual(name, await readHalts(haltsGh, { number: 4, labels }, T, 'sprints'), expected);
  }
  const noDashboard = fakeGitHub();
  expectEqual('no sprint dashboard: no halt, budget from the start, nothing read', [await readHalts(noDashboard, null, T, 'sprints'), noDashboard.calls.length],
    [{ halt: null, budgetStart: T, resumes: 0, haltSpans: [] }, 0]);

  // ## Merged pull requests read since the sprint start
  const at = (iso) => Date.parse(iso);
  const closed = (number, mergedAt, updatedAt, repo = 'o/r') => ({ number, merged_at: mergedAt, updated_at: updatedAt, head: { ref: `h${number}`, repo: repo && { full_name: repo } }, body: '', labels: [] });
  const full = (n, updatedAt) => Array.from({ length: 100 }, (_, i) => closed(n + i, updatedAt, updatedAt));
  const page = (n) => `pulls?state=closed&sort=updated&direction=desc&per_page=100&page=${n}`;
  const NEW = '2026-12-04T00:00:00Z';
  const since = at('2026-12-03T00:00:00Z');
  const short = fakeGitHub({ [page(1)]: [closed(1, NEW, NEW), closed(2, '2026-12-01T00:00:00Z', '2026-12-05T00:00:00Z'), closed(3, null, NEW), closed(4, NEW, NEW, 'outsider/r'), closed(5, NEW, NEW, null)] });
  expectEqual('merged after the start: kept; merged before, closed unmerged, or from a fork: dropped',
    (await mergedSince(short, since)).map((p) => p.number), [1]);
  expectEqual('merged after the start: merge time kept', (await mergedSince(short, since)).map((p) => p.mergedAt), [at(NEW)]);
  const reachesStart = [...full(200, '2026-12-03T01:00:00Z').slice(0, 99), closed(501, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')];
  const twoPages = fakeGitHub({ [page(1)]: full(1, NEW), [page(2)]: reachesStart, [page(3)]: full(600, NEW) });
  expectEqual('full second page ending before the start: both pages read', (await mergedSince(twoPages, since)).length, 199);
  expectEqual('full second page ending before the start: no third page read', twoPages.calls.length, 2);
  const endless = fakeGitHub(Object.fromEntries(Array.from({ length: 10 }, (_, i) => [page(i + 1), full(i * 100, '2026-12-04T00:00:00Z')])));
  let threw = null;
  try {
    await mergedSince(endless, since);
  } catch (err) {
    threw = err;
  }
  if (!(threw instanceof PageFull)) fail('ten full pages after the start: page cap reached', String(threw));

  // ## Open pull requests read for a sprint
  const head = (ref, repo) => ({ ref, sha: `sha-${ref}`, repo: repo && { full_name: repo } });
  const openGh = fakeGitHub({
    'pulls?state=open&per_page=100&page=1': [
      { number: 1, head: head(A1, 'o/r') },
      { number: 2, head: head(B1, 'outsider/r') },
      { number: 3, head: head('docs/other', 'o/r') },
    ],
    'pulls/1': { node_id: 'N1', draft: false, auto_merge: null, mergeable_state: 'clean', created_at: '2026-12-04T00:00:00Z', head: head(A1, 'o/r') },
    [`commits/sha-${A1}/check-runs?per_page=100&page=1`]: { check_runs: [{ conclusion: 'success' }, { conclusion: 'timed_out' }] },
  });
  const open = await readOpen(openGh, 's', new Set(['a', 'b']));
  expectEqual('fork pull request on a task branch name: dropped; own task and other pull requests: kept', open.map((p) => p.number), [1, 3]);
  expectEqual('task pull request with a timed-out check: failed', open[0].failed, true);

  // Each row: the check runs on the pull request's commit, and whether the
  // pull request counts as checking.
  const CHECKING_CASES = [
    ['one of two checks unfinished', [{ status: 'completed' }, { status: 'in_progress' }], true],
    ['every check finished', [{ status: 'completed' }, { status: 'completed' }], false],
    ['no check yet', [], false],
  ];
  // Each row: the merge state each read of the pull request returns in turn,
  // the state kept, and the count of pauses.
  const STATE_CASES = [
    ['known at once: no second read', ['behind'], 'behind', 0],
    ['unknown twice: read until known', ['unknown', 'unknown', 'behind', 'clean'], 'behind', 2],
    ['unknown four times: left unknown', ['unknown', 'unknown', 'unknown', 'unknown', 'behind'], 'unknown', 3],
  ];
  const readOne = async (states, checkRuns = []) => {
    let read = 0;
    const oneGh = fakeGitHub({
      'pulls?state=open&per_page=100&page=1': [{ number: 1, head: head(A1, 'o/r') }, { number: 3, head: head('docs/other', 'o/r') }],
      get 'pulls/1'() { return { mergeable_state: states[read++], head: head(A1, 'o/r') }; },
      [`commits/sha-${A1}/check-runs?per_page=100&page=1`]: { check_runs: checkRuns },
    });
    let pauses = 0;
    const [first] = await readOpen(oneGh, 's', new Set(['a']), async () => { pauses += 1; });
    return { ...first, pauses };
  };
  for (const [name, checkRuns, expected] of CHECKING_CASES) {
    expectEqual(`checks of an open task pull request, ${name}`, (await readOne(['blocked'], checkRuns)).checking, expected);
  }
  for (const [name, states, expected, pauses] of STATE_CASES) {
    const got = await readOne(states);
    expectEqual(`merge state of an open task pull request, ${name}`, [got.mergeableState, got.pauses], [expected, pauses]);
  }

  // ## Session runs read with their outcomes
  const runAt = (id, title, status, conclusion, createdAt) => ({
    id, display_title: title, status, conclusion, created_at: createdAt, run_started_at: createdAt, updated_at: '2026-12-07T15:00:00Z', html_url: `https://github.com/o/r/actions/runs/${id}`,
  });
  const runsPage = 'actions/workflows/sprint-session.yml/runs?created=%3E%3D2026-12-07T14%3A00%3A00.000Z&per_page=100&page=1';
  const runsGh = fakeGitHub({
    [runsPage]: {
      workflow_runs: [
        runAt(1, 'sprint s run a v1', 'completed', 'success', '2026-12-07T14:30:00Z'),
        { ...runAt(2, 'sprint s run b v1 opencode', 'completed', 'failure', '2026-12-07T14:31:00Z'), run_started_at: undefined },
        runAt(3, 'sprint s replan - v2', 'completed', 'cancelled', '2026-12-07T14:32:00Z'),
        runAt(4, 'sprint s run c v1', 'in_progress', null, '2026-12-07T14:33:00Z'),
        runAt(6, 'sprint t run a v1', 'completed', 'success', '2026-12-07T14:34:00Z'),
        runAt(7, 'sprint s retro - v1 claude', 'completed', 'failure', '2026-12-07T14:35:00Z'),
      ],
    },
  });
  const readRuns = await sessionRuns(runsGh, 's', T);
  expectEqual('session runs: published from the run\'s success alone; other sprint and retrospective session dropped, so neither counts toward a cap',
    readRuns.map((r) => [r.task, r.mode, r.agent, r.active, r.published, r.url]),
    [['a', 'run', 'claude', false, true, 'https://github.com/o/r/actions/runs/1'], ['b', 'run', 'opencode', false, false, 'https://github.com/o/r/actions/runs/2'],
      ['-', 'replan', 'claude', false, false, 'https://github.com/o/r/actions/runs/3'], ['c', 'run', 'claude', true, false, 'https://github.com/o/r/actions/runs/4']]);

  expectEqual('session run: its start and its last update; with no start, its creation',
    readRuns.slice(0, 2).map((r) => [r.started, r.ended]),
    [[Date.parse('2026-12-07T14:30:00Z'), Date.parse('2026-12-07T15:00:00Z')], [Date.parse('2026-12-07T14:31:00Z'), Date.parse('2026-12-07T15:00:00Z')]]);

  // ## Context a retrospective session reads
  // The sprint started at T, and its one task is a. Pull requests of other
  // sprints, from forks, or opened before the start, and plan-change issues
  // of other sprints, are left out.
  {
    const since = new Date(T).toISOString();
    const ownPull = (number, ref, createdAt, fields = {}) => ({
      number, title: `t${number}`, state: 'closed', merged_at: null, body: 'b', created_at: createdAt, head: { ref, repo: { full_name: 'o/r' } }, ...fields,
    });
    const contextGh = fakeGitHub({
      [`issues?labels=sprint-dashboard&state=all&since=${since}&per_page=100&page=1`]: [{ number: 12, title: 'Sprint: s', html_url: 'https://x.test/12', body: 'd', state: 'closed', labels: [] }],
      'issues/12/comments?per_page=100&page=1': [comment('sprints[bot]', 'Halted.', '2026-12-07T14:20:00Z', { html_url: 'https://x.test/12#c' })],
      [runsPage]: (await runsGh.get(runsPage)),
      'pulls?state=all&sort=created&direction=desc&per_page=100&page=1': [
        ownPull(20, A1, '2026-12-07T14:10:00Z', { merged_at: '2026-12-07T14:50:00Z' }),
        ownPull(21, 'plan/s-v2', '2026-12-07T14:05:00Z'),
        ownPull(22, 'feature/s-x-v1', '2026-12-07T14:04:00Z'),
        ownPull(23, A1, '2026-12-07T14:03:00Z', { head: { ref: A1, repo: { full_name: 'fork/r' } } }),
        ownPull(24, 'feature/s-a-v1', '2026-12-07T13:00:00Z'),
      ],
      [`issues?labels=plan-change&state=all&since=${since}&per_page=100&page=1`]: [
        { number: 30, title: 'Plan change: s/a: needs a person', state: 'closed', body: 'p' },
        { number: 31, title: 'Plan change: s-x/a', state: 'open', body: 'q' },
      ],
    });
    const context = await retroContext(contextGh, 's', T, new Set(['a']));
    expectEqual('retrospective context: one file for each thing the session reads', Object.keys(context),
      ['dashboard.json', 'runs.json', 'pull-requests.json', 'plan-change-issues.json']);
    expectEqual('retrospective context: the sprint dashboard with its comments',
      context['dashboard.json'], { number: 12, url: 'https://x.test/12', body: 'd', comments: [{ body: 'Halted.', created: '2026-12-07T14:20:00.000Z', url: 'https://x.test/12#c' }] });
    expectEqual('retrospective context: the session runs a pass reads, each with its run id', context['runs.json'].map((r) => r.id), [1, 2, 3, 4]);
    expectEqual('retrospective context: the task and replan pull requests opened since the sprint started',
      context['pull-requests.json'].map((p) => [p.number, p.head, p.merged]), [[20, A1, true], [21, 'plan/s-v2', false]]);
    expectEqual('retrospective context: the sprint\'s plan-change issues', context['plan-change-issues.json'].map((i) => i.number), [30]);
  }

  // ## No-change results read from the plan pull request
  const commentsGh = fakeGitHub({
    'issues/5/comments?per_page=100&page=1': [
      comment('sprints[bot]', 'No change: a v1\n\nText.'),
      comment('someone', 'No change: b v1'),
      comment('sprints[bot]', 'The plan merged.'),
      comment('sprints', 'No change: c v1'),
    ],
  });
  expectEqual('comments by the App, by a person, a plain App comment, and an account named like the App: the App\'s result alone',
    await readNoChange(commentsGh, 5, 'sprints'), [{ task: 'a', planVersion: 1, created: Date.parse('2026-12-07T15:00:00Z') }]);
  const noPlanPull = fakeGitHub();
  expectEqual('no plan pull request: no result, nothing read', [await readNoChange(noPlanPull, null, 'sprints'), noPlanPull.calls.length], [[], 0]);

  // ## Workflow settings the controller reads
  expectEqual('controller pass: the App slug passed in SPRINT_APP_SLUG',
    /\n {10}SPRINT_APP_SLUG: \$\{\{ steps\.app\.outputs\.app-slug \}\}\n/.test(fs.readFileSync(path.join(WORKFLOWS, 'sprint-controller.yml'), 'utf8')), true);

  // ## The one-active-sprint check on a scratch repository
  // The check reads git from the current folder, so it runs last.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-controller-test-'));
  const git = (...args) => childProcess.execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' });
  const folder = (slug) => {
    const base = path.join(dir, 'docs', 'sprint-plans', slug);
    fs.mkdirSync(path.join(base, 'tasks'), { recursive: true });
    fs.writeFileSync(path.join(base, 'sprint.md'), `---\nplan_version: 1\n---\n\n## Simplicity\n\nS.\n\n## Dependency graph\n\n${dependencyGraph([task('a')])}\n`);
    fs.writeFileSync(path.join(base, 'tasks', 'a.md'), '---\nid: a\nbranch_prefix: feature\nplan_version: 1\n---\n\n## Goal\n\nG.\n\n## Acceptance tests\n\n- T.\n');
  };
  const commitOn = (branch, from, slugs, subject = branch) => {
    if (from) git('checkout', '-q', '-B', branch, from);
    slugs.forEach(folder);
    fs.writeFileSync(path.join(dir, `${branch}.txt`), branch);
    git('add', '-A');
    git('commit', '-q', '-m', subject);
  };
  const issues = 'issues?labels=sprint-complete&state=all&per_page=100&page=1';
  // The sprint dashboard closes a minute after the scratch commits.
  const completedAt = Date.now() + 60000;
  const complete = [{ title: 'Sprint: one', closed_at: new Date(completedAt).toISOString() }];
  const completeBefore = [{ title: 'Sprint: one', closed_at: new Date(Date.now() - 1000).toISOString() }];
  const reopened = [{ title: 'Sprint: one', closed_at: null }];
  const oldForm = [{ title: 'Sprint complete: one', closed_at: new Date(Date.now() - 1000).toISOString() }];
  try {
    git('init', '-q', '-b', 'main');
    fs.writeFileSync(path.join(dir, 'AGENTS.md'), '- **Prefixes,** `feature/` (x). Never `claude/`.\n');
    commitOn('main', null, ['one']);
    commitOn('add-two', 'main', ['two']);
    commitOn('add-both', 'main', ['two', 'three']);
    commitOn('no-sprint', 'main', []);
    commitOn('plan-pull', 'main', ['four'], 'plan: four (#5)');
    process.chdir(dir);
    console.log = () => {};
    console.error = () => {};
    const NEW_SPRINT_CASES = [
      ['new sprint while one is active: fails', 'add-two', [], 1],
      ['new sprint after the active one completed: passes', 'add-two', completeBefore, 0],
      ['two new sprints: fails', 'add-both', completeBefore, 1],
      ['no new sprint while one is active: passes', 'no-sprint', [], 0],
    ];
    for (const [name, head, issuesNow, expected] of NEW_SPRINT_CASES) {
      expectEqual(name, await checkNewSprint(fakeGitHub({ [issues]: issuesNow }), 'main', head), expected);
    }
    // ## Sprints active at a time
    const ACTIVE_CASES = [
      ['no sprint dashboard labeled sprint-complete: active now', [], Date.now(), ['one']],
      ['sprint dashboard closed before the time: not active', complete, completedAt + 1000, []],
      ['sprint dashboard closed after the time: active at that time', complete, Date.now(), ['one']],
      ['closed issue labeled sprint-complete under another title: active now', oldForm, Date.now(), ['one']],
      ['completed sprint dashboard reopened: not active', reopened, Date.now(), []],
      ['time before the sprint started: not active', [], 0, []],
    ];
    for (const [name, issuesNow, at, expected] of ACTIVE_CASES) {
      expectEqual(name, (await activeSprints(fakeGitHub({ [issues]: issuesNow }), 'main', at)).map((f) => f.slug), expected);
    }
    // ## Open sprint log pull requests moved toward their merge
    // Each row: the sprints whose dashboards hold the sprint-complete label,
    // the pull request's fields that differ from an up-to-date sprint log the
    // sprint App opened, with auto-merge on, the method GitHub rejects or
    // null, the calls one pass writes, and its exit code. plan-pull is checked
    // out, so sprints one and four are on HEAD, and a pass halts while both
    // are active.
    const LOG = 'docs/one-sprint-log';
    const BEHIND = { mergeable_state: 'behind' };
    const UPDATE = 'PUT pulls/1/update-branch';
    const BOTH = ['one', 'four'];
    const LOG_CASES = [
      ['no active sprint, behind main with auto-merge on: branch updated', BOTH, BEHIND, null, [UPDATE], 0],
      ['no active sprint, update rejected: exit 2', BOTH, BEHIND, 'put', [], 2],
      ['halted pass, behind main with auto-merge on: branch updated', [], BEHIND, null, ['POST issues', 'POST issues/9/comments', UPDATE], 0],
      ['halted pass, halt rejected: branch updated, exit 2', [], BEHIND, 'post', [UPDATE], 2],
      ['up to date with auto-merge on: nothing written', BOTH, {}, null, [], 0],
      ['up to date with auto-merge off: auto-merge turned on', BOTH, { auto_merge: null }, null, ['POST graphql'], 0],
      ['able to merge with auto-merge off: merged', BOTH, { mergeable_state: 'clean', auto_merge: null }, null, ['PUT pulls/1/merge'], 0],
      ['behind main with a failed check: nothing written', BOTH, { ...BEHIND, conclusion: 'failure' }, null, [], 0],
      ['behind main, draft: nothing written', BOTH, { ...BEHIND, draft: true }, null, [], 0],
      ['behind main, opened by a person: nothing written', BOTH, { ...BEHIND, user: { login: 'person' } }, null, [], 0],
      ['behind main, from a fork: nothing written', BOTH, { ...BEHIND, head: head(LOG, 'outsider/r') }, null, [], 0],
      ['behind main, on another branch: nothing written', BOTH, { ...BEHIND, head: head('docs/other', 'o/r') }, null, [], 0],
    ];
    // Each row: the merge states GitHub returns for each open sprint log pull
    // request in turn, the status of the check on each one's commit, the calls
    // written, and the count of pauses. Pull request #1 is the oldest, and
    // GitHub lists it last.
    const LOG_ORDER_CASES = [
      ['two behind main: the oldest updated alone', [['behind'], ['behind']], ['completed', 'completed'], [UPDATE], 0],
      ['one with its check running, a newer one behind main: nothing', [['blocked'], ['behind']], ['in_progress', 'completed'], [], 0],
      ['merge state unknown, then behind main: updated in the same pass', [['unknown', 'behind']], ['completed'], [UPDATE], 1],
      ['merge state unknown on every read: nothing', [['unknown', 'unknown', 'unknown', 'unknown', 'behind']], ['completed'], [], 3],
    ];
    for (const [name, states, checks, writes, expectedPauses] of LOG_ORDER_CASES) {
      const logs = states.map((_, i) => ({ number: i + 1, user: { login: 'sprints[bot]' }, draft: false, auto_merge: {}, head: head(`docs/s${i + 1}-sprint-log`, 'o/r') }));
      const pages = { 'pulls?state=open&per_page=100&page=1': [...logs].reverse() };
      logs.forEach((log, i) => {
        let read = 0;
        Object.defineProperty(pages, `pulls/${log.number}`, { get: () => ({ ...log, mergeable_state: states[i][read++] }) });
        pages[`commits/${log.head.sha}/check-runs?per_page=100&page=1`] = { check_runs: [{ status: checks[i], conclusion: null }] };
      });
      const logGh = fakeGitHub(pages);
      let pauses = 0;
      const code = await advanceLogs(logGh, 'sprints', async () => { pauses += 1; });
      expectEqual(`sprint log pull requests, ${name}`, [logGh.calls.filter(([m]) => m !== 'GET').map(([m, p]) => `${m} ${p}`), pauses, code], [writes, expectedPauses, 0]);
    }
    git('checkout', '-q', 'plan-pull');
    for (const [name, completed, { conclusion = 'success', ...fields }, rejected, writes, code] of LOG_CASES) {
      const logPull = { number: 1, node_id: 'N1', user: { login: 'sprints[bot]' }, draft: false, auto_merge: {}, mergeable_state: 'blocked', head: head(LOG, 'o/r'), ...fields };
      const passGh = fakeGitHub({
        [issues]: completed.map((slug) => ({ title: `Sprint: ${slug}`, closed_at: null })),
        issues: { number: 9 },
        'pulls?state=open&per_page=100&page=1': [logPull],
        'pulls/1': logPull,
        [`commits/${logPull.head.sha}/check-runs?per_page=100&page=1`]: { check_runs: [{ conclusion }] },
      });
      if (rejected) passGh[rejected] = async () => { throw new Error('rejected'); };
      const got = await pass(passGh, 'sprints');
      expectEqual(`sprint log pull request, ${name}`, [passGh.calls.filter(([m]) => m !== 'GET').map(([m, p]) => `${m} ${p}`), got], [writes, code]);
    }
    // ## A sprint that moves on while a pass reads it
    // Each row: what GitHub holds before and after the move, and the branch
    // whose commit main then holds, if main moves. The move lands
    // before each read of the pass in turn. A pass may write to the sprint
    // dashboard and start a session in another mode than the one named, and
    // nothing else. A replan's merge also moves main. The merge of a task's
    // pull request leaves main alone here, so that row tests the order of the
    // reads by itself.
    commitOn('moving', 'main', ['five'], 'plan: five (#6)');
    git('remote', 'add', 'origin', dir);
    const later = new Date(Date.now() + MINUTE).toISOString();
    const sessionPage = (mode, taskId, version, conclusion = null) => ({
      'actions/': { workflow_runs: [runAt(3, `sprint five ${mode} ${taskId} v${version} claude`, conclusion ? 'completed' : 'in_progress', conclusion, later)] },
    });
    const sprintPull = (ref, fields = {}) => ({ number: 7, node_id: 'N7', draft: false, auto_merge: {}, mergeable_state: 'blocked', created_at: later, updated_at: later, merged_at: null, body: '', labels: [], head: head(ref, 'o/r'), ...fields });
    const openPull = (ref) => ({ 'pulls?state=open': [sprintPull(ref)], 'pulls/7': sprintPull(ref) });
    // GitHub can report a pull request behind main once it merged.
    const mergedPull = (ref) => ({ 'pulls?state=closed': [sprintPull(ref, { merged_at: later })], 'pulls/7': sprintPull(ref, { mergeable_state: 'behind' }) });
    const planChangeIssue = { 'issues?labels=plan-change': [{ number: 8, title: 'Plan change: five/a' }] };
    const dashboardFive = (...labels) => ({ 'issues?labels=sprint-dashboard': [dashboardIssue('Sprint: five', ['sprint-dashboard', ...labels])] });
    const TASK = 'feature/five-a-v1';
    const REPLAN = 'plan/five-v2';
    const MOVE_CASES = [
      ['task pull request merges', 'run', { ...sessionPage('run', 'a', 1, 'success'), ...openPull(TASK) }, { ...sessionPage('run', 'a', 1, 'success'), ...mergedPull(TASK) }],
      ['session opens its pull request', 'run', sessionPage('run', 'a', 1), { ...sessionPage('run', 'a', 1, 'success'), ...openPull(TASK) }],
      ['session posts a no-change result', 'run', sessionPage('run', 'a', 1), { ...sessionPage('run', 'a', 1, 'success'), 'issues/6/comments': [comment('sprints[bot]', 'No change: a v1', later)] }],
      ['session opens a plan-change issue', 'run', sessionPage('run', 'a', 1), { ...sessionPage('run', 'a', 1, 'success'), ...planChangeIssue }],
      ['session halts the sprint', 'run', sessionPage('run', 'a', 1), { ...sessionPage('run', 'a', 1, 'failure'), ...dashboardFive('sprint-halt') }],
      ['replan session opens its pull request', 'replan', { ...sessionPage('replan', '-', 2), ...planChangeIssue }, { ...sessionPage('replan', '-', 2, 'success'), ...planChangeIssue, ...openPull(REPLAN) }],
      ['replan pull request merges', 'replan', { ...sessionPage('replan', '-', 2, 'success'), ...planChangeIssue, ...openPull(REPLAN) }, { ...sessionPage('replan', '-', 2, 'success'), ...planChangeIssue, ...mergedPull(REPLAN) }, 'plan-pull'],
      ['replan pull request merges and its plan-change issue closes', 'run', { ...sessionPage('replan', '-', 2, 'success'), ...planChangeIssue, ...openPull(REPLAN) }, { ...sessionPage('replan', '-', 2, 'success'), ...mergedPull(REPLAN) }, 'plan-pull'],
    ];
    const alwaysHeld = {
      'issues?labels=sprint-complete': BOTH.map((slug) => ({ title: `Sprint: ${slug}`, closed_at: null })),
      ...dashboardFive(),
      'commits/': { check_runs: [] },
    };
    for (const [name, mode, before, after, mainAfter = 'moving'] of MOVE_CASES) {
      const wrong = [];
      // A move before a read it does not change gives the same pass as a move
      // before the next read, so only the reads it changes are tried.
      const moves = [Infinity];
      for (const moveAt of moves) {
        const moveGh = fakeGitHub();
        let read = 0;
        git('branch', '-f', 'main', 'moving');
        moveGh.get = async (p) => {
          if (read === moveAt) git('branch', '-f', 'main', mainAfter);
          const pages = { ...alwaysHeld, ...(read >= moveAt ? after : before) };
          const key = Object.keys({ ...pages, ...after }).find((k) => p.startsWith(k));
          if (moveAt === Infinity && before[key] !== after[key]) moves.push(read);
          read += 1;
          return pages[key] ?? [];
        };
        const code = await pass(moveGh, 'sprints');
        const expected = ([m, p, b]) => m === 'GET' || /^issues\/4(\/labels)?$/.test(p) || (p.includes('/dispatches') && b.inputs.mode !== mode);
        const wrote = moveGh.calls.filter((call) => !expected(call));
        // With no move, the pass writes the sprint dashboard. Without this test,
        // a pass that never acts would meet every row.
        if (moveAt === Infinity && !moveGh.calls.some(([m, p]) => m === 'PATCH' && p === 'issues/4')) wrong.push('no move: no dashboard write');
        if (wrote.length || code) wrong.push(`before read ${moveAt + 1}: ${wrote.map(([, p]) => p)} exit ${code}`);
      }
      expectEqual(`${name} during a pass: no second session, no write to a pull request`, [moves.length > 1, wrong], [true, []]);
    }
    git('checkout', '-q', 'plan-pull');
    // ## Commands that read a sprint's tasks, run as the session workflow runs them
    // Each row: the arguments, the exit status, and the lines printed. The
    // stand-in for GitHub holds one finished run of task a and the dashboard
    // of sprint four, and answers every other list with no item.
    const standIn = path.join(dir, 'github.js');
    fs.writeFileSync(standIn, `const run = { id: 3, display_title: 'sprint four run a v1 claude', status: 'completed', conclusion: 'success', created_at: '2026-12-07T14:00:00Z', updated_at: '2026-12-07T14:10:00Z' };
const dashboard = { number: 9, title: 'Sprint: four', state: 'closed', body: 'b', labels: [] };
global.fetch = async (url) => ({ ok: true, text: async () => JSON.stringify(
  url.includes('/actions/') ? { workflow_runs: [run] } : url.includes('labels=sprint-dashboard') ? [dashboard] : []) });
`);
    const COMMAND_CASES = [
      ['--recent-tries with a task: its finished run', ['--recent-tries', 'four', 'a'], 0, 'a 3\n'],
      ['--retro-context: each session run, and whether it published', ['--retro-context', 'four', dir], 0, '3 true\n'],
    ];
    for (const [name, args, status, printed] of COMMAND_CASES) {
      const ran = childProcess.spawnSync(process.execPath, ['--require', standIn, path.join(__dirname, 'sprint-controller.js'), ...args],
        { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, GH_TOKEN: 't', GITHUB_REPOSITORY: 'o/r' } });
      expectEqual(name, [ran.status, ran.stdout, ran.stderr], [status, printed, '']);
    }
    // ## No-change results posted
    // Each row: the sprint, the task, the plan version, the session's mode,
    // the files in its output folder, and the comment posted, nothing, or the
    // error. plan-pull is checked out, so the sprint four plan commit names #5
    // and the sprint one plan commit names none.
    const NO_CHANGE = ['no-change.md'];
    const POSTED = ['POST issues/5/comments', 'No change: a v2\n\nThe goal already holds.\n'];
    const POST_CASES = [
      ['run session with no-change.md alone: one comment on the plan pull request', 'four', 'a', '2', 'run', NO_CHANGE, POSTED],
      ['run session with no-change.md and plan-change.md: nothing', 'four', 'a', '2', 'run', [...NO_CHANGE, 'plan-change.md'], []],
      ['run session with no-change.md and a work bundle: nothing', 'four', 'a', '2', 'run', [...NO_CHANGE, 'work.bundle'], []],
      ['retry session with no-change.md: nothing', 'four', 'a', '2', 'retry', NO_CHANGE, []],
      ['run session with no no-change.md: nothing', 'four', 'a', '2', 'run', [], []],
      ['plan commit names no pull request: fails, nothing posted', 'one', 'a', '1', 'run', NO_CHANGE, 'error'],
      ['task with a space: fails, nothing posted', 'four', 'a b', '1', 'run', NO_CHANGE, 'error'],
    ];
    for (const [i, [name, slug, taskId, version, mode, files, expected]] of POST_CASES.entries()) {
      const out = path.join(dir, `out-${i}`);
      fs.mkdirSync(out);
      for (const f of files) fs.writeFileSync(path.join(out, f), f === 'no-change.md' ? 'The goal already holds.\n' : '');
      const postGh = fakeGitHub();
      let got;
      try {
        const posted = await postNoChange(postGh, slug, taskId, version, mode, out);
        got = postGh.calls.map(([m, p, b]) => [`${m} ${p}`, b.body]).flat();
        if (posted !== (got.length > 0)) got = 'posted reported wrongly';
      } catch {
        got = postGh.calls.length ? 'error after a call' : 'error';
      }
      expectEqual(name, got, expected);
    }
  } finally {
    console.log = log;
    console.error = error;
    process.chdir(__dirname);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (failures) {
    console.error(`${failures} case(s) failed`);
    process.exit(1);
  }
  console.log('sprint-controller self-test: all cases pass');
})().catch((err) => {
  console.error(err.stack);
  process.exit(1);
});
