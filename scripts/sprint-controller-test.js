#!/usr/bin/env node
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
  decide, act, dashboardBody, DASHBOARD_FILLS, elapsedText, pullOf, halt, activeSprints, sprintIssue, readHalts, checkNewSprint, manualTests, parseRunTitle, mergedSince, readOpen,
  noChangeLine, parseNoChange, readNoChange, postNoChange, planChangeTask, planChangeAction, sessionRuns, fiveHourReset, usageLimitBody, readUsageLimit, sessionLine, PageFull, CAPS, AGENTS, AGENT_TABLE,
} = require('./sprint-controller.js');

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
const pull = (head, fields = {}) => ({ number: 7, head, created: 5, nodeId: 'N7', draft: false, autoMerge: true, mergeableState: 'blocked', failed: false, ...fields });
const run = (taskId, mode = 'run', fields = {}) => ({ mode, task: taskId, planVersion: 1, agent: 'claude', active: false, created: 10, published: false, ...fields });
const issueFor = (taskId, created, closed = null) => ({ task: taskId, created, closed });
// An open plan-change issue that names no task of the sprint.
const PLAN_CHANGE = issueFor(null, 5);
const runs = (n, taskId, mode, fields = {}) => Array.from({ length: n }, () => run(taskId, mode, fields));
const noChange = (taskId, fields = {}) => ({ task: taskId, planVersion: 1, created: T + 30 * MINUTE, ...fields });
// A usage-limit halt that began at 14:59 UTC, whose limit resets at 15:20
// UTC; the default pass runs at 15:00 UTC, before the reset. Its comments are
// the ones posted since it began.
const FIVE_HOUR = 'A sprint session stopped on the Claude usage limit: You\'ve hit your 5-hour limit · resets 3:20pm (UTC).';
const haltComment = (body, fields = {}) => ({ app: true, body, created: T + 59 * MINUTE, ...fields });
const usageHalt = (fields = {}) => ({ at: T + 59 * MINUTE, app: true, comments: [haltComment(FIVE_HOUR)], ...fields });
const AFTER_RESET = T + 81 * MINUTE;

function state(fields = {}) {
  return {
    repo: 'o/r', slug: 's', planVersion: 1, tasks: [task('a')], errors: [], startSha: 'abc123', startTime: T, planPull: 5, now: T + 60 * MINUTE, budgetStart: 0,
    halt: null, resumes: 0, planChanges: [], merged: [], open: [], runs: [], branches: [], noChange: [], ...fields,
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

// Each row: a sprint state and the pass's actions, in order. The sprint
// dashboard actions have their own cases below.
const PASS_CASES = [
  ['one ready task: run dispatched', state(), [`dispatch run a ${A1}`]],
  ['person\'s halt with the limit message after the reset time: nothing', state({ halt: usageHalt({ app: false }), now: AFTER_RESET }), []],
  ['usage-limit halt before its reset: nothing', state({ halt: usageHalt() }), []],
  ['usage-limit halt after its reset: label removed, nothing else', state({ halt: usageHalt(), now: AFTER_RESET }), ['resume']],
  ['usage-limit halt with a person\'s comment after its reset: nothing',
    state({ halt: usageHalt({ comments: [haltComment(FIVE_HOUR), haltComment('Wait.', { app: false })] }), now: AFTER_RESET }), []],
  ['usage-limit halt after its reset with the resume cap used: nothing', state({ halt: usageHalt(), resumes: 3, now: AFTER_RESET }), []],
  ['usage-limit halt after its reset, one resume left: label removed', state({ halt: usageHalt(), resumes: 2, now: AFTER_RESET }), ['resume']],
  ['sprint App\'s halt with no comment after the reset time: nothing', state({ halt: usageHalt({ comments: [] }), now: AFTER_RESET }), []],
  ['stalled halt after the reset time: nothing', state({ halt: usageHalt({ comments: [haltComment(stalledHalt().reason)] }), now: AFTER_RESET }), []],
  ['halt at a cap after the reset time: nothing',
    state({ halt: usageHalt({ comments: [haltComment('Sprint sessions in replan mode: 3, the cap.')] }), now: AFTER_RESET }), []],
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
    state({ ...STALLED, runs: [...STALLED_RUNS.slice(0, 2), run('a', 'run', { created: 12, published: true })] }),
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
  ['task sessions at three per task: halt',
    state({ runs: runs(3, 'a', 'conflict') }), ['halt']],
  ['task sessions at the cap before the last halt ended: dispatched',
    state({ runs: runs(3, 'a', 'conflict'), budgetStart: 20 }), [`dispatch run a ${A1}`]],
  ['task at three attempts: plan-change issue',
    state({ runs: [...runs(2, 'a', 'run', { published: true }), run('a', 'retry', { published: true })] }), ['plan-change Plan change: s/a']],
  ['task at three attempts before the last halt ended: dispatched',
    state({ runs: [...runs(2, 'a', 'run'), run('a', 'retry')], budgetStart: 20 }), [`dispatch run a ${A1}`]],
  ['attempts at an older plan version: dispatched',
    state({ tasks: [task('a', { planVersion: 2 }), task('b')], planVersion: 2, merged: [merged(B1)], runs: runs(3, 'a', 'run', { published: true }) }),
    ['dispatch run a feature/s-a-v2']],
  ['task with a running session: nothing', state({ runs: [run('a', 'run', { active: true })], branches: [A1] }), []],
  ['dead branch: deleted, then the task dispatched', state({ branches: [A1, 'main', 'feature/other'] }), [`delete ${A1}`, `dispatch run a ${A1}`]],
  ['open pull request from an older plan version: closed, task dispatched',
    state({ tasks: [task('a', { planVersion: 2 })], planVersion: 2, open: [pull(A1)] }), ['close #7', 'dispatch run a feature/s-a-v2']],
  ['conflict: conflict session',
    state({ open: [pull(A1, { mergeableState: 'dirty' })] }), [`dispatch conflict a ${A1}`]],
  ['conflict after a conflict session: closed, task runs again',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], runs: [run('a', 'run', { published: true }), run('a', 'conflict', { published: true })] }), ['close #7', `dispatch run a ${A1}`]],
  ['conflict after a conflict session that published nothing: conflict session',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], runs: [run('a', 'run', { published: true }), run('a', 'conflict')] }), [`dispatch conflict a ${A1}`]],
  ['conflict after a conflict session at three attempts: closed, plan-change issue',
    state({ open: [pull(A1, { mergeableState: 'dirty' })], runs: [...runs(3, 'a', 'run', { published: true }), run('a', 'conflict', { published: true })] }), ['close #7', 'plan-change Plan change: s/a']],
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
    state({ planChanges: [PLAN_CHANGE], tasks: [task('a'), task('b')], open: [pull(A1, { failed: true })] }),
    ['dispatch replan - plan/s-v2', `dispatch retry a ${A1}`]],
  ['plan-change issue open while a replan runs: nothing',
    state({ planChanges: [PLAN_CHANGE], runs: [run('-', 'replan', { active: true })] }), []],
  ['plan-change issue open with a replan pull request open: nothing',
    state({ planChanges: [PLAN_CHANGE], open: [pull('plan/s-v2')] }), []],
  ['plan-change issue open after the replan for the next plan version merged: no replan, no task',
    state({ planChanges: [PLAN_CHANGE], tasks: [task('a'), task('b')], merged: [merged('plan/s-v2')] }), []],
  ['plan-change issue open after a replan for this plan version merged: replan dispatched',
    state({ planChanges: [PLAN_CHANGE], planVersion: 2, merged: [merged('plan/s-v2')] }), ['dispatch replan - plan/s-v3']],
  ['replan pull request behind main: branch updated, no second replan',
    state({ planChanges: [PLAN_CHANGE], open: [pull('plan/s-v2', { mergeableState: 'behind' })] }), ['update #7']],
  ['replan pull request with a failed check: closed, new replan dispatched',
    state({ planChanges: [PLAN_CHANGE], open: [pull('plan/s-v2', { failed: true })] }), ['close #7', 'dispatch replan - plan/s-v2']],
  ['replan pull request in conflict: closed, new replan dispatched',
    state({ planChanges: [PLAN_CHANGE], open: [pull('plan/s-v2', { mergeableState: 'dirty' })] }), ['close #7', 'dispatch replan - plan/s-v2']],
  ['plan branch of another sprint whose slug starts with s-v: left alone',
    state({ open: [pull('plan/s-visual-v1')] }), [`dispatch run a ${A1}`]],
  ['replan pull request from an older sprint plan version: closed',
    state({ planVersion: 2, open: [pull('plan/s-v2')] }), ['close #7', `dispatch run a ${A1}`]],
  ['replan pull request with a failed check while a replan runs: nothing',
    state({ planChanges: [PLAN_CHANGE], open: [pull('plan/s-v2', { failed: true })], runs: [run('-', 'replan', { active: true })] }), []],
  ['plan-change issue open after three replans: halt',
    state({ planChanges: [PLAN_CHANGE], runs: runs(3, '-', 'replan') }), ['halt']],
  ['task at its attempt cap before another ready task: plan-change issue, no dispatch',
    state({ tasks: [task('a'), task('b')], runs: runs(3, 'a', 'run', { published: true }) }), ['plan-change Plan change: s/a']],
  ['every task done: sprint complete with the minor label of any merged pull request',
    state({
      tasks: [task('a'), task('b')],
      merged: [
        merged(A1, { body: '## Tested\n\n- x\n\n## Manual tests\n\n- [ ] Check one.\n- [x] Done.\n' }),
        merged(B1, { body: '## Manual tests\n\n- [ ] Check two.\n' }),
        merged('docs/other', { labels: ['minor'], body: '## Manual tests\n\n- [ ] Not a task.\n' }),
      ],
    }),
    ['complete minor=true']],
  ['no-change result at the task\'s plan version: task done, dependent dispatched',
    state({ tasks: [task('a'), task('b', { dependsOn: ['a'] })], noChange: [noChange('a')] }), [`dispatch run b ${B1}`]],
  ['no-change result at an older plan version: task runs again',
    state({ tasks: [task('a', { planVersion: 2 })], planVersion: 2, noChange: [noChange('a')] }), ['dispatch run a feature/s-a-v2']],
  ['no-change result for a task not in the plan: nothing done', state({ noChange: [noChange('z')] }), [`dispatch run a ${A1}`]],
  ['every task done, one by a no-change result: sprint complete',
    state({ tasks: [task('a'), task('b')], merged: [merged(A1)], noChange: [noChange('b')] }), ['complete minor=false']],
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
  ['replan: claude', state({ planChanges: [PLAN_CHANGE], runs: [run('a', 'run', { active: true })] }), ['replan - claude']],
];
for (const [name, s, expected] of AGENT_CASES) {
  expectEqual(name, decide(s).filter((a) => a.kind === 'dispatch').map((a) => `${a.mode} ${a.task || '-'} ${a.agent}`), expected);
}

// ## Sprint dashboard actions of one controller pass
// Each row: a sprint state, each task's state on the dashboard after the
// pass, the dashboard issue GitHub holds, and the dashboard action.
const chain = [task('a'), task('b', { dependsOn: ['a'] }), task('c', { dependsOn: ['b'] })];
const NO_FACTS = { elapsedMs: null, sessions: [], pull: null, noChange: false };
// The caps for a sprint of three tasks, with no session counted.
const limitsOf = (fields = {}) => ({ sessions: [0, 9], replans: [0, 3], resumes: [0, 3], ...fields });
const factsOf = (byTask = {}, limitFields = {}, elapsedMs = 60 * MINUTE) => ({
  tasks: new Map(chain.map((t) => [t.id, { ...NO_FACTS, ...byTask[t.id] }])), limits: limitsOf(limitFields), planPull: 5, elapsedMs, manualTests: [],
});
const bodyOf = (states, facts) => dashboardBody('o/r', 's', chain, new Map(Object.entries(states)), facts);
const issue = (states, facts, fields = {}) => ({ number: 9, body: bodyOf(states, facts), state: 'open', ...fields });
const START = { a: 'progress', b: 'waiting', c: 'waiting' };
const B_RUNS = { a: 'done', b: 'progress', c: 'waiting' };
const B_READY = { a: 'done', b: 'ready', c: 'waiting' };
const ALL_DONE = { a: 'done', b: 'done', c: 'done' };
const A_MERGED = factsOf({ a: { pull: 1 } });
const A_MERGED_B_OPEN = factsOf({ a: { pull: 1 }, b: { pull: 7 } });
const ALL_MERGED = factsOf({ a: { pull: 1 }, b: { pull: 2 }, c: { pull: 3 } }, {}, 120 * MINUTE);
const mergedAll = ['a', 'b', 'c'].map((id, i) => merged(`feature/s-${id}-v1`, { number: i + 1, mergedAt: T + [30, 60, 120][i] * MINUTE }));
const noChangeAll = ['a', 'b', 'c'].map((id, i) => noChange(id, { created: T + [30, 60, 120][i] * MINUTE }));
const ALL_NO_CHANGE = factsOf({ a: { noChange: true }, b: { noChange: true }, c: { noChange: true } }, {}, 120 * MINUTE);
// Each row: a name, a sprint state, each task's state on the dashboard after
// the pass, the facts the dashboard shows, the dashboard issue GitHub holds,
// and the dashboard action.
const DASHBOARD_CASES = [
  ['chain at the start, no dashboard: opened, first task in progress', state({ tasks: chain }), START, factsOf(), null, 'open'],
  ['first merged, second with an open pull request: in progress', state({ tasks: chain, merged: [merged(A1)], open: [pull(B1)] }), B_RUNS, A_MERGED_B_OPEN, issue(START, factsOf()), 'patch open'],
  ['second task with a running session: in progress, time to the pass, session running',
    state({ tasks: chain, merged: [merged(A1)], runs: [run('b', 'run', { active: true, created: T + 40 * MINUTE })] }), B_RUNS,
    factsOf({ a: { pull: 1 }, b: { elapsedMs: 20 * MINUTE, sessions: [{ mode: 'run', outcome: 'running', letter: 'A' }] } }, { sessions: [1, 9] }),
    issue(START, factsOf()), 'patch open'],
  ['first merged while a plan-change issue is open: second ready', state({ tasks: chain, merged: [merged(A1)], planChanges: [PLAN_CHANGE] }), B_READY, A_MERGED, issue(START, factsOf()), 'patch open'],
  ['first task with a retry listed before its run, and a merge: time from the first run to the merge, sessions in start order',
    state({ tasks: chain, merged: [merged(A1, { number: 3, mergedAt: T + 60 * MINUTE })], planChanges: [PLAN_CHANGE],
      runs: [run('a', 'retry', { created: T + 20 * MINUTE }), run('a', 'run', { created: T + 10 * MINUTE })] }), B_READY,
    factsOf({ a: { elapsedMs: 50 * MINUTE, sessions: [{ mode: 'run', outcome: 'none', letter: 'A' }, { mode: 'retry', outcome: 'none', letter: 'A' }], pull: 3 } }, { sessions: [2, 9] }),
    issue(START, factsOf()), 'patch open'],
  ['runs before and after the last halt ended, a replan, and a usage-limit halt the sprint controller ended: counts and sessions from the halt\'s end on, time from the first run',
    state({ tasks: chain, budgetStart: T + 20 * MINUTE, resumes: 1, runs: [run('a', 'run', { created: T + 10 * MINUTE }), run('a', 'retry', { created: T + 30 * MINUTE }), run('-', 'replan', { created: T + 40 * MINUTE })] }),
    START, factsOf({ a: { elapsedMs: 50 * MINUTE, sessions: [{ mode: 'retry', outcome: 'none', letter: 'A' }] } }, { sessions: [1, 9], replans: [1, 3], resumes: [1, 3] }),
    issue(START, factsOf()), 'patch open'],
  ['same states: nothing written', state({ tasks: chain, merged: [merged(A1)], open: [pull(B1)] }), B_RUNS, A_MERGED_B_OPEN, issue(B_RUNS, A_MERGED_B_OPEN), null],
  ['same states, body stored with CRLF line ends: nothing written',
    state({ tasks: chain, merged: [merged(A1)], open: [pull(B1)] }), B_RUNS, A_MERGED_B_OPEN,
    issue(B_RUNS, A_MERGED_B_OPEN, { body: bodyOf(B_RUNS, A_MERGED_B_OPEN).replace(/\n/g, '\r\n') }), null],
  ['same states, dashboard closed by hand: reopened', state({ tasks: chain, merged: [merged(A1)], open: [pull(B1)] }), B_RUNS, A_MERGED_B_OPEN, issue(B_RUNS, A_MERGED_B_OPEN, { state: 'closed' }), 'patch open'],
  ['every task merged: closed, elapsed time ends at the last merge, not at the pass', state({ tasks: chain, merged: mergedAll }), ALL_DONE, ALL_MERGED, issue(B_RUNS, A_MERGED_B_OPEN), 'patch closed'],
  ['pass clock before the sprint start: elapsed time 0, not negative', state({ tasks: chain, now: T - 90000 }), START, factsOf({}, {}, 0), null, 'open'],
  ['open replan pull request beside the tasks: no task pull request listed', state({ tasks: chain, open: [pull('plan/s-v2')] }), START, factsOf(), null, 'open'],
  ['no plan pull request number: no Plan entry under Pull requests', state({ tasks: chain, planPull: null }), START, { ...factsOf(), planPull: null }, null, 'open'],
  ['every task done by a no-change result: closed, elapsed time ends at the last result',
    state({ tasks: chain, noChange: noChangeAll }), ALL_DONE, ALL_NO_CHANGE, issue(START, factsOf()), 'patch closed'],
  ['two no-change results for one task: the earlier one ends it',
    state({ tasks: chain, noChange: [noChange('a', { created: T + 30 * MINUTE }), noChange('a', { created: T + 50 * MINUTE })] }), B_RUNS,
    factsOf({ a: { noChange: true } }), issue(START, factsOf()), 'patch open'],
];
const showDashboard = (a) => (a.kind === 'open-dashboard' ? 'open' : `patch ${a.state}`);
for (const [name, s, states, facts, dashboard, expected] of DASHBOARD_CASES) {
  const action = decide({ ...s, dashboard }).find((a) => a.kind.endsWith('-dashboard'));
  expectEqual(name, action ? [showDashboard(action), action.body] : null, expected && [expected, bodyOf(states, facts)]);
}
expectEqual('halted: no dashboard action',
  decide(state({ halt: usageHalt({ app: false, comments: [] }) })).filter((a) => a.kind.endsWith('-dashboard')), []);
expectEqual('usage-limit halt ended: the comment holds the reset time',
  decide(state({ halt: usageHalt(), now: AFTER_RESET }))[0].comment,
  'The 5-hour usage limit reset at 2026-12-07 15:20 UTC, so the sprint controller removes the sprint-halt label and the sprint resumes.');
expectEqual('every task done: the dashboard lists the manual tests of the task pull requests, each with its number',
  /\n### Manual tests\n\n((?:- .*\n)+)/.exec(decide(state({
    tasks: [task('a'), task('b')],
    merged: [merged(A1, { number: 3, body: '## Manual tests\n\n- [ ] Check one.\n- [x] Done.\n' }), merged(B1, { number: 4 }), merged('docs/other', { body: '## Manual tests\n\n- [ ] Not a task.\n' })],
  })).find((a) => a.kind.endsWith('-dashboard')).body)[1], '- [ ] Check one. (#3)\n');
expectEqual('a task not done: no manual tests listed',
  decide(state({ tasks: [task('a'), task('b')], merged: [merged(A1, { body: '## Manual tests\n\n- [ ] Check one.\n' })] }))
    .find((a) => a.kind.endsWith('-dashboard')).body.includes('### Manual tests'), false);

// ## Session line posted on a sprint session's pull request
// Each row: the session stats, the mode, and the line, or null.
const SESSION_LINE_CASES = [
  ['run within the cap', { subtype: 'success', num_turns: 34, duration_ms: 22 * MINUTE }, 'run', 'Sprint session in run mode: 34 of 80 turns, 22 minutes.'],
  ['stopped at the turn cap, over an hour', { subtype: 'error_max_turns', num_turns: 81, duration_ms: 61 * MINUTE }, 'retry',
    'Sprint session in retry mode: 81 of 80 turns, 1 hour 1 minute, stopped at the turn cap.'],
  ['one minute', { subtype: 'success', num_turns: 2, duration_ms: MINUTE }, 'conflict', 'Sprint session in conflict mode: 2 of 80 turns, 1 minute.'],
  ['20 seconds: 1 minute', { subtype: 'success', num_turns: 1, duration_ms: 20000 }, 'run', 'Sprint session in run mode: 1 of 80 turns, 1 minute.'],
  ['turn count as text: null', { subtype: 'success', num_turns: '$(id)', duration_ms: MINUTE }, 'run', null],
  ['no duration: null', { subtype: 'success', num_turns: 3 }, 'run', null],
  ['negative duration: null', { subtype: 'success', num_turns: 3, duration_ms: -1 }, 'run', null],
  ['unknown mode: null', { subtype: 'success', num_turns: 3, duration_ms: MINUTE }, 'other', null],
  ['no stats: null', null, 'run', null],
  ['one model and an effort', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['claude-opus-5-5'], effort: 'medium' }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute, on `claude-opus-5-5` at medium effort.'],
  ['model with slashes, at the turn cap', { subtype: 'error_max_turns', num_turns: 80, duration_ms: MINUTE,
    models: ['deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017'], effort: 'high' }, 'run',
    'Sprint session in run mode: 80 of 80 turns, 1 minute, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort, stopped at the turn cap.'],
  ['two models, no effort', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['claude-opus-5-5', 'claude-haiku-5-5'] }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute, on `claude-opus-5-5`, `claude-haiku-5-5`.'],
  ['six models: the first five', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'] }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute, on `m1`, `m2`, `m3`, `m4`, `m5`.'],
  ['model name with a space or backquote: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['a b', '`x`', 'ok'] }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute, on `ok`.'],
  ['model name that reads as a web address: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE,
    models: ['https://x.test/a', 'ftp://x.test', 'www.x.test', 'WWW.x.test', 'ok'] }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute, on `ok`.'],
  ['unknown effort: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: ['ok'], effort: 'turbo' }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute, on `ok`.'],
  ['effort with no model: left out', { subtype: 'success', num_turns: 3, duration_ms: MINUTE, models: 'ok', effort: 'high' }, 'run',
    'Sprint session in run mode: 3 of 80 turns, 1 minute.'],
];
for (const [name, stats, mode, expected] of SESSION_LINE_CASES) expectEqual(name, sessionLine(stats, mode, '80'), expected);

// ## Session line printed by the command for an output folder
// Each row: the text of session-stats.json, or null for no file, and the
// command's output.
const SESSION_COMMAND_CASES = [
  ['stats file: the line', JSON.stringify({ subtype: 'success', num_turns: 5, duration_ms: 3 * MINUTE }), 'Sprint session in run mode: 5 of 80 turns, 3 minutes.\n'],
  ['file that is not JSON: nothing', 'not json', ''],
  ['no file: nothing', null, ''],
];
for (const [name, text, expected] of SESSION_COMMAND_CASES) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-session-line-'));
  if (text !== null) fs.writeFileSync(path.join(out, 'session-stats.json'), text);
  const printed = childProcess.execFileSync(process.execPath, [path.join(__dirname, 'sprint-controller.js'), '--session-line', 'run', '80', out], {
    env: { ...process.env, GH_TOKEN: 'unused', GITHUB_REPOSITORY: 'o/r' }, encoding: 'utf8',
  });
  fs.rmSync(out, { recursive: true });
  expectEqual(name, printed, expected);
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

// ## Sprint dashboard text
const TWO = [task('a'), task('b-c', { dependsOn: ['a'] })];
const LEGEND = [
  '### Legend',
  '',
  '#### Dependency graph (DAG) display conventions',
  '',
  '- Green: merged, or done with no change.',
  '- Amber: a sprint session is running, or a pull request is open.',
  '- Blue border: every dependency done; the task has not started.',
  '- No fill: waiting on a dependency.',
  '- ✅ published a commit, a no-change result, or a plan change; ❌ published none of these; … running.',
  '',
  '#### Agent, LLM (provider), effort',
  '',
  '- A: Claude Code, opus (anthropic), medium effort',
  '- B: Claude Code, opus (anthropic), high effort',
  '- C: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1017 (deepinfra), high effort',
  '',
];
const LIMITS = limitsOf({ sessions: [4, 6], replans: [1, 3] });
// The Progress section of a dashboard whose sprint has run for elapsed.
const progress = (elapsed) => [
  '### Progress',
  '',
  `- Total elapsed: ${elapsed}.`,
  '- Since the sprint started or the sprint-halt label was last removed: 4 of 6 sessions in run, retry, or conflict mode, and 1 of 3 in replan mode. A session past either cap halts the sprint.',
  '- Halts for the 5-hour usage limit the sprint controller ended, since the sprint started: 0 of 3. Past that count, or when a person comments on a halt, a person removes the label.',
  '',
];
expectEqual('two tasks, one merged after a retry and one ready: linked names, time and sessions under the merged one, the fills, and the Progress, Pull requests, and Legend sections',
  dashboardBody('o/r', 's', TWO, new Map([['a', 'done'], ['b-c', 'ready']]), {
    tasks: new Map([['a', { elapsedMs: 90 * MINUTE, sessions: [{ mode: 'run', outcome: 'published', letter: 'A' }, { mode: 'retry', outcome: 'published', letter: 'A' }], pull: 11, noChange: false }], ['b-c', NO_FACTS]]),
    limits: LIMITS,
    planPull: 5,
    elapsedMs: 192 * MINUTE,
    manualTests: [],
  }),
  [
    'The sprint controller rewrites this issue after each pass. The plan is in `docs/sprint-plans/s/`.',
    '',
    '```mermaid',
    'flowchart TD',
    '  t_a["<div style=\'text-align:center\'><a style=\'text-decoration:underline\' href=\'https://github.com/o/r/blob/main/docs/sprint-plans/s/tasks/a.md\'>a</a></div>'
      + '<div style=\'text-align:left;font-size:10px\'>1 hour 30 minutes.<br/>sessions: run ✅ (A), retry ✅ (A)</div>"]',
    '  t_b_c["<a style=\'text-decoration:underline\' href=\'https://github.com/o/r/blob/main/docs/sprint-plans/s/tasks/b-c.md\'>b-c</a>"]',
    '  t_a --> t_b_c',
    '  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328',
    '  class t_a done',
    '  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328',
    '  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328',
    '  class t_b_c ready',
    '```',
    '',
    ...progress('3 hours 12 minutes'),
    '### Pull requests',
    '',
    '- Plan: #5',
    '- a: #11',
    '',
    ...LEGEND,
  ].join('\n'));

// ## Pull requests section of the sprint dashboard
// Each row: the plan's pull request, task a's pull request, and the section's
// entries, or null for no section.
const PULLS_CASES = [
  ['no plan or task pull request: no Pull requests section', null, null, null],
  ['plan pull request alone: the Plan entry alone', 5, null, ['- Plan: #5']],
  ['task pull request alone: the task entry alone', null, 11, ['- a: #11']],
];
for (const [name, planPull, pull, entries] of PULLS_CASES) {
  const body = dashboardBody('o/r', 's', [task('a')], new Map([['a', 'progress']]), {
    tasks: new Map([['a', { ...NO_FACTS, pull }]]), limits: LIMITS, planPull, elapsedMs: 0, manualTests: [],
  });
  const section = /\n### Pull requests\n\n((?:- .*\n)+)\n### Legend\n/.exec(body);
  expectEqual(name, section ? section[1].trimEnd().split('\n') : null, entries);
}

// ## Sprint dashboard node of one task
// Each row: the task's state, its facts, its node's text, and its fill, or
// null for Mermaid's own.
// The label of task id's node in a dashboard body.
const nodeOf = (body, id) => new RegExp(`^ {2}t_${id.replace(/-/g, '_')}\\["(.*)"\\]$`, 'm').exec(body)[1];
const NODE_CASES = [
  ['done task: time ends with a period, pale green fill', 'done', { elapsedMs: 3 * MINUTE, sessions: [{ mode: 'run', outcome: 'published', letter: 'A' }] },
    '3 minutes.<br/>sessions: run ✅ (A)', 'fill:#dafbe1,stroke:#1a7f37,color:#1f2328'],
  ['task done by a no-change result: "no change" under its sessions, pale green fill', 'done',
    { elapsedMs: 15 * MINUTE, sessions: [{ mode: 'run', outcome: 'published', letter: 'A' }], noChange: true },
    '15 minutes.<br/>sessions: run ✅ (A)<br/>no change', 'fill:#dafbe1,stroke:#1a7f37,color:#1f2328'],
  ['in-progress task: time ends with an ellipsis, pale amber fill', 'progress', { elapsedMs: 2 * MINUTE, sessions: [{ mode: 'run', outcome: 'running', letter: 'A' }] },
    '2 minutes ...<br/>sessions: run … (A)', 'fill:#fff8c5,stroke:#9a6700,color:#1f2328'],
  ['ready task with no session: name alone, white fill with a thick blue border', 'ready', {},
    null, 'fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328'],
  ['waiting task with no session: name alone, no fill', 'waiting', {}, null, null],
];
for (const [name, taskState, facts, text, fill] of NODE_CASES) {
  const body = dashboardBody('o/r', 's', [task('a')], new Map([['a', taskState]]), {
    tasks: new Map([['a', { ...NO_FACTS, ...facts }]]), limits: LIMITS, planPull: null, elapsedMs: 0, manualTests: [],
  });
  const lines = /font-size:10px'>(.*)<\/div>$/.exec(nodeOf(body, 'a'));
  const classOf = new RegExp(`^ {2}class t_a (\\w+)$`, 'm').exec(body);
  const fillOf = classOf && new RegExp(`^ {2}classDef ${classOf[1]} (.+)$`, 'm').exec(body)[1];
  expectEqual(name, [lines ? lines[1] : null, fillOf], [text, fill]);
}

// ## Sessions line of a task on the sprint dashboard
// Each row: a sprint state, the sessions line of a task's node, or null for
// none, and the task, a unless given. A plan-change issue names a task, and a replan shows on that
// task when the issue was open as the replan started.
const sessionsLine = (s, id) => {
  const body = decide(s).find((a) => a.kind.endsWith('-dashboard')).body;
  const line = /<br\/>(sessions: [^<]*)/.exec(nodeOf(body, id));
  return line ? line[1] : null;
};
const SESSIONS_CASES = [
  ['run that published a pull request: run ✅', state({ runs: [run('a', 'run', { published: true })], open: [pull(A1)] }), 'sessions: run ✅ (A)'],
  ['run that wrote a plan-change file: run ✅', state({ runs: [run('a', 'run', { published: true })], planChanges: [issueFor('a', 20)] }), 'sessions: run ✅ (A)'],
  ['replan that published after the run\'s plan-change issue: on the task, ✅',
    state({ runs: [run('a'), run('-', 'replan', { created: 30, published: true })], planChanges: [issueFor('a', 20, 40)] }), 'sessions: run ❌ (A), replan ✅ (B)'],
  ['replan that published nothing: ❌',
    state({ runs: [run('a'), run('-', 'replan', { created: 30 })], planChanges: [issueFor('a', 20)] }), 'sessions: run ❌ (A), replan ❌ (B)'],
  ['replan for another task\'s plan-change issue: not on the task',
    state({ tasks: [task('a'), task('b')], runs: [run('a'), run('-', 'replan', { created: 30, published: true })], planChanges: [issueFor('b', 20, 40)] }), 'sessions: run ❌ (A)'],
  ['replan started before the task\'s plan-change issue opened: not on the task',
    state({ runs: [run('a'), run('-', 'replan', { created: 15, published: true })], planChanges: [issueFor('a', 20)] }), 'sessions: run ❌ (A)'],
  ['replan started after the task\'s plan-change issue closed: not on the task',
    state({ runs: [run('a'), run('-', 'replan', { created: 50, published: true })], planChanges: [issueFor('a', 20, 40)] }), 'sessions: run ❌ (A)'],
  ['running session: run …', state({ runs: [run('a', 'run', { active: true })] }), 'sessions: run … (A)'],
  ['session before the last halt ended: left out', state({ runs: [run('a'), run('a', 'retry', { created: 30, published: true })], budgetStart: 20 }), 'sessions: retry ✅ (A)'],
  ['three runs on opencode that published nothing, a replan, and a run that published: the three shown once with their count',
    state({ tasks: [task('a'), task('b')], planVersion: 2,
      runs: [...[10, 11, 12].map((created) => run('b', 'run', { created, agent: 'opencode' })), run('-', 'replan', { created: 30, published: true }),
        run('b', 'run', { created: 50, agent: 'opencode', published: true, planVersion: 2 })],
      planChanges: [issueFor('b', 20, 40)], open: [pull('feature/s-b-v2')] }), 'sessions: run ❌ x 3 (C), replan ✅ (B), run ✅ (C)', 'b'],
  ['every session before the last halt ended: no sessions line', state({ runs: [run('a')], budgetStart: 20 }), null],
];
for (const [name, s, expected, id = 'a'] of SESSIONS_CASES) expectEqual(name, sessionsLine(s, id), expected);
// test-page-expectations in the cell-reading-defects sprint: sessions that
// could not sign in before the halt ended, then a run that opened a
// plan-change issue, a replan, and a run at the new plan version, each of
// which published.
const TPE = 'test-page-expectations';
expectEqual('test-page-expectations after its halt ended: run ✅ (A), replan ✅ (B), run ✅ (A)',
  sessionsLine(state({
    tasks: [task(TPE, { planVersion: 2 })], planVersion: 2, budgetStart: T + 10 * MINUTE,
    runs: [
      ...[1, 2, 3].map((m) => run(TPE, 'run', { created: T + m * MINUTE })),
      run(TPE, 'run', { created: T + 11 * MINUTE, published: true }),
      run('-', 'replan', { created: T + 14 * MINUTE, published: true }),
      run(TPE, 'run', { planVersion: 2, created: T + 18 * MINUTE, published: true }),
    ],
    planChanges: [issueFor(TPE, T + 13 * MINUTE, T + 17 * MINUTE)],
    open: [pull(`feature/s-${TPE}-v2`)],
  }), TPE),
  'sessions: run ✅ (A), replan ✅ (B), run ✅ (A)');

// ## Task named by a plan-change issue's title
// Each row: the title, read for sprint s, and the task, or null.
const PLAN_CHANGE_TITLE_CASES = [
  ['title the controller writes: the task', 'Plan change: s/a-b', 'a-b'],
  ['title for a protected path: the task', planChangeAction('s', 'a', 'needs a person', '').title, 'a'],
  ['title from a session\'s plan-change file: the task', planChangeAction('s', 'a', 'The task needs a new interface', '').title, 'a'],
  ['other sprint: null', 'Plan change: t/a', null],
  ['sprint whose slug starts with s: null', 'Plan change: s-x/a', null],
  ['no task: null', 'Plan change: s/', null],
  ['title of no plan change: null', 'The plan is wrong', null],
  ['no title: null', null, null],
];
for (const [name, title, expected] of PLAN_CHANGE_TITLE_CASES) expectEqual(name, planChangeTask(title, 's'), expected);

// ## Contrast of the sprint dashboard fills
// GitHub draws a node's link in its own blue, #0969da. Each fill gives that
// blue and the node's text color a contrast of at least 4.5 to 1, the WCAG
// minimum for text, computed with the WCAG relative luminance.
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
  expectEqual(`${state} fill: link blue and text at 4.5 to 1 or more`, [contrast(fill, '#0969da') >= 4.5, contrast(fill, color) >= 4.5], [true, true]);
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

// ## Elapsed time written in hours and minutes
const ELAPSED_CASES = [
  ['zero', 0, '0 minutes'],
  ['one minute: singular', MINUTE, '1 minute'],
  ['119 seconds: whole minutes, one minute', 119000, '1 minute'],
  ['59 minutes: minutes alone', 59 * MINUTE, '59 minutes'],
  ['one hour: singular hour, zero minutes', 60 * MINUTE, '1 hour 0 minutes'],
  ['one hour one minute', 61 * MINUTE, '1 hour 1 minute'],
  ['3 hours 12 minutes', 192 * MINUTE, '3 hours 12 minutes'],
  ['more than a day: hours keep counting', 26 * 60 * MINUTE + 5 * MINUTE, '26 hours 5 minutes'],
];
for (const [name, ms, expected] of ELAPSED_CASES) expectEqual(name, elapsedText(ms), expected);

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
  const run = lines.findIndex((line) => /^ +run: \|$/.test(line));
  if (run < 0) return null;
  const block = blockAfter(lines, run);
  const indent = block[0].search(/\S/);
  return block.map((line) => line.slice(indent)).join('\n');
};
// Runs a step's script under the shell GitHub runs a step in, from the
// repository root, with RUNNER_TEMP holding files, a map from a path to its
// text. A file under bin/ is a command stub that comes first on PATH.
// Returns the step's exit status, what it printed, the outputs it set, and
// the files it left in the output folder.
function runStep(script, files, env = {}) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-step-'));
  const out = path.join(temp, 'sprint-out');
  fs.mkdirSync(out);
  fs.mkdirSync(path.join(temp, 'bin'));
  for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(temp, file), text, { mode: file.startsWith('bin/') ? 0o755 : 0o644 });
  fs.writeFileSync(path.join(temp, 'step.sh'), script);
  fs.writeFileSync(path.join(temp, 'outputs'), '');
  const ran = childProcess.spawnSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', path.join(temp, 'step.sh')], {
    cwd: path.join(__dirname, '..'), encoding: 'utf8',
    env: { ...process.env, PATH: `${path.join(temp, 'bin')}:${process.env.PATH}`, RUNNER_TEMP: temp, GITHUB_OUTPUT: path.join(temp, 'outputs'), ...env },
  });
  const left = Object.fromEntries(fs.readdirSync(out).sort().map((f) => [f, fs.readFileSync(path.join(out, f), 'utf8')]));
  const outputs = fs.readFileSync(path.join(temp, 'outputs'), 'utf8');
  fs.rmSync(temp, { recursive: true });
  return { status: ran.status, printed: ran.stdout, outputs, left };
}
// ## Halt files the session workflow writes from a session's output
// Each row: the session step's outcome, the session's result, its standard
// error, and the halt files the detection step writes, with their text.
const detectHalt = workflowStep('Detect a usage limit');
if (!detectHalt) {
  fail('session workflow halt detection step: found', 'no step of that name with a run script');
} else {
  const result = (fields) => JSON.stringify({ type: 'result', subtype: 'success', num_turns: 1, duration_ms: 1000, ...fields });
  const HALT_FILE_CASES = [
    ['usage limit in the result: usage-limit file alone', 'failure',
      result({ is_error: true, result: 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)' }), '',
      { 'usage-limit.txt': 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n' }],
    ['usage limit in standard error: usage-limit file alone', 'failure', '', 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n',
      { 'usage-limit.txt': 'You\'ve hit your 5-hour limit · resets 3:20pm (UTC)\n' }],
    ['failed sign-in: no file', 'failure', result({ is_error: true, api_error_status: 401, result: 'Failed to authenticate. API Error: 401' }), '', {}],
    ['successful session: no file', 'success', result({ is_error: false, result: 'Done.' }), '', {}],
  ];
  for (const [name, outcome, json, err, expected] of HALT_FILE_CASES) {
    expectEqual(name, runStep(detectHalt, { 'session.json': json, 'session.err': err }, { OUTCOME: outcome }).left, expected);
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
// stats file the record step leaves, or null for none.
const recordStats = workflowStep('Record the session\'s turns, duration, models, and effort');
if (!recordStats) {
  fail('session workflow stats step: found', 'no step of that name with a run script');
} else {
  const claudeResult = (fields) => JSON.stringify({ type: 'result', subtype: 'success', num_turns: 4, duration_ms: 9000, ...fields });
  const events = (count, start = 1000, lastReason = 'tool-calls') => Array.from({ length: count }, (_, i) => [
    JSON.stringify({ type: 'step_start', timestamp: start + i * 100 }),
    JSON.stringify({ type: 'step_finish', timestamp: start + i * 100 + 50, part: { reason: i === count - 1 ? lastReason : 'tool-calls' } }),
  ]).flat().join('\n');
  const STATS_CASES = [
    ['Claude Code result: its models, the effort passed', 'claude', { 'session.json': claudeResult({ modelUsage: { 'claude-sonnet-5-5': {}, 'claude-haiku-5-5': {} } }) }, '80',
      { subtype: 'success', num_turns: 4, duration_ms: 9000, models: ['claude-haiku-5-5', 'claude-sonnet-5-5'], effort: 'high' }],
    ['Claude Code result with no model usage: no models', 'claude', { 'session.json': claudeResult({}) }, '80',
      { subtype: 'success', num_turns: 4, duration_ms: 9000, models: [], effort: 'high' }],
    ['no Claude Code result: no stats', 'claude', {}, '80', null],
    ['opencode steps under the cap: count, first to last time', 'opencode', { 'session.jsonl': events(3) }, '80',
      { subtype: 'success', num_turns: 3, duration_ms: 250, models: ['deepinfra/m'], effort: 'high' }],
    ['opencode steps at the cap: stopped at the cap', 'opencode', { 'session.jsonl': events(2) }, '2',
      { subtype: 'error_max_turns', num_turns: 2, duration_ms: 150, models: ['deepinfra/m'], effort: 'high' }],
    ['opencode steps at the cap, the last one ending on stop: not stopped at the cap', 'opencode', { 'session.jsonl': events(2, 1000, 'stop') }, '2',
      { subtype: 'success', num_turns: 2, duration_ms: 150, models: ['deepinfra/m'], effort: 'high' }],
    ['opencode steps with a line that is not JSON: that line skipped', 'opencode', { 'session.jsonl': `not json\n${events(3)}\nnot json` }, '80',
      { subtype: 'success', num_turns: 3, duration_ms: 250, models: ['deepinfra/m'], effort: 'high' }],
    ['opencode output empty: no steps, no time', 'opencode', { 'session.jsonl': '' }, '80',
      { subtype: 'success', num_turns: 0, duration_ms: 0, models: ['deepinfra/m'], effort: 'high' }],
    ['no opencode output: no stats', 'opencode', {}, '80', null],
  ];
  for (const [name, agent, files, maxTurns, expected] of STATS_CASES) {
    const { left } = runStep(recordStats, files, { AGENT: agent, MAX_TURNS: maxTurns, PROVIDER: 'deepinfra', LLM: 'm', EFFORT: 'high' });
    expectEqual(name, left['session-stats.json'] ? JSON.parse(left['session-stats.json']) : null, expected);
  }
}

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

// ## Published output the publish step sets
// Each row: the session's mode, the files in its output folder, whether
// `gh pr merge` fails, and the outputs the step sets. git and gh are stubs:
// every git command passes, and gh prints an address.
const publishStep = workflowStep('Publish the session\'s work');
if (!publishStep) {
  fail('session workflow publish step: found', 'no step of that name with a run script');
} else {
  const ghStub = (mergeFails) => `#!/bin/sh\ncase "$1 $2" in "pr merge") exit ${mergeFails ? 1 : 0} ;; *) echo https://github.com/o/r/pull/7 ;; esac\n`;
  const PUBLISHED_CASES = [
    ['run with a pull request: published', 'run', ['work.bundle', 'pull-request.md'], false, 'published=true\n'],
    ['run whose auto-merge call fails after the pull request opens: published', 'run', ['work.bundle', 'pull-request.md'], true, 'published=true\n'],
    ['retry with a commit: published', 'retry', ['work.bundle'], false, 'published=true\n'],
    ['run with commits and no pull request text: not published', 'run', ['work.bundle'], false, ''],
    ['retry with no commit: not published', 'retry', [], false, ''],
    ['run that wrote a plan change and no commit: published', 'run', ['plan-change.md'], false, 'published=true\n'],
  ];
  for (const [name, mode, outFiles, mergeFails, expected] of PUBLISHED_CASES) {
    const files = {
      'bin/git': '#!/bin/sh\n[ "$1" = rev-parse ] && echo abc123\nexit 0\n',
      'bin/gh': ghStub(mergeFails),
      // The controller's --plan-change command would post to GitHub.
      'bin/node': `#!/bin/sh\n[ "$2" = --plan-change ] && exit 0\nexec "${process.execPath}" "$@"\n`,
      ...Object.fromEntries(outFiles.map((f) => [`sprint-out/${f}`, f === 'pull-request.md' ? 'Title\n\nBody.\n' : ''])),
    };
    const env = { MODE: mode, BRANCH: A1, SPRINT: 's', TASK: 'a', PLAN_VERSION: '1', START: 'abc123', MAX_TURNS: '80', GH_TOKEN: 'unused', GITHUB_REPOSITORY: 'o/r' };
    expectEqual(name, runStep(publishStep, files, env).outputs, expected);
  }
}

// ## Plan-change issues the session workflow opens
// The controller titles each one, so the dashboard reads its task back.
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
// Each agent's run step reads its own key alone, and no other step of the
// session job reads a secret.
const sessionJob = session.slice(session.indexOf('\n  session:\n'), session.indexOf('\n  publish:\n'));
const envKeys = (name) => {
  const lines = stepLines(name);
  const env = lines.findIndex((line) => line.trim() === 'env:');
  return env < 0 ? [] : blockAfter(lines, env).map((line) => line.trim().split(':')[0]);
};
expectEqual('Claude Code run step: its own key alone', envKeys('Run the session on Claude Code'), ['CLAUDE_CODE_OAUTH_TOKEN']);
expectEqual('opencode run step: its own key alone', envKeys('Run the session on opencode'), ['DEEPINFRA_API_KEY']);
expectEqual('session job: secrets read in the two run steps alone', sessionJob.match(/secrets\.\w+/g),
  ['secrets.CLAUDE_CODE_OAUTH_TOKEN', 'secrets.DEEPINFRA_API_KEY']);

// ## Agents the session workflow runs
const prepareStep = workflowStep('Prepare the branch and the commit author') || '';
expectEqual('agents of the agent table', AGENTS, ['claude', 'opencode']);
expectEqual('agent table: one row for each agent and kind of work', new Set(AGENT_TABLE.map((row) => `${row.agent} ${row.work}`)).size, AGENT_TABLE.length);
const unknownAgent = runStep(prepareStep, {}, { MODE: 'run', AGENT: 'other', GITHUB_ENV: '/dev/null' });
expectEqual('prepare step: unknown agent fails the run', [unknownAgent.status, unknownAgent.printed], [2, '']);

// ## Agent table lines the session workflow reads
// Each row: a mode, an agent, the command's exit status, and the lines it
// prints.
const AGENT_TABLE_CASES = [
  ['run on Claude Code: opus at medium effort', 'run', 'claude', 0, 'LLM=opus\nPROVIDER=anthropic\nEFFORT=medium\n'],
  ['retry on Claude Code: opus at medium effort', 'retry', 'claude', 0, 'LLM=opus\nPROVIDER=anthropic\nEFFORT=medium\n'],
  ['replan on Claude Code: opus at high effort', 'replan', 'claude', 0, 'LLM=opus\nPROVIDER=anthropic\nEFFORT=high\n'],
  ['conflict on opencode: the DeepInfra model at high effort', 'conflict', 'opencode', 0, 'LLM=deepseek-ai/DeepSeek-V4.1-Flash-1017\nPROVIDER=deepinfra\nEFFORT=high\n'],
  ['replan on opencode: no row, nothing printed', 'replan', 'opencode', 2, ''],
  ['unknown agent: no row, nothing printed', 'run', 'other', 2, ''],
  ['unknown mode: no row, nothing printed', 'fix', 'claude', 2, ''],
];
for (const [name, mode, agent, status, printed] of AGENT_TABLE_CASES) {
  const ran = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'sprint-controller.js'), '--agent-table', mode, agent], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  expectEqual(name, [ran.status, ran.stdout], [status, printed]);
}
expectEqual('prepare step: reads the agent table into the environment of the later steps',
  prepareStep.includes('node scripts/sprint-controller.js --agent-table "$MODE" "$AGENT" >> "$GITHUB_ENV"'), true);
expectEqual('Claude Code run step: passes the model and the effort', (workflowStep('Run the session on Claude Code') || '').includes('--model "$LLM" --effort "$EFFORT"'), true);

// ## opencode setup of a sprint session
// The checkout holds the guard plugin and the provider definitions; the
// install step writes a sprint session's own choices alone. Each row: what
// opencode's plugin list prints, and the install step's exit status.
const ROOT = path.join(__dirname, '..');
const installOpencode = workflowStep('Install opencode');
if (!installOpencode) {
  fail('session workflow install step: found', 'no step of that name with a run script');
} else {
  const GUARD_CASES = [
    ['plugin listed under its id: step passes', 'ID  VERSION  SOURCE\nsecret-command-guard  local  /w/.opencode/plugins/secret-command-guard.ts\n', 0],
    ['plugin file listed with no id: step fails', 'ID  VERSION  SOURCE\n-  local  /w/.opencode/plugins/secret-command-guard.ts\n', 1],
    ['no plugin listed: step fails', 'No plugins found\n', 1],
  ];
  for (const [name, list, expected] of GUARD_CASES) {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-home-'));
    const { status } = runStep(installOpencode, { 'bin/npm': '#!/bin/bash\n', 'bin/sleep': '#!/bin/bash\n', 'bin/opencode': '#!/bin/bash\ncat "$RUNNER_TEMP/list.txt"\n', 'list.txt': list },
      { HOME: home, MAX_TURNS: '80', PROVIDER: 'deepinfra', LLM: 'm', EFFORT: 'high' });
    expectEqual(name, status, expected);
    expectEqual(`${name}; the runner's configuration holds the step limit and the effort alone`,
      JSON.parse(fs.readFileSync(path.join(home, '.config', 'opencode', 'opencode.json'), 'utf8')),
      { providers: { deepinfra: { models: { m: { body: { reasoning_effort: 'high' } } } } }, agents: { build: { steps: 80 } } });
    fs.rmSync(home, { recursive: true });
  }
}
const guardPlugin = fs.readFileSync(path.join(ROOT, '.opencode', 'plugins', 'secret-command-guard.ts'), 'utf8');
expectEqual('guard plugin: runs the guard script in its claude-code form',
  guardPlugin.includes('new URL("../../scripts/secret-command-guard.sh", import.meta.url)') && guardPlugin.includes('spawnSync(GUARD, ["claude-code"]'), true);
const opencodeConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'opencode.json'), 'utf8'));
expectEqual('checkout configuration: provider definitions alone, no model selected', Object.keys(opencodeConfig), ['providers']);
expectEqual('agent table rows for opencode: each a model the checkout configuration defines under its provider',
  AGENT_TABLE.filter((row) => row.agent === 'opencode').map((row) => Object.keys(opencodeConfig.providers[row.provider]?.models || {}).includes(row.llm)), [true]);
expectEqual('opencode run step: selects that model', (workflowStep('Run the session on opencode') || '').includes('--model "$PROVIDER/$LLM"'), true);

// ## Paths a sprint session cannot publish
// Each agent's configuration in the repository holds the settings of every
// later session.
const protectedList = /PROTECTED=\(([^)]*)\)/.exec(publishStep || '');
const protectedPaths = protectedList ? protectedList[1].trim().split(/\s+/) : [];
for (const p of ['.claude/', '.agents/', '.agent/', 'opencode.json', 'opencode.jsonc', '.opencode/']) {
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
  expectEqual('complete: no issue opened', gh.calls.filter(([m, p]) => m === 'POST' && p === 'issues'), []);

  const rejecting = fakeGitHub();
  rejecting.put = async () => { throw new Error('rejected'); };
  console.log = () => {};
  console.error = () => {};
  const failedCount = await act(rejecting, { slug: 's', issue: 9 }, [
    { kind: 'update', number: 7 },
    { kind: 'delete-branch', branch: B1 },
  ]);
  console.log = log;
  console.error = error;
  const closeFails = fakeGitHub();
  closeFails.patch = async () => { throw new Error('rejected'); };
  console.log = () => {};
  console.error = () => {};
  const closeFailures = await act(closeFails, { slug: 's', issue: 9 }, [
    { kind: 'close', number: 7, branch: A1, comment: 'c' },
    { kind: 'dispatch', mode: 'run', task: 'a', agent: 'claude', planVersion: 1, branch: A1 },
    { kind: 'dispatch', mode: 'run', task: 'b', agent: 'opencode', planVersion: 1, branch: B1 },
  ]);
  console.log = log;
  console.error = error;
  expectEqual('failed close: the dispatch on its branch skipped, the other dispatch runs',
    [closeFailures, closeFails.calls.filter(([, p]) => p.endsWith('/dispatches')).map(([, , b]) => b.inputs.branch)], [2, [B1]]);
  expectEqual('rejected action: counted, and the next action still runs',
    [failedCount, rejecting.calls.map(([m, p]) => `${m} ${p}`)], [1, [`DELETE git/refs/heads/${B1}`]]);

  // ## Sprint dashboard issue written
  // Each row: whether the sprint-dashboard label exists, the actions, the
  // calls that write the dashboard, and the count of failed actions. GitHub
  // numbers a new issue 9.
  const DASHBOARD_ACT_CASES = [
    ['open, label exists: label read, issue opened', true, [{ kind: 'open-dashboard', body: 'b', closed: false }],
      ['GET labels/sprint-dashboard', 'POST issues Sprint: s sprint-dashboard'], 0],
    ['open, no label: action fails, no issue opened', false, [{ kind: 'open-dashboard', body: 'b', closed: false }],
      ['GET labels/sprint-dashboard'], 1],
    ['open closed, then complete: the label added to the issue just opened', true,
      [{ kind: 'open-dashboard', body: 'b', closed: true }, { kind: 'complete', minor: false, since: 'abc123' }],
      ['GET labels/sprint-dashboard', 'POST issues Sprint: s sprint-dashboard', 'PATCH issues/9 closed', 'POST actions/workflows/bump-version.yml/dispatches', 'POST issues/9/labels sprint-complete'], 0],
    ['patch to closed: one write', true, [{ kind: 'patch-dashboard', number: 9, body: 'b', state: 'closed' }], ['PATCH issues/9 closed'], 0],
  ];
  const lastPass = fakeGitHub();
  lastPass.patch = async () => { throw new Error('rejected'); };
  console.log = () => {};
  console.error = () => {};
  const lastPassFailures = await act(lastPass, { slug: 's', issue: 9 }, [
    { kind: 'patch-dashboard', number: 9, body: 'b', state: 'closed' },
    { kind: 'complete', minor: false, since: 'abc123' },
  ]);
  console.log = log;
  console.error = error;
  expectEqual('failed dashboard close: no sprint-complete label and no bump in this pass',
    [lastPassFailures, lastPass.calls.filter(([m]) => m === 'POST').length], [2, 0]);

  for (const [name, labelExists, actions, expected, failuresExpected] of DASHBOARD_ACT_CASES) {
    const dashGh = fakeGitHub({ issues: { number: 9 } });
    const get = dashGh.get;
    dashGh.get = async (p, body) => {
      if (!labelExists && p.startsWith('labels/')) {
        dashGh.calls.push(['GET', p]);
        throw new Error('404');
      }
      return get(p, body);
    };
    console.log = () => {};
    console.error = () => {};
    const failed = await act(dashGh, { slug: 's', issue: null }, actions);
    console.log = log;
    console.error = error;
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
  // halts read. The sprint started at T.
  const labelEvent = (event, login, minute, name = 'sprint-halt') => ({ event, label: { name }, actor: { login }, created_at: new Date(T + minute * MINUTE).toISOString() });
  const issueComment = (login, body, minute) => ({ user: { login }, body, created_at: new Date(T + minute * MINUTE).toISOString() });
  const events = 'issues/4/events?per_page=100&page=1';
  const comments = 'issues/4/comments?per_page=100&page=1';
  const atMinute = (minute) => T + minute * MINUTE;
  const HALTS_CASES = [
    ['not halted, two halts ended, one by the sprint App: budget from the last end, one resume',
      ['sprint-dashboard'], [labelEvent('labeled', 'sprints[bot]', 10), labelEvent('unlabeled', 'sprints[bot]', 20), labelEvent('labeled', 'person', 30), labelEvent('unlabeled', 'person', 40)], [],
      { halt: null, budgetStart: atMinute(40), resumes: 1 }],
    ['label removed before the sprint started: not counted', ['sprint-dashboard'], [labelEvent('unlabeled', 'sprints[bot]', -5)], [], { halt: null, budgetStart: T, resumes: 0 }],
    ['another label added and removed: no halt', ['sprint-dashboard'], [labelEvent('labeled', 'person', 10, 'minor'), labelEvent('unlabeled', 'person', 20, 'minor')], [],
      { halt: null, budgetStart: T, resumes: 0 }],
    ['halted by the sprint App: the comments since the halt began, each marked by its account',
      ['sprint-dashboard', 'sprint-halt'], [labelEvent('labeled', 'sprints[bot]', 10), labelEvent('unlabeled', 'sprints[bot]', 20), labelEvent('labeled', 'sprints[bot]', 30)],
      [issueComment('sprints[bot]', 'Old.', 10), issueComment('sprints[bot]', 'Cause.', 30), issueComment('person', 'Wait.', 31)],
      { halt: { at: atMinute(30), app: true, comments: [{ app: true, body: 'Cause.', created: atMinute(30) }, { app: false, body: 'Wait.', created: atMinute(31) }] }, budgetStart: atMinute(20), resumes: 1 }],
    ['halted by a person: a person\'s halt, no comments read', ['sprint-dashboard', 'sprint-halt'], [labelEvent('labeled', 'person', 10)], [issueComment('sprints[bot]', 'Cause.', 10)],
      { halt: { at: atMinute(10), app: false, comments: [] }, budgetStart: T, resumes: 0 }],
    ['label whose last labeled event read comes before the last removal: a person\'s halt, no comments read',
      ['sprint-dashboard', 'sprint-halt'], [labelEvent('labeled', 'sprints[bot]', 10), labelEvent('unlabeled', 'sprints[bot]', 20)], [issueComment('sprints[bot]', 'Cause.', 10)],
      { halt: { at: Infinity, app: false, comments: [] }, budgetStart: atMinute(20), resumes: 1 }],
    ['label with no labeled event read: a person\'s halt', ['sprint-dashboard', 'sprint-halt'], [], [], { halt: { at: Infinity, app: false, comments: [] }, budgetStart: T, resumes: 0 }],
  ];
  for (const [name, labels, eventsNow, commentsNow, expected] of HALTS_CASES) {
    const haltsGh = fakeGitHub({ [events]: eventsNow, [comments]: commentsNow });
    expectEqual(name, await readHalts(haltsGh, { number: 4, labels }, T, 'sprints'), expected);
  }
  const noDashboard = fakeGitHub();
  expectEqual('no sprint dashboard: no halt, budget from the start, nothing read', [await readHalts(noDashboard, null, T, 'sprints'), noDashboard.calls.length],
    [{ halt: null, budgetStart: T, resumes: 0 }, 0]);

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

  // ## Session runs read with their outcomes
  const runAt = (id, title, status, conclusion, createdAt) => ({ id, display_title: title, status, conclusion, created_at: createdAt, html_url: `https://github.com/o/r/actions/runs/${id}` });
  const runsPage = 'actions/workflows/sprint-session.yml/runs?created=%3E%3D2026-12-07T14%3A00%3A00.000Z&per_page=100&page=1';
  const runsGh = fakeGitHub({
    [runsPage]: {
      workflow_runs: [
        runAt(1, 'sprint s run a v1', 'completed', 'success', '2026-12-07T14:30:00Z'),
        runAt(2, 'sprint s run b v1 opencode', 'completed', 'failure', '2026-12-07T14:31:00Z'),
        runAt(3, 'sprint s replan - v2', 'completed', 'cancelled', '2026-12-07T14:32:00Z'),
        runAt(4, 'sprint s run c v1', 'in_progress', null, '2026-12-07T14:33:00Z'),
        runAt(6, 'sprint t run a v1', 'completed', 'success', '2026-12-07T14:34:00Z'),
      ],
    },
  });
  const readRuns = await sessionRuns(runsGh, 's', T);
  expectEqual('session runs: published from the run\'s success alone; other sprint dropped',
    readRuns.map((r) => [r.task, r.mode, r.agent, r.active, r.published, r.url]),
    [['a', 'run', 'claude', false, true, 'https://github.com/o/r/actions/runs/1'], ['b', 'run', 'opencode', false, false, 'https://github.com/o/r/actions/runs/2'],
      ['-', 'replan', 'claude', false, false, 'https://github.com/o/r/actions/runs/3'], ['c', 'run', 'claude', true, false, 'https://github.com/o/r/actions/runs/4']]);

  // ## No-change results read from the plan pull request
  const comment = (login, body, createdAt = '2026-12-07T15:00:00Z') => ({ user: { login }, body, created_at: createdAt });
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
    fs.writeFileSync(path.join(base, 'sprint.md'), '---\nplan_version: 1\n---\n');
    fs.writeFileSync(path.join(base, 'tasks', 'a.md'), '---\nid: a\n---\n');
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
    commitOn('main', null, ['one']);
    commitOn('add-two', 'main', ['two']);
    commitOn('add-both', 'main', ['two', 'three']);
    commitOn('no-sprint', 'main', []);
    commitOn('plan-pull', 'main', ['four'], 'plan: four (#5)');
    process.chdir(dir);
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
    // ## No-change results posted
    // Each row: the sprint, the task, the plan version, the session's mode,
    // the files in its output folder, and the comment posted, nothing, or the
    // error. plan-pull is checked out, so the sprint four plan commit names #5
    // and the sprint one plan commit names none.
    git('checkout', '-q', 'plan-pull');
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
