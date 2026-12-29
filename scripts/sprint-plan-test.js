#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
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

const { checkSprint, branchPrefixes, taskBranch, readTaskBranch, replanBranch, readReplanBranch, retroBranch, isRetroBranch, holdsLog } = require('./sprint-plan.js');

const SCRIPT = path.join(__dirname, 'sprint-plan.js');
const PREFIXES = ['feature', 'fix', 'chore', 'refactor', 'plan', 'docs'];
let failures = 0;

function fail(name, detail) {
  failures++;
  console.error(`FAIL ${name}\n  ${detail}`);
}

function expectEqualPlain(name, got, expected) {
  if (JSON.stringify(got) !== JSON.stringify(expected)) fail(name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
}

// Dependency graphs worked by hand: task `a` alone, task `b` depending on
// task `a`, tasks `a` and `b` with no dependency, and task `c` depending on
// tasks `a` and `b`.
const GRAPH_A = 'flowchart TD\n  t_a["a"]';
const GRAPH_AB = 'flowchart TD\n  t_a["a"]\n  t_b["b"]\n  t_a --> t_b';
const GRAPH_A_B = 'flowchart TD\n  t_a["a"]\n  t_b["b"]';
const GRAPH_AB_C = 'flowchart TD\n  t_a["a"]\n  t_b["b"]\n  t_c["c"]\n  t_a --> t_c\n  t_b --> t_c';

function sprint(version = 1, graph = GRAPH_A) {
  return `---\nplan_version: ${version}\n---\n# Sprint\n\n## Dependency graph\n\n\`\`\`mermaid\n${graph}\n\`\`\`\n\n## Simplicity\n\n1. Size: smaller.\n`;
}

const goalBody = (goal) => `## Goal\n\n${goal}\n\n## Acceptance tests\n\n- The suite passes.\n`;

function task(id, fields = {}, body = goalBody('Do one thing.')) {
  const f = { id, branch_prefix: 'feature', plan_version: 1, ...fields };
  const front = Object.entries(f)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : v}`)
    .join('\n');
  return `---\n${front}\n---\n${body}`;
}

function folder(entries) {
  return new Map(Object.entries(entries));
}

const oneTask = (fields, body) => ({ 'sprint.md': sprint(), 'tasks/a.md': task('a', fields, body) });
const ONE_TASK = oneTask();
const sprintWith = (line) => sprint().replace('plan_version: 1', `plan_version: 1\n${line}`);
// A sprint log, with a heading of the plan's own name under it.
const LOG = '# Sprint Log\n\n## Simplicity\n\nA log line.\n';
// A task body that differs from task()'s own, to change a task file.
const OTHER_BODY = goalBody('Do one other thing.');

// ## Validity of a sprint folder
// Each row: the folder at HEAD, the folder at the merge base (null for a new
// sprint), and a fragment of each expected error. An empty list means valid.
const CASES = [
  ['new sprint with one task at version 1: valid', ONE_TASK, null, []],
  ['dependency on an existing task: valid',
    { 'sprint.md': sprint(1, GRAPH_AB), 'tasks/a.md': task('a'), 'tasks/b.md': task('b', { depends_on: ['a'] }) }, null, []],
  ['task with two dependencies, graph with an arrow from each: valid',
    { 'sprint.md': sprint(1, GRAPH_AB_C), 'tasks/a.md': task('a'), 'tasks/b.md': task('b'), 'tasks/c.md': task('c', { depends_on: ['b', 'a'] }) }, null, []],
  ['CRLF line ends: valid', { 'sprint.md': sprint().replace(/\n/g, '\r\n'), 'tasks/a.md': task('a').replace(/\n/g, '\r\n') }, null, []],
  ['no sprint.md: missing sprint file', { 'tasks/a.md': task('a') }, null, ['no sprint.md']],
  ['no task file: no task error', { 'sprint.md': sprint() }, null, ['no task file']],
  ['no Dependency graph section: error printing the expected block',
    { 'sprint.md': '---\nplan_version: 1\n---\n## Simplicity\n', 'tasks/a.md': task('a') }, null, [`Write this block under it:\n\`\`\`mermaid\n${GRAPH_A}\n\`\`\``]],
  ['graph missing a dependency arrow: error',
    { 'sprint.md': sprint(1, GRAPH_A_B), 'tasks/a.md': task('a'), 'tasks/b.md': task('b', { depends_on: ['a'] }) }, null, ['## Dependency graph section does not hold']],
  ['graph fenced with tildes: valid', { 'sprint.md': sprint().replace(/```/g, '~~~'), 'tasks/a.md': task('a') }, null, []],
  ['graph block with no mermaid tag: error', { 'sprint.md': sprint().replace('```mermaid', '```'), 'tasks/a.md': task('a') }, null, ['## Dependency graph section does not hold']],
  ['graph with trailing spaces and the block indented: valid',
    { 'sprint.md': sprint(1, GRAPH_A.replace('\n', '   \n')).replace(/```/g, '  ```'), 'tasks/a.md': task('a') }, null, []],
  ['task ids end and x-y, x-y depending on end: valid',
    { 'sprint.md': sprint(1, 'flowchart TD\n  t_end["end"]\n  t_x_y["x-y"]\n  t_end --> t_x_y'), 'tasks/end.md': task('end'), 'tasks/x-y.md': task('x-y', { depends_on: ['end'] }) }, null, []],
  ['sprint.md with no Simplicity section: error', { 'sprint.md': '---\nplan_version: 1\n---\n# Sprint\n', 'tasks/a.md': task('a') }, null, ['no ## Simplicity']],
  ['sprint.md with no front matter: error', { 'sprint.md': '# Sprint\n## Simplicity\n', 'tasks/a.md': task('a') }, null, ['sprint.md: no front matter']],
  ['front matter line without a colon: error', { 'sprint.md': sprint(), 'tasks/a.md': '---\nid a\n---\n' }, null, ['not "key: value"']],
  ['stray file in the folder: error', { ...ONE_TASK, 'notes.md': 'x' }, null, ['notes.md: not sprint.md']],
  ['id differs from the file name: error', { 'sprint.md': sprint(), 'tasks/a.md': task('b') }, null, ['id does not match']],
  ['file name not kebab-case: error', { 'sprint.md': sprint(), 'tasks/A_b.md': task('A_b') }, null, ['not a kebab-case id']],
  ['unknown branch prefix: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { branch_prefix: 'claude' }) }, null, ['branch_prefix is not one of']],
  ['missing branch prefix: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { branch_prefix: undefined }) }, null, ['branch_prefix']],
  ['misspelled depends_on key: unknown key error',
    { 'sprint.md': sprint(), 'tasks/a.md': task('a', { depend_on: ['b'] }), 'tasks/b.md': task('b', { depends_on: ['a'] }) }, null, ['unknown front matter key: depend_on']],
  ['depends_on written twice: repeated key error',
    { 'sprint.md': sprint(), 'tasks/a.md': '---\nid: a\nbranch_prefix: feature\ndepends_on: [b]\ndepends_on: []\nplan_version: 1\n---\n## Goal\n\nDo.\n\n## Acceptance tests\n\n- Passes.\n', 'tasks/b.md': task('b') },
    null, ['repeated front matter key: depends_on']],
  ['unknown key in sprint.md: error', { 'sprint.md': sprintWith('owner: x'), 'tasks/a.md': task('a') }, null, ['sprint.md: unknown front matter key: owner']],
  ['key named constructor: unknown key error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { constructor: 'x' }) }, null, ['unknown front matter key: constructor']],
  ['tilde fence inside a backtick fence: Acceptance tests still inside code',
    { 'sprint.md': sprint(), 'tasks/a.md': task('a', {}, '## Goal\n\nDo.\n```\n~~~\n## Acceptance tests\n\n- P.\n```\n') }, null, ['no - item under ## Acceptance tests']],
  ['plan_version written as a list: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { plan_version: [1] }) }, null, ['plan_version is a list']],
  ['plan branch prefix on a task: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { branch_prefix: 'plan' }) }, null, ['branch_prefix is not one of']],
  ['front matter closed by ----: no front matter', { 'sprint.md': sprint(), 'tasks/a.md': '---\nid: a\n----\n' }, null, ['no front matter']],
  ['Goal and Acceptance tests only inside a code fence: both missing',
    { 'sprint.md': sprint(), 'tasks/a.md': task('a', {}, '```\n## Goal\n\nDo.\n\n## Acceptance tests\n\n- Passes.\n```\n') }, null, ['no text under ## Goal', 'no - item under ## Acceptance tests']],
  ['depends_on not a list: error', { 'sprint.md': sprint(), 'tasks/a.md': task('a', { depends_on: 'b' }) }, null, ['depends_on is not a list']],
  ['claude_effort high: valid', { ...ONE_TASK, 'sprint.md': sprintWith('claude_effort: high') }, null, []],
  ['claude_effort none: error', { ...ONE_TASK, 'sprint.md': sprintWith('claude_effort: none') }, null, ['claude_effort is not one of low, medium, high, xhigh, max']],
  ['claude_effort with no value: error', { ...ONE_TASK, 'sprint.md': sprintWith('claude_effort:') }, null, ['claude_effort is not one of']],
  ['claude_effort in a task file: unknown key error', oneTask({ claude_effort: 'high' }), null, ['unknown front matter key: claude_effort']],
  ['agent claude: valid', oneTask({ agent: 'claude' }), null, []],
  ['agent opencode: valid', oneTask({ agent: 'opencode' }), null, []],
  ['agent with no row in the agent table: error', oneTask({ agent: 'deepseek' }), null, ['agent is not one of claude, opencode']],
  ['agent key with no value: error', oneTask({ agent: '' }), null, ['agent is not one of claude, opencode']],
  ['agent written as a list: error', oneTask({ agent: ['claude'] }), null, ['agent is a list']],
  ['task naming /simplify on claude: valid', oneTask({ agent: 'claude' }, goalBody('Run `/simplify` on the change.')), null, []],
  ['task naming /simplify on opencode: error', oneTask({ agent: 'opencode' }, goalBody('Run `/simplify` on the change.')), null, ['agent must be claude']],
  ['task naming /simplify at a sentence end with no agent: error', oneTask({}, goalBody('Run /simplify.')), null, ['agent must be claude']],
  ['task naming /simplify-data with no agent: valid', oneTask({}, goalBody('`/simplify-data` toggles the plugin.')), null, []],
  ['task naming a path through a simplify folder with no agent: valid', oneTask({}, goalBody('Edit lib/simplify/a.js and /simplify/b.js.')), null, []],
  ['replan changing a task\'s agent alone at the same version: error',
    oneTask({ agent: 'opencode' }), ONE_TASK, ['plan_version is 1, expected 2', 'must be 2']],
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
    { 'sprint.md': sprint(2, GRAPH_A_B), 'tasks/a.md': task('a'), 'tasks/b.md': task('b', { plan_version: 2 }, OTHER_BODY) },
    { 'sprint.md': sprint(1, GRAPH_A_B), 'tasks/a.md': task('a'), 'tasks/b.md': task('b') }, []],
  ['replan that removes a task and raises the version: valid',
    { 'sprint.md': sprint(2), 'tasks/a.md': task('a') },
    { 'sprint.md': sprint(1), 'tasks/a.md': task('a'), 'tasks/b.md': task('b') }, []],
  ['replan that keeps the sprint version: error',
    { 'sprint.md': sprint(1), 'tasks/a.md': task('a', {}, OTHER_BODY) },
    ONE_TASK, ['plan_version is 1, expected 2', 'must be 2']],
  ['replan that skips a version: error',
    { 'sprint.md': sprint(3), 'tasks/a.md': task('a', { plan_version: 3 }) },
    ONE_TASK, ['plan_version is 3, expected 2', 'must be 2']],
  ['replan adding a task at the old version: error',
    { 'sprint.md': sprint(2), 'tasks/a.md': task('a'), 'tasks/b.md': task('b') },
    ONE_TASK, ['tasks/b.md: added or changed, so plan_version must be 2']],
  ['replan changing a task file that holds area: unknown key error',
    { 'sprint.md': sprint(2), 'tasks/a.md': task('a', { plan_version: 2, area: 'x' }) },
    ONE_TASK, ['tasks/a.md: unknown front matter key: area']],
  ['unchanged folder: valid', ONE_TASK, ONE_TASK, []],
  ['log added below the plan at the same version: valid',
    { ...ONE_TASK, 'sprint.md': `${sprint()}\n${LOG}` }, ONE_TASK, []],
  ['log changed at the same version: valid',
    { ...ONE_TASK, 'sprint.md': `${sprint()}\n${LOG}More.\n` }, { ...ONE_TASK, 'sprint.md': `${sprint()}\n${LOG}` }, []],
  ['log added and the plan changed at the same version: error',
    { ...ONE_TASK, 'sprint.md': `${sprint().replace('smaller', 'larger')}\n${LOG}` }, ONE_TASK, ['plan_version is 1, expected 2']],
  ['log line inside a code fence: plan text, so the change needs a new version',
    { ...ONE_TASK, 'sprint.md': `${sprint()}\n\`\`\`\n${LOG}\`\`\`\n` }, ONE_TASK, ['plan_version is 1, expected 2']],
  ['log line inside a code fence above the plan sections: plan text, so the sections count',
    { 'sprint.md': sprint().replace('# Sprint\n', '# Sprint\n\n```\n# Sprint Log\n```\n'), 'tasks/a.md': task('a') }, null, []],
  ['log added with no blank line above it at the same version: valid',
    { ...ONE_TASK, 'sprint.md': `${sprint()}${LOG}` }, ONE_TASK, []],
  ['log added with two blank lines above it at the same version: valid',
    { ...ONE_TASK, 'sprint.md': `${sprint()}\n\n${LOG}` }, ONE_TASK, []],
  ['log line indented by three spaces at the same version: valid',
    { ...ONE_TASK, 'sprint.md': `${sprint()}\n   ${LOG}` }, ONE_TASK, []],
  ['task file changed to CRLF line ends alone at the same version: valid',
    { ...ONE_TASK, 'tasks/a.md': task('a').replace(/\n/g, '\r\n') }, ONE_TASK, []],
  ['task file with a blank line added at its end at the same version: valid',
    { ...ONE_TASK, 'tasks/a.md': `${task('a')}\n  \n` }, ONE_TASK, []],
  ['log added with CRLF line ends at the same version: valid',
    { ...ONE_TASK, 'sprint.md': `${sprint()}\n${LOG}`.replace(/\n/g, '\r\n') }, ONE_TASK, []],
  ['Simplicity only below the log line: error',
    { 'sprint.md': `---\nplan_version: 1\n---\n## Dependency graph\n\n\`\`\`mermaid\n${GRAPH_A}\n\`\`\`\n\n${LOG}`, 'tasks/a.md': task('a') }, null, ['no ## Simplicity']],
  ['other graph in the log: valid',
    { 'sprint.md': `${sprint()}\n${LOG}## Dependency graph\n\n\`\`\`mermaid\n${GRAPH_AB}\n\`\`\`\n`, 'tasks/a.md': task('a') }, null, []],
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
// ## Task branch names read back
// Each row: a branch name, the sprint's task ids, and the expected task id
// and plan version, or null for a branch that is not one of its tasks.
const BRANCH_CASES = [
  ['task branch: id and version', 'feature/s-a-v2', ['a'], { id: 'a', planVersion: 2 }],
  ['id with a hyphen: whole id', 'fix/s-two-words-v1', ['two-words'], { id: 'two-words', planVersion: 1 }],
  ['id ending in -v and digits: whole id', 'feature/s-b-v2-v3', ['b', 'b-v2'], { id: 'b-v2', planVersion: 3 }],
  ['other sprint: null', 'feature/t-a-v1', ['a'], null],
  ['unknown id: null', 'feature/s-z-v1', ['a'], null],
  ['replan branch: null', 'plan/s-v2', ['a'], null],
  ['no version: null', 'feature/s-a', ['a'], null],
];
for (const [name, branch, ids, expected] of BRANCH_CASES) {
  const got = readTaskBranch(branch, 's', new Set(ids));
  if (JSON.stringify(got) !== JSON.stringify(expected)) fail(name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
}
// ## Replan branch names read back
const REPLAN_CASES = [
  ['replan branch: version', 'plan/s-v3', 3],
  ['plan branch of a sprint whose slug starts with s-v: null', 'plan/s-visual-v1', null],
  ['task branch: null', 'feature/s-a-v1', null],
  ['written replan branch: reads back', replanBranch('s', 4), 4],
];
for (const [name, branch, expected] of REPLAN_CASES) expectEqualPlain(name, readReplanBranch(branch, 's'), expected);
expectEqualPlain('slug a.b, branch plan/aXb-v2: null', readReplanBranch('plan/aXb-v2', 'a.b'), null);
expectEqualPlain('slug a.b, branch plan/a.b-v2: version', readReplanBranch('plan/a.b-v2', 'a.b'), 2);

// ## Retrospective branch names
expectEqualPlain('sprint s: docs/s-sprint-log', retroBranch('s'), 'docs/s-sprint-log');
const RETRO_CASES = [
  ['written retrospective branch: true', retroBranch('a-b'), true],
  ['no slug: false', 'docs/-sprint-log', false],
  ['text after the name: false', 'docs/s-sprint-log-2', false],
  ['another prefix: false', 'feature/docs/s-sprint-log', false],
];
for (const [name, branch, expected] of RETRO_CASES) expectEqualPlain(name, isRetroBranch(branch), expected);

// ## A sprint.md that holds a sprint log
const LOG_CASES = [
  ['log line: holds a log', '# Plan\n\n# Sprint Log\n', true],
  ['log line inside a fence: no log', '# Plan\n\n```\n# Sprint Log\n```\n', false],
  ['no log line: no log', '# Plan\n\nText.\n', false],
  ['log line with CRLF line ends: holds a log', '# Plan\r\n\r\n# Sprint Log\r\n', true],
];
for (const [name, raw, expected] of LOG_CASES) expectEqualPlain(name, holdsLog(raw), expected);

const written = taskBranch('s', { id: 'a', branchPrefix: 'docs', planVersion: 4 });
if (JSON.stringify(readTaskBranch(written, 's', new Set(['a']))) !== '{"id":"a","planVersion":4}') fail('written task branch: reads back', written);

const agents = fs.readFileSync(path.join(__dirname, '..', 'AGENTS.md'), 'utf8');
const live = branchPrefixes(agents);
if (!live.includes('feature') || live.includes('claude')) fail('this repository\'s AGENTS.md: feature listed, claude not', JSON.stringify(live));

// ## Exit codes on a scratch repository
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprint-plan-test-'));
function git(...args) {
  childProcess.execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' });
}
function write(rel, text) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
}
function run(cwd, ...args) {
  return childProcess.spawnSync('node', [SCRIPT, ...args], { cwd, encoding: 'utf8' }).status;
}
function commitOn(branch, from, files, removed = []) {
  git('checkout', '-q', '-B', branch, from);
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  for (const rel of removed) git('rm', '-q', '-r', rel);
  git('add', '-A');
  git('commit', '-q', '-m', branch);
}

const S = 'docs/sprint-plans/s/';
try {
  git('init', '-q', '-b', 'main');
  write('AGENTS.md', '- **Prefixes,** `feature/` (x), `plan/` (y). Never `claude/`.\n');
  write('docs/sprint-plans/old.md', '# A historical plan\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'root');
  git('tag', 'root');
  commitOn('valid', 'main', { [`${S}sprint.md`]: sprint(), [`${S}tasks/a.md`]: task('a') });
  commitOn('invalid', 'main', { [`${S}sprint.md`]: sprint(), [`${S}tasks/a.md`]: task('a', { depends_on: ['z'] }) });
  commitOn('flat', 'main', { 'docs/sprint-plans/old.md': '# Edited\n', 'README.md': 'x\n' });
  commitOn('no-prefixes', 'main', { 'AGENTS.md': 'none\n', [`${S}sprint.md`]: sprint(), [`${S}tasks/a.md`]: task('a') });
  commitOn('stray-non-ascii', 'valid', { [`${S}notés.md`]: 'x\n' });
  // The sprint at version 1 becomes the merge base of the replan branches.
  git('branch', '-f', 'main', 'valid');
  commitOn('replan-ok', 'main', { [`${S}sprint.md`]: sprint(2), [`${S}tasks/a.md`]: task('a', { plan_version: 2 }) });
  commitOn('replan-bad', 'main', { [`${S}tasks/a.md`]: task('a', {}, OTHER_BODY) });
  commitOn('replan-none', 'main', { 'README.md': 'x\n' });
  commitOn('removed', 'main', {}, [S]);
  commitOn('broken-base', 'main', { [`${S}sprint.md`]: '---\n---\n## Simplicity\n' });
  commitOn('on-broken', 'broken-base', { [`${S}sprint.md`]: sprint(2), [`${S}tasks/a.md`]: task('a', { plan_version: 2 }) });
  // main moves after the replan branches start, so the merge base differs
  // from main's tip.
  commitOn('main', 'main', { [`${S}sprint.md`]: sprint(2), [`${S}tasks/a.md`]: task('a', { plan_version: 2 }, OTHER_BODY) });
  commitOn('numbered', 'main', { 'docs/sprint-plans/0945-n/sprint.md': sprint(), 'docs/sprint-plans/0945-n/tasks/a.md': task('a') });
  commitOn('bad-slug', 'main', { 'docs/sprint-plans/Bad.Slug/sprint.md': sprint(), 'docs/sprint-plans/Bad.Slug/tasks/a.md': task('a') });

  const EXIT_CASES = [
    ['valid new sprint folder: exit 0', dir, ['--range', 'main', 'valid'], 0],
    ['invalid sprint folder: exit 1', dir, ['--range', 'main', 'invalid'], 1],
    ['sprint folder name not kebab-case: exit 1', dir, ['--range', 'main', 'bad-slug'], 1],
    ['new folder 0945-n, pull request 945: exit 0', dir, ['--range', 'main', 'numbered', '945'], 0],
    ['new folder 0945-n, pull request 1945: exit 1', dir, ['--range', 'main', 'numbered', '1945'], 1],
    ['new folder with no number, pull request 945: exit 1', dir, ['--range', 'root', 'valid', '945'], 1],
    ['replan of a folder with no number, pull request 945: exit 0', dir, ['--range', 'main', 'replan-ok', '945'], 0],
    ['pull request number not an integer: exit 2', dir, ['--range', 'main', 'numbered', 'x'], 2],
    ['change outside any sprint folder: exit 0', dir, ['--range', 'main', 'flat'], 0],
    ['stray file with a non-ASCII name: exit 1', dir, ['--range', 'valid', 'stray-non-ascii'], 1],
    ['replan raising the version from the merge base while main moved on: exit 0', dir, ['--range', 'main', 'replan-ok'], 0],
    ['replan keeping the version: exit 1', dir, ['--range', 'main', 'replan-bad'], 1],
    ['replan keeping the version, run from a subfolder: exit 1', path.join(dir, 'docs'), ['--range', 'main', 'replan-bad'], 1],
    ['sprint folder removed: exit 0', dir, ['--range', 'main', 'removed'], 0],
    ['merge base with an unreadable sprint.md: exit 1', dir, ['--range', 'broken-base', 'on-broken'], 1],
    ['AGENTS.md with no prefixes: exit 2', dir, ['--range', 'main', 'no-prefixes'], 2],
    ['unknown revision: exit 2', dir, ['--range', 'main', 'nowhere'], 2],
    ['no arguments: exit 2', dir, [], 2],
    ['task branch at the task\'s plan version on main: exit 0', dir, ['--branch', 'feature/s-a-v2', 'main', 'main'], 0],
    ['task branch from an older plan version: exit 1', dir, ['--branch', 'feature/s-a-v1', 'main', 'main'], 1],
    ['branch of no task: exit 0', dir, ['--branch', 'feature/unrelated', 'main', 'main'], 0],
    ['--branch with no HEAD: exit 2', dir, ['--branch', 'feature/s-a-v2', 'main'], 2],
    // The sprint is at version 1 on valid, and at 2 on main and replan-ok.
    ['replan branch v2 raising version 1 to 2: exit 0', dir, ['--branch', 'plan/s-v2', 'valid', 'replan-ok'], 0],
    ['replan that leaves the sprint folder alone, --range: exit 0', dir, ['--range', 'valid', 'replan-none'], 0],
    ['replan branch v2 that leaves the sprint folder alone: exit 1', dir, ['--branch', 'plan/s-v2', 'valid', 'replan-none'], 1],
    ['replan branch v3 raising version 1 to 2: exit 1', dir, ['--branch', 'plan/s-v3', 'valid', 'replan-ok'], 1],
    ['replan branch v2 when the sprint on main is at 2: exit 1', dir, ['--branch', 'plan/s-v2', 'main', 'replan-ok'], 1],
    ['replan branch that removes the sprint folder: exit 1', dir, ['--branch', 'plan/s-v2', 'valid', 'removed'], 1],
    ['plan branch with no version: exit 0', dir, ['--branch', 'plan/s', 'valid', 'replan-none'], 0],
  ];
  for (const [name, cwd, args, expected] of EXIT_CASES) {
    const status = run(cwd, ...args);
    if (status !== expected) fail(name, `expected exit ${expected}, got ${status}`);
  }

  // ## Git calls from a subfolder
  const listFrom = (cwd) => childProcess.spawnSync('node', ['-e',
    `const p = require(${JSON.stringify(SCRIPT)}); process.stdout.write(p.git(['ls-tree', '-r', '--name-only', 'main', '--', p.ROOT]));`,
  ], { cwd, encoding: 'utf8' }).stdout;
  const fromRoot = listFrom(dir);
  if (!fromRoot) fail('first git call from the root, sprint plans folder at main: files listed', 'none');
  expectEqualPlain('first git call from a subfolder, sprint plans folder at main: the files listed from the root',
    listFrom(path.join(dir, 'docs')), fromRoot);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}

if (failures) {
  console.error(`${failures} case(s) failed`);
  process.exit(1);
}
console.log('sprint-plan self-test: all cases pass');
