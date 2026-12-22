#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for scripts/benchmark.js, the steps of the benchmark workflow
 * that read no network.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { BRANCH_SKILL_DIR, conventionsFiles, plan, planLines, sessionPrompt, salvageFindings, sessionsIn, figures, comparePrompt, diagnosisPrompt, explanation, findingsOf, findingsReadable, stepsNotFollowed, failingSuites, suiteCommands, averageText, modelName, sessionModel, RUNS_EACH, PART_BYTES } = require('./benchmark.js');
const { CannotRun } = require('./sprint-plan.js');
const { TURN_CAP, agentRow } = require('./sprint-controller.js');

let failures = 0;
function expectEqual(name, got, expected) {
  if (JSON.stringify(got) !== JSON.stringify(expected)) {
    failures += 1;
    console.log(`FAIL ${name}\n  expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
  }
}
// The function's result, or 'cannot run' when it stops on CannotRun.
const outcome = (fn) => {
  try {
    return fn();
  } catch (e) {
    if (e instanceof CannotRun) return 'cannot run';
    throw e;
  }
};

const coding = (agent) => agentRow('coding', agent);
// The model ID an opencode session reports: its provider, then its LLM.
const opencodeReported = `${coding('opencode').provider}/${coding('opencode').llm}`;
const session = (index, agent, effort = '', llm = coding(agent).llm, branch = '') => ({
  index, agent, llm, provider: coding(agent).provider, effort: effort || coding(agent).effort, subagent_effort: effort, skill_branch: branch,
});
// The sessions of one runs input, from the given index on.
const repeated = (first, ...args) => Array.from({ length: RUNS_EACH }, (_, i) => session(first + i, ...args));
const base = { SKILL: 'refactor', FILES: 'chrome-extension/app/model.js', RUNS_1: 'Claude Code, opus, high', RUNS_2: 'opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, max', COMPARE: 'opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214' };
const second = 1 + RUNS_EACH;
// The sessions of each runs input in base.
const baseClaude = repeated(1, 'claude', 'high', 'opus');
const baseOpencode = repeated(second, 'opencode', 'max', 'deepseek-ai/DeepSeek-V4.1-Flash-1214');

// ## Sessions a benchmark runs
// Each row: the inputs, and the sessions, or 'cannot run'.
const PLAN_CASES = [
  ['two runs inputs with efforts: each repeated, its sessions and their subagents at its effort', base, [...baseClaude, ...baseOpencode]],
  ['runs input with no effort: the agent table coding row effort, subagents at their default', { ...base, RUNS_1: 'claude, opus' },
    [...repeated(1, 'claude', '', 'opus'), ...baseOpencode]],
  ['agent in any case and spacing, an LLM the agent table does not hold: runs', { ...base, RUNS_1: '  CLAUDE   code ,claude-fable-5-2,medium', RUNS_2: 'OpenCode, deepseek-ai/DeepSeek-V4.1-Flash-1017' },
    [...repeated(1, 'claude', 'medium', 'claude-fable-5-2'), ...repeated(second, 'opencode', '', 'deepseek-ai/DeepSeek-V4.1-Flash-1017')]],
  ['agent with no space or an underscore, effort in capitals, LLM in capitals: agent and effort read, LLM as typed',
    { ...base, RUNS_1: 'ClaudeCode, Opus, HIGH', RUNS_2: 'Open_Code, X, Max' },
    [...repeated(1, 'claude', 'high', 'Opus'), ...repeated(second, 'opencode', 'max', 'X')]],
  ['agent with a hyphen: runs', { ...base, RUNS_1: 'claude-code, opus, high' }, [...baseClaude, ...baseOpencode]],
  ['two files: one plan', { ...base, FILES: ' chrome-extension/app/model.js  chrome-extension/app/bus.js ' }, [...baseClaude, ...baseOpencode]],
  ['skill with no SKILL.md: cannot run', { ...base, SKILL: 'no-such-skill' }, 'cannot run'],
  ['skill name with a path: cannot run', { ...base, SKILL: '../refactor' }, 'cannot run'],
  ['file that does not exist: cannot run', { ...base, FILES: 'no/such/file.js' }, 'cannot run'],
  ['file outside the repository: cannot run', { ...base, FILES: '../outside.js' }, 'cannot run'],
  ['no files: cannot run', { ...base, FILES: ' ' }, 'cannot run'],
  ['unknown agent: cannot run', { ...base, RUNS_2: 'other, opus' }, 'cannot run'],
  ['runs input with no LLM: cannot run', { ...base, RUNS_1: 'claude' }, 'cannot run'],
  ['runs input with an empty LLM: cannot run', { ...base, RUNS_1: 'claude, , high' }, 'cannot run'],
  ['LLM with a space: cannot run', { ...base, RUNS_1: 'claude, opus 5, high' }, 'cannot run'],
  ['runs input with four parts: cannot run', { ...base, RUNS_1: 'claude, opus, high, extra' }, 'cannot run'],
  ['unknown effort: cannot run', { ...base, RUNS_1: 'claude, opus, extreme' }, 'cannot run'],
  ['effort none, which Claude Code does not take: cannot run', { ...base, RUNS_1: 'claude, opus, none' }, 'cannot run'],
  ['empty runs input: cannot run', { ...base, RUNS_2: '' }, 'cannot run'],
  ['skill branch on the second runs input, with spaces around it: its sessions run that branch, trimmed', { ...base, SKILL_BRANCH_2: ' chore/thin ' },
    [...baseClaude, ...repeated(second, 'opencode', 'max', 'deepseek-ai/DeepSeek-V4.1-Flash-1214', 'chore/thin')]],
  ['skill branch with a space: cannot run', { ...base, SKILL_BRANCH_1: 'chore thin' }, 'cannot run'],
  ['skill branch with two dots: cannot run', { ...base, SKILL_BRANCH_1: 'chore/../main' }, 'cannot run'],
  ['planted faults on another file: cannot run', { ...base, PLANTED_FAULTS: 'true' }, 'cannot run'],
  ['planted faults on two files: cannot run', { ...base, FILES: 'chrome-extension/app/model.js chrome-extension/core/ladder.js', PLANTED_FAULTS: 'true' }, 'cannot run'],
  ['skill branch starting with a hyphen: cannot run', { ...base, SKILL_BRANCH_1: '-x' }, 'cannot run'],
];
for (const [name, env, expected] of PLAN_CASES) {
  const got = outcome(() => plan(env));
  expectEqual(name, got === 'cannot run' ? got : got.matrix, expected);
}

// ## The comparison a benchmark runs
// Each row: the compare input, and the comparison's agent, LLM, provider, and effort, or 'cannot run'.
const COMPARE_CASES = [
  ['opencode with no effort: the agent table coding row provider and effort', 'opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214',
    { agent: 'opencode', llm: 'deepseek-ai/DeepSeek-V4.1-Flash-1214', provider: coding('opencode').provider, effort: coding('opencode').effort }],
  ['Claude Code with an effort: that effort', 'Claude Code, opus, max', { agent: 'claude', llm: 'opus', provider: coding('claude').provider, effort: 'max' }],
  ['empty compare input: cannot run', '', 'cannot run'],
  ['unknown agent: cannot run', 'other, opus', 'cannot run'],
  ['compare input with no LLM: cannot run', 'opencode', 'cannot run'],
];
for (const [name, compare, expected] of COMPARE_CASES) {
  const got = outcome(() => plan({ ...base, COMPARE: compare }));
  expectEqual(name, got === 'cannot run' ? got : got.compare, expected);
}
expectEqual('plan lines: the trimmed skill, the turn cap, the comparison, then the sessions', planLines({ ...base, SKILL: ' refactor ' }).split('\n'),
  ['skill=refactor', `max_turns=${TURN_CAP}`, `compare=${JSON.stringify(plan(base).compare)}`, `suites=${JSON.stringify(suiteCommands())}`, `matrix=${JSON.stringify(plan(base).matrix)}`, '']);

// ## Test suites each session's changes run
const suiteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-suites-'));
// Each row: the tests workflow text, and the suite commands, or 'cannot run'.
const SUITE_CASES = [
  ['node steps among other steps: each node command, in order, the others left out',
    'steps:\n      - run: node scripts/build-sheets.js --check\n      - run: npm install -g x\n      - run: claude plugin validate --strict y\n      - run: node js/tests.js  \n',
    ['node scripts/build-sheets.js --check', 'node js/tests.js']],
  ['no node step: cannot run', 'steps:\n      - run: npm test\n', 'cannot run'],
  ['no workflow file: cannot run', null, 'cannot run'],
];
SUITE_CASES.forEach(([name, text, expected], i) => {
  const file = path.join(suiteDir, `tests-${i}.yml`);
  if (text !== null) fs.writeFileSync(file, text);
  expectEqual(name, outcome(() => suiteCommands(file)), expected);
});
fs.rmSync(suiteDir, { recursive: true });
expectEqual('suite commands of the repository tests workflow: the extension suite among them', suiteCommands().includes('node chrome-extension/tests.js'), true);
const ran = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'benchmark.js'), '--plan'], { encoding: 'utf8', env: { PATH: process.env.PATH, ...base, RUNS_1: 'nobody, opus' } });
expectEqual('plan command with an unknown agent: exit 2, nothing printed', [ran.status, ran.stdout], [2, '']);

// ## Session prompt
const prompt = sessionPrompt({ SKILL: 'refactor', FILES: 'a.js b.js' }, '/tmp/out');
expectEqual('session prompt: the skill, the files, and the output file filled in',
  [prompt.includes('read `.agents/skills/refactor/SKILL.md`'), prompt.includes('`a.js`, `b.js`'), prompt.includes('/tmp/out/output.md'), prompt.includes('{{')], [true, true, true, false]);

// A repository whose remote-tracking ref for branch chore/thin holds a commit
// of the given files.
const git = (cwd, ...args) => childProcess.spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' });
function fetchedRepository(files) {
  const source = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-branch-'));
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-session-'));
  git(source, 'init', '-q');
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true });
    fs.writeFileSync(path.join(source, file), text);
  }
  git(source, 'add', '.');
  git(source, 'commit', '-q', '-m', 'skill');
  git(target, 'init', '-q');
  git(target, 'fetch', '-q', source, '+HEAD:refs/remotes/origin/chore/thin');
  return { target, cleanup: () => [source, target].forEach((d) => fs.rmSync(d, { recursive: true })) };
}
const withSkill = fetchedRepository({ '.agents/skills/refactor/SKILL.md': 'branch skill', '.agents/skills/refactor/notes/a part.md': 'part', '.agents/skills/other/SKILL.md': 'other' });
fs.mkdirSync(path.join(withSkill.target, BRANCH_SKILL_DIR), { recursive: true });
fs.writeFileSync(path.join(withSkill.target, BRANCH_SKILL_DIR, 'stale.md'), 'stale');
const branchPrompt = sessionPrompt({ SKILL: 'refactor', FILES: 'a.js', SKILL_BRANCH: 'chore/thin' }, '/tmp/out', withSkill.target);
const copied = (file) => fs.existsSync(path.join(withSkill.target, BRANCH_SKILL_DIR, file)) && fs.readFileSync(path.join(withSkill.target, BRANCH_SKILL_DIR, file), 'utf8');
expectEqual('session prompt with a skill branch: names the copy, which holds the skill folder of the branch alone, a file name with a space included',
  [branchPrompt.includes(`read \`${BRANCH_SKILL_DIR}/SKILL.md\``), copied('SKILL.md'), copied('notes/a part.md'), copied('stale.md'), branchPrompt.includes('{{')], [true, 'branch skill', 'part', false, false]);
withSkill.cleanup();
const noSkill = fetchedRepository({ '.agents/skills/other/SKILL.md': 'other' });
expectEqual('session prompt with a skill branch that holds no SKILL.md for the skill: cannot run',
  outcome(() => sessionPrompt({ SKILL: 'refactor', FILES: 'a.js', SKILL_BRANCH: 'chore/thin' }, '/tmp/out', noSkill.target)), 'cannot run');
noSkill.cleanup();

// ## Findings a stopped session left
// Each row: the output file or null for none, the files under docs/private/,
// and the output file after the salvage, or null for none.
const SALVAGE_CASES = [
  ['output with no findings heading: the left findings lines on top, sorted by file, other lines and folders left out',
    'Commit abc\n', { 'b.md': 'x.js:1 one [B]\n', 'a.md': 'title\nx.js:2 two [A]\n', 'benchmark-skill/SKILL.md': 'y [A]\n' },
    '## Findings\n\nx.js:2 two [A]\nx.js:1 one [B]\n\nCommit abc\n'],
  ['no output file: one made with the findings', null, { 'a.md': 'x.js:2 two [A]\n' }, '## Findings\n\nx.js:2 two [A]\n\n'],
  ['output with a findings heading: unchanged', '## Findings\n\nNone.\n', { 'a.md': 'x.js:2 two [A]\n' }, '## Findings\n\nNone.\n'],
  ['no findings line left: no output file made', null, { 'a.md': 'title\n' }, null],
];
for (const [name, output, files, expected] of SALVAGE_CASES) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-salvage-'));
  const out = path.join(root, 'out');
  fs.mkdirSync(out);
  if (output !== null) fs.writeFileSync(path.join(out, 'output.md'), output);
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, 'docs', 'private', file)), { recursive: true });
    fs.writeFileSync(path.join(root, 'docs', 'private', file), text);
  }
  salvageFindings(out, root);
  const outputFile = path.join(out, 'output.md');
  expectEqual(name, fs.existsSync(outputFile) ? fs.readFileSync(outputFile, 'utf8') : null, expected);
  fs.rmSync(root, { recursive: true });
}

// ## Counts line in an output file
// Each row: the output file, and its counts.
const FINDINGS_CASES = [
  ['one counts line: its counts', 'text\nFindings: A 5, B 1\n', { a: 5, b: 1 }],
  ['two counts lines: the last', 'Findings: A 1, B 0\nmore\nFindings: A 8, B 2', { a: 8, b: 2 }],
  ['counts inside a sentence: none', 'The run made Findings: A 5, B 1 today.', { a: null, b: null }],
  ['no output file: none', null, { a: null, b: null }],
  ['a failed line beside a counts line: none', 'Failed: src/c.js, find subagent not run\nFindings: A 0, B 0\n', { a: null, b: null }],
  ['a test summary line "Failed: 0" beside a counts line: its counts', 'Passed: 9\nFailed: 0\nFindings: A 1, B 0\n', { a: 1, b: 0 }],
];
for (const [name, output, expected] of FINDINGS_CASES) expectEqual(name, findingsOf(output), expected);

// ## Steps a session did not follow
// Each row: the output file, and its steps-not-followed lines.
const STEPS_CASES = [
  ['section holding None. before the next heading: no step', '## Findings\nNone.\n## Steps not followed\nNone.\n\n## Run\nFindings: A 0, B 0', []],
  ['section with two lines before the next heading: both, markers left out',
    '## Steps not followed\n\n- The orchestrator read the input file early.\n* The check ran once.\n\n## Run\n- not a step', ['The orchestrator read the input file early.', 'The check ran once.']],
  ['None with a list marker and no period, then a rule line: no step', '## Steps not followed\n- None\n\n---\n## Run', []],
  ['heading in title case with words after it: its lines', '## Steps Not Followed as written\n- Step 7 ran once.', ['Step 7 ran once.']],
  ['no section: unread', '## Findings\nNone.', null],
  ['empty section: unread', '## Steps not followed\n\n## Run', null],
  ['no output file: unread', null, null],
];
for (const [name, output, expected] of STEPS_CASES) expectEqual(name, stepsNotFollowed(output), expected);

// ## Suites that failed on a session's changes
// Each row: the suite record, and the failing suites.
const FAILING_CASES = [
  ['every suite exit 0: none', [{ suite: 'node a.js', exit: 0 }, { suite: 'node b.js', exit: 0 }], []],
  ['one exit 1 and one at its time limit: both, the second marked', [{ suite: 'node a.js', exit: 1 }, { suite: 'node b.js', exit: 0 }, { suite: 'node c.js', exit: 124 }],
    ['node a.js', 'node c.js (timed out)']],
  ['empty record: unread', [], null],
  ['no record: unread', null, null],
  ['entry with no exit status: unread', [{ suite: 'node a.js' }], null],
];
for (const [name, record, expected] of FAILING_CASES) expectEqual(name, failingSuites(record), expected);

// ## Display name of a model
// Each row: the model ID, and its display name.
const MODEL_NAME_CASES = [
  ['Claude ID with a minor version: family and version', 'claude-opus-5-5', 'Opus 5.5'],
  ['Claude ID with no minor version: family and major version', 'claude-opus-5', 'Opus 5'],
  ['Claude alias with no version: the family', 'opus', 'Opus'],
  ['Claude ID with a date: family and version, no date', 'claude-haiku-4-5-20251001', 'Haiku 4.5'],
  ['ID with a path: its last part, hyphens as spaces', 'deepseek-ai/DeepSeek-V4.1-Flash-1214', 'DeepSeek V4.1 Flash 1214'],
];
for (const [name, id, expected] of MODEL_NAME_CASES) expectEqual(name, modelName(id), expected);

// ## Model a session ran on
// Each row: the session stats, the session's runs input, and the display
// name.
const SESSION_MODEL_CASES = [
  ['recorded main model: its name, not a subagent model of the same family listed first',
    { models: ['claude-opus-4-1', 'claude-opus-5-5'], model: 'claude-opus-5-5' }, session(1, 'claude', 'high', 'opus'), 'Opus 5.5'],
  ['ID with the provider in front: the provider left out', { model: opencodeReported }, session(1, 'opencode'), modelName(coding('opencode').llm)],
  ['recorded model with a space: the runs input LLM', { model: 'claude opus' }, session(1, 'claude', 'high', 'opus'), 'Opus'],
  ['no recorded model: the runs input LLM', { models: ['claude-opus-5-5'] }, session(1, 'claude', 'high', 'opus'), 'Opus'],
];
for (const [name, stats, meta, expected] of SESSION_MODEL_CASES) expectEqual(name, sessionModel(stats, meta), expected);

// ## Average of one combination
// Each row: the sessions' values, the measure, and the cell.
const AVERAGE_CASES = [
  ['times of 9.5 and 10 minutes: average 9.75 halfway between steps, rounded down, 9.7 min', [570, 600], 'time', '9.7 min'],
  ['one time of 9.43 minutes: to the nearest tenth of a minute, 9.4 min', [566], 'time', '9.4 min'],
  ['three times under a minute: to the nearest second, 46 s', [40, 47, 52], 'time', '46 s'],
  ['costs of $1.53, $1.63, $1.33, $1.44, and $1.25: to the cent, $1.44', [1.53, 1.63, 1.33, 1.44, 1.25], 'cost', '$1.44'],
  ['costs under $1: to the cent, $0.17', [0.14, 0.14, 0.22], 'cost', '$0.17'],
  ['counts of 4, 6, 7, 8, and 4: to a tenth, 5.8', [4, 6, 7, 8, 4], 'count', '5.8'],
  ['one session unread: the others, and how many read', [3, null, 4], 'count', '3.5 (2 of 3 sessions read)'],
  ['no session read: unread', [null, undefined], 'count', 'unread'],
];
for (const [name, values, measure, expected] of AVERAGE_CASES) expectEqual(name, averageText(values, measure), expected);

// ## Figures and comparison prompt
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-test-'));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
write('session-2/meta.json', JSON.stringify(session(2, 'opencode')));
write('session-2/session-stats.json', JSON.stringify({ subtype: 'error_max_turns', num_turns: 120, duration_ms: 3000000, models: [opencodeReported], model: opencodeReported,
  input: 1000, output: 20, cache_read: 3000, cache_write: 0, cost: 0.14 }));
write('session-2/output.md', 'x'.repeat(PART_BYTES + 10));
write('session-1/meta.json', JSON.stringify(session(1, 'claude', 'high')));
write('session-1/session-stats.json', JSON.stringify({ subtype: 'success', num_turns: 17, duration_ms: 637773, models: ['claude-opus-5-5'], model: 'claude-opus-5-5',
  input: 154, output: 46312, cache_read: 7415405, cache_write: 511917, cost: 6.27 }));
write('session-1/output.md', 'Group A: 9\n## Steps not followed\nNone.\n## Run\nFindings: A 9, B 3');
write('session-4/meta.json', JSON.stringify(session(4, 'claude', 'high')));
write('session-4/session-stats.json', JSON.stringify({ subtype: 'success', num_turns: 20, duration_ms: 540000, models: ['claude-haiku-5-5', 'claude-opus-5-5'], model: 'claude-opus-5-5',
  input: 0, output: 0, cache_read: 0, cache_write: 0, cost: 5.5 }));
write('session-4/output.md', '## Steps not followed\n- The check ran once.\n## Run\nFindings: A 7, B 4');
write('session-4/suites.json', JSON.stringify([{ suite: 'node a.js', exit: 0 }, { suite: 'node b.js', exit: 1 }]));
write('session-1/suites.json', JSON.stringify([{ suite: 'node a.js', exit: 0 }]));
write('session-1/changes.diff', '+ a line');
write('comparison/figures.md', 'not a session');
const matrix = [session(1, 'claude', 'high'), session(2, 'opencode'), session(3, 'claude'), session(4, 'claude', 'high')];
const shown = (agent) => ({ model: modelName(coding(agent).llm), provider: coding(agent).providerName });
const claudeHigh = `Claude Code · Opus 5.5 (${shown('claude').provider}) · high`;
const opencodeRow = `opencode · ${shown('opencode').model} (${shown('opencode').provider}) · ${coding('opencode').effort}, subagents at default`;
const claudeDefault = `Claude Code · ${shown('claude').model} (${shown('claude').provider}) · ${coding('claude').effort}, subagents at default`;
const sessionRow = (index, name, llm, provider, effort, subagent, rest) => `| ${index} | ${name} | ${llm} | ${provider} | ${effort} | ${subagent} | main | ${rest} |`;
expectEqual('figures: one column per combination with its averages, then one row per planned session, a session with no upload unread, other folders left out',
  figures(sessionsIn(dir, matrix)).split('\n'), [
    '## Cost', '',
    `|  | ${claudeHigh} | ${opencodeRow} | ${claudeDefault} |`,
    '| --- | --- | --- | --- |',
    '| Time, average per session | 9.8 min | 50 min | unread |',
    '| Cost at list prices, average per session | $5.88 | $0.14 | unread |',
    '', '## Benefit', '',
    `|  | ${claudeHigh} | ${opencodeRow} | ${claudeDefault} |`,
    '| --- | --- | --- | --- |',
    '| Sessions that followed the skill | 1 of 2 | unread | unread |',
    '| Sessions with every suite passing | 1 of 2 | unread | unread |',
    '',
    'A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session\'s changes after the session ended.',
    '', '## Sessions', '',
    '| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    sessionRow(1, 'Claude Code', 'Opus 5.5', shown('claude').provider, 'high', 'high', '10.63 min | 17 | $6.27 | 9 / 3 | 512,071 | 46,312 | 7,415,405 | none | yes'),
    sessionRow(2, 'opencode', shown('opencode').model, shown('opencode').provider, coding('opencode').effort, 'default', '50 min | 120, stopped at the turn cap | $0.14 | unread | 1,000 | 20 | 3,000 | unread | unread'),
    sessionRow(3, 'Claude Code', shown('claude').model, shown('claude').provider, coding('claude').effort, 'default', 'unread | unread | unread | unread | unread | unread | unread | unread | unread'),
    sessionRow(4, 'Claude Code', 'Opus 5.5', shown('claude').provider, 'high', 'high', '9 min | 20 | $5.50 | 7 / 4 | 0 | 0 | 0 | node b.js | no: The check ran once.'),
    '',
  ]);
const compare = comparePrompt(sessionsIn(dir, matrix), ' refactor ');
const skillText = fs.readFileSync(path.join(__dirname, '..', '.agents', 'skills', 'refactor', 'SKILL.md'), 'utf8');
expectEqual('comparison prompt: instructions, the skill instructions, no figures, then each session in order, long output cut, missing parts marked',
  [compare.startsWith('Compare the sessions of one benchmark.'), compare.includes('## Skill instructions') && !compare.includes('## Figures'), compare.includes(skillText),
    compare.indexOf('## Session 1') < compare.indexOf('## Session 2'),
    compare.includes(`[Cut here: the first ${PART_BYTES} of ${PART_BYTES + 10} bytes.]`), compare.includes('```diff\n(none)\n```'), compare.includes('## Session 3')],
  [true, true, true, true, true, true, true]);
expectEqual('comparison prompt: each conventions file the skill names, once, before the sessions, with the rule for groups',
  [compare.split('## Conventions file docs/conventions/plans.md\n').length, compare.split('## Conventions file docs/conventions/reviews-and-issues.md\n').length,
    compare.includes('**Every caller works unchanged:**'), compare.lastIndexOf('## Conventions file') < compare.indexOf('## Session 1')],
  [2, 2, true, true]);
expectEqual('conventions files of a skill that names none: none', conventionsFiles('Read `AGENTS.md`.'), []);
expectEqual('conventions files of a skill that names a missing one: cannot run', outcome(() => conventionsFiles('Read `docs/conventions/no-such-file.md`.')), 'cannot run');
expectEqual('comparison prompt for a skill with no SKILL.md: cannot run', outcome(() => comparePrompt(sessionsIn(dir, matrix), 'no-such-skill')), 'cannot run');

const branchMatrix = [session(1, 'claude', 'high'), session(2, 'claude', 'high', coding('claude').llm, 'chore/thin')];
const noUploads = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-none-'));
const branchFigures = figures(sessionsIn(noUploads, branchMatrix)).split('\n');
fs.rmSync(noUploads, { recursive: true });
const claudeHighDefault = `Claude Code · ${shown('claude').model} (${shown('claude').provider}) · high`;
expectEqual('figures for one agent, LLM, and effort with and without a skill branch: two columns, the branch named',
  [branchFigures[2], branchFigures.filter((line) => /^\| [12] \|/.test(line)).map((line) => line.split(' | ')[6])],
  [`|  | ${claudeHighDefault} | ${claudeHighDefault} · skill from chore/thin |`, ['main', 'chore/thin']]);

expectEqual('sessions of an empty folder with no plan: cannot run', outcome(() => sessionsIn(fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-empty-')), [])), 'cannot run');
fs.rmSync(dir, { recursive: true });

// ## Findings lines the comparison reads
// Each row: the output file, and whether the comparison reads its findings.
const FINDINGS_READ_CASES = [
  ['findings heading with lines: read', '## Findings\n\n- a.js:1 x [A]\n\n## Run\n', true],
  ['no output file: unread', null, false],
  ['no findings heading: unread', 'The run failed.\nFindings: A 0, B 0', false],
  ['heading with more words: unread', '## Findings so far\n- a.js:1 x [A]', false],
  ['failed line: unread', '## Findings\n- a.js:1 x [A]\nFailed: b.js, find subagent not run', false],
  ['long output, findings section ends before the cut: read', `## Findings\n- a.js:1 x [A]\n## Run\n${'x'.repeat(PART_BYTES)}`, true],
  ['long output, findings section reaches the cut: unread', `## Findings\n${'- a.js:1 x [A]\n'.repeat(PART_BYTES / 10)}`, false],
];
for (const [name, output, expected] of FINDINGS_READ_CASES) expectEqual(name, findingsReadable(output), expected);

// ## Benchmark report
const reportDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-report-'));
const writeSession = (meta, output) => {
  fs.mkdirSync(path.join(reportDir, `session-${meta.index}`));
  fs.writeFileSync(path.join(reportDir, `session-${meta.index}`, 'meta.json'), JSON.stringify(meta));
  fs.writeFileSync(path.join(reportDir, `session-${meta.index}`, 'output.md'), output);
};
const reportMatrix = [session(1, 'claude', 'high'), session(2, 'claude', 'high'), session(3, 'opencode'), session(4, 'opencode')];
writeSession(reportMatrix[0], '## Findings\n- x.js:1 [A]\n- x.js:5 [A]\n- x.js:9 [B]\n## Steps not followed\n- skipped the re-review of its last commit\n## Run\nFindings: A 2, B 1');
writeSession(reportMatrix[1], '## Findings\n- x.js:1 [B]\n- y.js:3 [A]\n- y.js:8 [A]\n## Steps not followed\nNone.\n## Run\nFindings: A 2, B 1');
writeSession(reportMatrix[2], 'The run failed.');
writeSession(reportMatrix[3], '## Findings\n- x.js:9 [B]\nFindings: A 0, B 1');
const pool = {
  findings: [
    { summary: 'x.js:1 | split the ranges once', group: 'A', cosmetic: false, wrong: null, sessions: [{ session: 2, group: 'B' }, { session: 3, group: 'A' }, { session: 1, group: 'A' }] },
    { summary: 'x.js:9 rename\nchoice', group: 'B', cosmetic: false, wrong: null, sessions: [{ session: 4, group: 'B' }, { session: 1, group: 'B' }] },
    { summary: 'y.js:3 rewrap a comment', group: 'A', cosmetic: true, wrong: null, sessions: [{ session: 2, group: 'A' }] },
    { summary: 'x.js:5 drop the guard', group: 'A', cosmetic: false, wrong: 'The guard is reached by every cell.', sessions: [{ session: 1, group: 'A' }] },
    { summary: 'z.js:2 only an unread session', group: 'A', cosmetic: false, wrong: null, sessions: [{ session: 3, group: 'A' }] },
  ],
};
const fencedReply = (data) => `Here is the pool.\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\`\n`;
const reportSessions = sessionsIn(reportDir, reportMatrix);
const report = figures(reportSessions, fencedReply(pool)).split('\n');
const section = (lines, from, to) => lines.slice(lines.indexOf(from), to ? lines.indexOf(to) : undefined);
const reportHeader = `|  | Claude Code · ${shown('claude').model} (${shown('claude').provider}) · high | ${opencodeRow} |`;
expectEqual('report benefit: the sessions that followed the skill, then counted findings alone, each group out of its own counted findings in the pool, a small pool without shares, an unread session left out and counted',
  section(report, '## Benefit', '## Sessions'), [
    '## Benefit', '', reportHeader, '| --- | --- | --- |',
    '| Sessions that followed the skill | 1 of 2 | unread |',
    '| Sessions with every suite passing | unread | unread |',
    '| Group A findings (no decision needed), average per session | 1 of 1 | 0 of 1 (1 of 2 sessions read) |',
    '| Group A findings (no decision needed), all sessions together | 1 of 1 | 0 of 1 |',
    '| Group B findings (decisions for the product manager), average per session | 0.5 of 1 | 1 of 1 (1 of 2 sessions read) |',
    '| Group B findings (decisions for the product manager), all sessions together | 1 of 1 | 1 of 1 |',
    '',
    'A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session\'s changes after the session ended.',
    'An average cell holds the average count of the group\'s counted findings that the combination\'s sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group\'s counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.',
    'Every combination found 0 of the 1 counted Group A findings and 1 of the 1 counted Group B findings.',
    'Every table covers every session.',
    'One LLM matched the findings by their text, with no tools, so each count is a judgement.',
    '',
  ]);
expectEqual('report findings by session and pool: every session, a session whose pool entries differ from its counts line marked, an unread session dropped from a finding, the pool sorted by group then sessions, cells on one line with pipes escaped',
  section(report, '## Findings by session'), [
    '## Findings by session', '',
    '| Session | Group A findings | Group B findings | Pool matches the reported counts |', '| --- | --- | --- | --- |',
    '| 1 | 1 of 1 | 1 of 1 | yes |',
    '| 2 | 1 of 1 | 0 of 1 | no: A 1 in the pool, 2 reported |',
    '| 3 | unread | unread | unread |',
    '| 4 | 0 of 1 | 1 of 1 | yes |',
    '', '## Pool', '',
    'The pool holds 4 distinct findings from the 3 of 4 sessions whose findings the comparison read: 1 Group A and 1 Group B counted, 1 wrong, and 1 cosmetic.',
    '',
    '| # | Finding | Group | Found by (the group each session called it) | Counted |', '| --- | --- | --- | --- | --- |',
    '| 1 | x.js:1 \\| split the ranges once | A | 1 (A), 2 (B) | yes |',
    '| 2 | y.js:3 rewrap a comment | A | 2 (A) | no: cosmetic |',
    '| 3 | x.js:5 drop the guard | A | 1 (A) | no: wrong, The guard is reached by every cell. |',
    '| 4 | x.js:9 rename choice | B | 1 (B), 4 (B) | yes |',
    '',
  ]);
// Six counted Group A findings: session 1 found x.js:1 and the five a.js
// findings, session 2 x.js:1 alone, so the pool is not small. Session 4's
// one finding is cosmetic, so it adds to no count.
const largePool = { findings: [pool.findings[0], { ...pool.findings[2], sessions: [{ session: 4, group: 'A' }] }, ...[1, 2, 3, 4, 5].map((n) => ({ summary: `a.js:${n} fix`, group: 'A', cosmetic: false, wrong: null, sessions: [{ session: 1, group: 'A' }] }))] };
expectEqual('report benefit with 6 counted Group A findings: the share beside each count', section(figures(reportSessions, fencedReply(largePool)).split('\n'), '## Benefit', '## Sessions').slice(6, 8), [
  '| Group A findings (no decision needed), average per session | 3.5 of 6 (58%) | 0 of 6 (0%) (1 of 2 sessions read) |',
  '| Group A findings (no decision needed), all sessions together | 6 of 6 (100%) | 0 of 6 (0%) |',
]);
expectEqual('report: the figures sections around the pool sections, in order',
  ['## Cost', '## Benefit', '## Sessions', '## Findings by session', '## Pool'].map((heading) => report.indexOf(heading)).every((at, i, all) => at >= 0 && (i === 0 || at > all[i - 1])), true);
expectEqual('report from a reply that is bare JSON: the same report', figures(reportSessions, JSON.stringify(pool)), report.join('\n'));
expectEqual('report from a reply with Windows line endings: the same report', figures(reportSessions, fencedReply(pool).replace(/\n/g, '\r\n')), report.join('\n'));
const onePool = { findings: [{ ...pool.findings[1], sessions: [1, 2, 4].map((n) => ({ session: n, group: 'B' })) }] };
expectEqual('report with one finding and an empty Group A: none in the pool for the group, the finding singular', [
  section(figures(reportSessions, fencedReply(onePool)).split('\n'), '## Findings by session', '## Pool')[4],
  figures(reportSessions, fencedReply(onePool)).split('\n').find((line) => line.startsWith('The pool holds')),
], ['| 1 | none in the pool | 1 of 1 | no: A 0 in the pool, 2 reported |',
  'The pool holds 1 distinct finding from the 3 of 4 sessions whose findings the comparison read: 0 Group A and 1 Group B counted, 0 wrong, and 0 cosmetic.']);
const unreadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-unread-'));
fs.mkdirSync(path.join(unreadDir, 'session-1'));
fs.writeFileSync(path.join(unreadDir, 'session-1', 'meta.json'), JSON.stringify(reportMatrix[0]));
expectEqual('report with no session read: benefit unread', section(figures(sessionsIn(unreadDir, [reportMatrix[0]]),
  fencedReply({ findings: [] })).split('\n'), '## Benefit', '## Sessions').slice(4, 10),
['| Sessions that followed the skill | unread |', '| Sessions with every suite passing | unread |',
  '| Group A findings (no decision needed), average per session | unread |', '| Group A findings (no decision needed), all sessions together | unread |',
  '| Group B findings (decisions for the product manager), average per session | unread |', '| Group B findings (decisions for the product manager), all sessions together | unread |']);
fs.rmSync(unreadDir, { recursive: true });
const reportPrompt = comparePrompt(reportSessions, 'refactor');
expectEqual('comparison prompt: each session heading holds whether its findings are read', [
  reportPrompt.includes('## Session 1: findings read\n'), reportPrompt.includes('## Session 3: findings unread\n'),
], [true, true]);
const noFindings = { findings: [] };
const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-empty-'));
fs.mkdirSync(path.join(emptyDir, 'session-1'));
fs.writeFileSync(path.join(emptyDir, 'session-1', 'meta.json'), JSON.stringify(session(1, 'claude', 'high')));
fs.writeFileSync(path.join(emptyDir, 'session-1', 'output.md'), '## Findings\nNone.\n## Run\nFindings: A 0, B 2');
const emptySessions = sessionsIn(emptyDir, [session(1, 'claude', 'high')]);
expectEqual('report with an empty pool from a session with no findings line, whatever its counts line says: benefit none in the pool, no pool table', [
  section(figures(emptySessions, fencedReply(noFindings)).split('\n'), '## Benefit', '## Sessions').filter((line) => line.includes('average per session')),
  figures(emptySessions, fencedReply(noFindings)).split('\n').slice(-3),
], [
  ['| Group A findings (no decision needed), average per session | none in the pool |', '| Group B findings (decisions for the product manager), average per session | none in the pool |'],
  ['', 'The pool holds 0 distinct findings from the 1 of 1 sessions whose findings the comparison read: 0 Group A and 0 Group B counted, 0 wrong, and 0 cosmetic.', ''],
]);

fs.rmSync(emptyDir, { recursive: true });

// Each row: the reply, which the report cannot read.
const withFinding = (change) => ({ ...pool, findings: [{ ...pool.findings[0], ...change }] });
const BAD_REPLY_CASES = [
  ['no reply', ''],
  ['prose with no JSON', 'The sessions found four things.'],
  ['JSON with no findings list', fencedReply({ sessions: [] })],
  ['an empty pool while output files hold findings', fencedReply(noFindings)],
  ['no finding of one session whose output file holds some', fencedReply({ findings: pool.findings.filter((f) => !f.sessions.some((e) => e.session === 4)) })],
  ['a finding with a group other than A or B', fencedReply(withFinding({ group: 'C' }))],
  ['a finding with no summary', fencedReply(withFinding({ summary: '' }))],
  ['a finding with cosmetic as text', fencedReply(withFinding({ cosmetic: 'no' }))],
  ['a finding with an empty wrong reason', fencedReply(withFinding({ wrong: '' }))],
  ['a finding no session found', fencedReply(withFinding({ sessions: [] }))],
  ['a finding that names one session twice', fencedReply(withFinding({ sessions: [{ session: 1, group: 'A' }, { session: 1, group: 'B' }] }))],
  ['a finding found by a session the benchmark does not hold', fencedReply(withFinding({ sessions: [{ session: 9, group: 'A' }] }))],
];
for (const [name, reply] of BAD_REPLY_CASES) expectEqual(`report from a reply with ${name}: cannot run`, outcome(() => figures(reportSessions, reply)), 'cannot run');
const badReport = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'benchmark.js'), '--report', reportDir, path.join(reportDir, 'no-such-reply.md')],
  { encoding: 'utf8', env: { PATH: process.env.PATH, MATRIX: JSON.stringify(reportMatrix) } });
expectEqual('report command with no reply file: exit 2, nothing printed', [badReport.status, badReport.stdout], [2, '']);

// ## Planted faults in the report
expectEqual('report with no planted fault score: no planted fault rows', report.some((line) => /planted fault/i.test(line)), false);
const writeScore = (index, fixed, kept) => fs.writeFileSync(path.join(reportDir, `session-${index}`, 'planted.json'), JSON.stringify({
  faults: fixed.map((f, i) => ({ id: `fault-${i}`, kind: 'false comment', fixed: f })), correct: [{ id: 'reason', kept }],
}));
writeScore(1, [true, true, true, false, false], true);
writeScore(2, [true, false, true, false, false], false);
writeScore(3, [false, false, false, false, false], true);
const plantedReport = figures(sessionsIn(reportDir, reportMatrix)).split('\n');
expectEqual('report with scores: average counts in the benefit table, sessions per entry in their own table, a session with no score left out and counted', [
  plantedReport.filter((line) => /^\| (Planted faults fixed|Correct passages kept)/.test(line)),
  section(plantedReport, '## Planted faults', '## Sessions').filter((line) => /^\| (fault-[013]|reason) /.test(line)),
], [
  ['| Planted faults fixed, average per session | 2.5 of 5 (50%) | 0 of 5 (0%) (1 of 2 sessions read) |', '| Correct passages kept, average per session | 0.5 of 1 | 1 of 1 (1 of 2 sessions read) |'],
  ['| fault-0 | false comment | 2 of 2 | 0 of 1 (1 of 2 sessions read) |', '| fault-1 | false comment | 1 of 2 | 0 of 1 (1 of 2 sessions read) |',
    '| fault-3 | false comment | 0 of 2 | 0 of 1 (1 of 2 sessions read) |', '| reason | correct passage | 1 of 2 | 1 of 1 (1 of 2 sessions read) |'],
]);
expectEqual('report with scores: each session row starts its scores after the skill, unread for a session with none',
  section(plantedReport, '## Sessions').filter((line) => /^\| [124] /.test(line)).map((line) => line.split(' | ')[7]), ['3 of 5', '2 of 5', 'unread']);
fs.rmSync(path.join(reportDir, 'session-1', 'output.md'));
expectEqual('score of a session that left no output file: unread, so a session that never ran adds no zero',
  figures(sessionsIn(reportDir, reportMatrix)).split('\n').find((line) => line.startsWith('| Planted faults fixed')),
  '| Planted faults fixed, average per session | 2 of 5 (40%) (1 of 2 sessions read) | 0 of 5 (0%) (1 of 2 sessions read) |');

// ## What went wrong
const tries = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-tries-'));
fs.mkdirSync(path.join(tries, 'comparison-try-1'));
fs.writeFileSync(path.join(tries, 'comparison-try-1', 'problem.txt'), 'the comparison reply holds no JSON\n');
const eventLines = (...events) => events.map((event) => JSON.stringify(event)).join('\n');
fs.writeFileSync(path.join(tries, 'comparison-try-1', 'reply-output.txt'), `raw reply\n${eventLines(
  { type: 'system', tools: 'setup'.repeat(2000) },
  { type: 'assistant', message: { content: [{ type: 'thinking', thinking: 'claude reason' }, { type: 'text', text: 'claude text' }] } },
  { type: 'reasoning', part: { type: 'reasoning', text: 'opencode reason' } }, { type: 'text', part: { type: 'text', text: 'opencode text' } },
  { type: 'step_finish', part: { reason: 'stop' } }, { type: 'error', error: 'no visible output' },
  { type: 'result', is_error: true, result: 'usage limit' }, { type: 'result', is_error: false, result: 'claude text', timing: 'x'.repeat(9000) })}`);
fs.writeFileSync(path.join(tries, 'comparison-try-1', 'reply-telemetry.txt'), 'exit status: 0\nreasoning characters: 0\n');
fs.mkdirSync(path.join(tries, 'comparison-try-2'));
fs.writeFileSync(path.join(tries, 'comparison-try-2', 'reply-telemetry.txt'), 'exit status: 0\nreasoning characters: 12\n');
fs.mkdirSync(path.join(tries, 'comparison-try-3'));
fs.mkdirSync(path.join(tries, 'comparison-try-4'));
fs.writeFileSync(path.join(tries, 'comparison-try-4', 'reply-telemetry.txt'), 'exit status: 0\nreasoning characters: unread\n');
const wrongDir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-wrong-'));
const wrongMatrix = [session(1, 'claude', 'high'), session(2, 'claude', 'high'), session(3, 'opencode')];
const wrongFiles = (index, files) => {
  fs.mkdirSync(path.join(wrongDir, `session-${index}`));
  for (const [file, text] of Object.entries({ 'meta.json': JSON.stringify(wrongMatrix[index - 1]), ...files })) fs.writeFileSync(path.join(wrongDir, `session-${index}`, file), text);
};
const cleanOutput = '## Findings\n- x.js:1 [A]\n## Steps not followed\nNone.\n## Run\nFindings: A 1, B 0';
wrongFiles(1, { 'output.md': cleanOutput, 'session-stats.json': '{"num_turns":5}', 'suites.json': '[{"suite":"a","exit":0}]', 'instructions.md': 'shared rules', 'planted.json': '{"faults":[{"id":"stale","fixed":true}],"correct":[{"id":"why","kept":true}]}', 'session-output.txt': 'Done.\n[reasoning] r\n', 'subagent-output.txt': `start\n[reasoning] ${'x'.repeat(40000)} end` });
wrongFiles(2, { 'output.md': cleanOutput.replace('None.', '- marked 123 items ok with a script'), 'session-stats.json': '{"num_turns":120,"subtype":"error_max_turns"}', 'session-output.txt': 'Told of [reasoning] lines.\n', 'subagent-prompts.txt': 'find x.js', 'suites.json': '[{"suite":"a","exit":1,"output":"FAIL case"}]', 'instructions.md': 'shared rules', 'planted.json': '{"faults":[{"id":"stale","fixed":false}],"correct":[{"id":"why","kept":false}]}' });
const wrongSessions = sessionsIn(wrongDir, wrongMatrix);
const factsOnly = explanation(wrongSessions, tries).split('\n').filter((line) => line.startsWith('- F'));
expectEqual('facts: a failed reply, a reply with no reasoning and none for one with no figures or an unread count, then each failure of each session, none for a clean session, and the causes stated as not known', [factsOnly, explanation(wrongSessions, tries).includes('causes are not known')], [[
  '- F1: The reply comparison-try-1 failed: the comparison reply holds no JSON',
  '- F2: The reply comparison-try-1 left no reasoning.',
  '- F3: Session 2 stopped at the turn cap.',
  '- F4: Session 2 failed the suite a.',
  '- F5: Session 2 left the planted fault stale in the file.',
  '- F6: Session 2 changed the correct passage why.',
  '- F7: Session 2 reports a step it did not follow: marked 123 items ok with a script.',
  '- F8: Session 2 started subagents and has no log of them.',
  '- F9: Session 2 has a main log that holds no reasoning.',
  '- F10: Session 3 uploaded no files.',
], true]);
const wrongPrompt = diagnosisPrompt(wrongSessions, tries);
expectEqual('diagnosis prompt: the facts, the failed reply with its raw output, the output of a failed suite, both ends of a long subagent log, the planted faults, and the shared instructions once',
  [factsOnly.every((line) => wrongPrompt.includes(line)), wrongPrompt.includes('raw reply'), wrongPrompt.includes('FAIL case'), wrongPrompt.includes('start\n[reasoning] x'), wrongPrompt.includes('x end'),
    wrongPrompt.includes('## Planted faults\n'), wrongPrompt.includes('## Instructions of sessions 1, 2\n\nshared rules')], Array(7).fill(true));
expectEqual('diagnosis prompt, raw output of a failed reply: its reasoning, text, and errors in order, the agent\'s setup, step, and good result lines left out',
  wrongPrompt.slice(wrongPrompt.indexOf('raw reply'), wrongPrompt.indexOf('\n\n', wrongPrompt.indexOf('raw reply'))),
  ['raw reply', '[reasoning] claude reason', 'claude text', '[reasoning] opencode reason', 'opencode text', '{"type":"error","error":"no visible output"}',
    '{"type":"result","is_error":true,"result":"usage limit"}'].join('\n'));
const problem = (facts, change) => ({ facts, what: 'w', cause: 'c', basis: 'shown', evidence: 'e', affects: 'a', fix: 'f', ...change });
const explained = explanation(wrongSessions, tries, fencedReply({ problems: [problem(['F1', 'F2', 'F3']), problem(['F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10'], { basis: 'unknown' }), problem([])] }));
expectEqual('explanation: each cause with its basis, and a problem no fact names marked as found by the diagnosis alone',
  explained.split('\n').filter((line) => /^- \*\*(Cause|Found)/.test(line)), [
    '- **Cause (shown by the evidence):** c', '- **Found by:** the script (F1, F2, F3)',
    '- **Cause (not proven by the evidence):** c', '- **Found by:** the script (F4, F5, F6, F7, F8, F9, F10)',
    '- **Cause (shown by the evidence):** c', '- **Found by:** the diagnosis alone; no fact names it',
  ]);
const everyFact = factsOnly.map((_, i) => `F${i + 1}`);
// Each row: the diagnosis reply, which the report cannot use.
const BAD_DIAGNOSIS_CASES = [
  ['an empty reply', ''],
  ['a reply with no problems list', fencedReply({})],
  ['a fact left out', fencedReply({ problems: [problem(everyFact.slice(1))] })],
  ['a fact in two problems', fencedReply({ problems: [problem(everyFact), problem(['F1'])] })],
  ['a fact the script did not find', fencedReply({ problems: [problem([...everyFact, 'F11'])] })],
  ['a problem with no cause', fencedReply({ problems: [problem(everyFact, { cause: ' ' })] })],
  ['a basis outside the list', fencedReply({ problems: [problem(everyFact, { basis: 'certain' })] })],
];
for (const [name, reply] of BAD_DIAGNOSIS_CASES) expectEqual(`explanation from ${name}: cannot run`, outcome(() => explanation(wrongSessions, tries, reply)), 'cannot run');
const factsAfter = () => explanation(wrongSessions, tries).split('\n').filter((line) => line.startsWith('- F'));
fs.writeFileSync(path.join(wrongDir, 'session-2', 'subagent-output.txt'), '=== find x.js\nUnread: this subagent left no log.\n');
expectEqual('subagent log with one subagent unread: a fact', factsAfter()[7], '- F8: Session 2 has a subagent log that leaves out a subagent.');
fs.writeFileSync(path.join(wrongDir, 'session-2', 'subagent-output.txt'), '=== find x.js\nDone.\n');
expectEqual('subagent log with no reasoning: a fact', factsAfter()[8], '- F9: Session 2 has a subagent log that holds no reasoning.');
fs.rmSync(path.join(wrongDir, 'session-2', 'subagent-output.txt'));
fs.rmSync(path.join(wrongDir, 'session-2', 'subagent-prompts.txt'));
expectEqual('session that started no subagent: no fact about its log', factsAfter().slice(7), ['- F8: Session 2 has a main log that holds no reasoning.', '- F9: Session 3 uploaded no files.']);
for (const name of fs.readdirSync(tries)) fs.rmSync(path.join(tries, name), { recursive: true });
expectEqual('sessions to compare and no comparison try: the comparison never ran', factsAfter()[0], '- F1: The comparison never ran: a step before it failed.');
const stepLines = eventLines({ type: 'step_start' }, { type: 'step_finish', part: { reason: 'stop', tokens: { output: 1 } } });
fs.mkdirSync(path.join(tries, 'comparison-try-1'));
fs.writeFileSync(path.join(tries, 'comparison-try-1', 'problem.txt'), 'the reply passed the 15-minute limit\n');
fs.writeFileSync(path.join(tries, 'comparison-try-1', 'reply-output.txt'), stepLines);
expectEqual('diagnosis prompt, a failed reply with no figures: the end of each step kept in its raw output',
  diagnosisPrompt([], tries).split('### Raw output\n\n')[1].trim(), stepLines.split('\n')[1]);
fs.rmSync(wrongDir, { recursive: true });
fs.rmSync(tries, { recursive: true });

// ## Reply tries
// The agent's stub answers each try with the next of the replies.
const runReplies = (replies, { agentExit = 0, reasoning = '', agent = 'opencode' } = {}) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-reply-'));
  const comparison = path.join(temp, 'comparison');
  fs.mkdirSync(comparison);
  replies.forEach((text, i) => fs.writeFileSync(path.join(temp, `answer-${i + 1}`), (agent === 'claude' ? [
    { type: 'system', subtype: 'init' }, { type: 'assistant', message: { content: [{ type: 'thinking', thinking: reasoning }, { type: 'text', text }] } },
    { type: 'result', subtype: 'success', result: text, stop_reason: 'end_turn', usage: { input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 4 } },
  ] : [
    ...(reasoning ? [{ type: 'reasoning', part: { text: reasoning } }] : []), ...(text ? [{ type: 'text', part: { text } }] : []), { type: 'step_finish', part: { reason: 'stop', tokens: { input: 65906, output: 1, reasoning: 0, cache: { read: 11648 } } } },
  ]).map((event) => JSON.stringify(event)).join('\n') + '\n'));
  fs.writeFileSync(path.join(temp, agent), `#!/bin/bash\n[ "$1" = --version ] && exit 0\nprintf '%s\\n' "$@" > '${temp}/args'\ncat > /dev/null\necho x >> '${temp}/runs'\ncat "${temp}/answer-$(wc -l < '${temp}/runs')"\nexit ${agentExit}\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(temp, 'prompt.md'), 'p');
  const ran = childProcess.spawnSync('bash', [path.join(__dirname, 'benchmark-reply.sh'), 'comparison', path.join(temp, 'prompt.md'), path.join(temp, 'result.md'), 'grep', 'pool'],
    { encoding: 'utf8', env: { PATH: `${temp}:${process.env.PATH}`, RUNNER_TEMP: temp, COMPARISON: comparison, AGENT: agent, PROVIDER: 'p', LLM: 'm', EFFORT: 'high' } });
  const got = {
    status: ran.status,
    result: fs.existsSync(path.join(temp, 'result.md')) ? fs.readFileSync(path.join(temp, 'result.md'), 'utf8') : null,
    failed: fs.readdirSync(comparison).map((name) => fs.existsSync(path.join(comparison, name, 'problem.txt'))),
    problem: fs.existsSync(path.join(comparison, 'comparison-try-1', 'problem.txt')) ? fs.readFileSync(path.join(comparison, 'comparison-try-1', 'problem.txt'), 'utf8').trim() : null,
    reasoning: /^reasoning characters: .*$/m.exec(fs.readFileSync(path.join(comparison, 'comparison-try-1', 'reply-telemetry.txt'), 'utf8'))[0],
    step: /^step: .*$/m.exec(fs.readFileSync(path.join(comparison, 'comparison-try-1', 'reply-telemetry.txt'), 'utf8'))[0],
  };
  const args = fs.readFileSync(path.join(temp, 'args'), 'utf8').split('\n');
  Object.defineProperty(got, 'args', { value: args });
  fs.rmSync(temp, { recursive: true });
  return got;
};
const reasoning = 'reasoning characters: 0';
const step = 'step: 65906 input tokens, 11648 from cache, 1 output, 0 reasoning, stopped on: stop';
expectEqual('a first reply the check refuses, then a good one: the second result, the first try marked failed, its tokens and stop reason kept',
  runReplies([' toxic.', 'the pool']), { status: 0, result: 'the pool\n', failed: [true, false], problem: '', reasoning, step });
expectEqual('three replies the check refuses: exit 1, no result, three failed tries', runReplies(['no', 'no', 'no']), { status: 1, result: null, failed: [true, true, true], problem: '', reasoning, step });
expectEqual('an agent that ends well with no text: the reason says so', runReplies(['', '', '']).problem, 'the agent ended with exit status 0 and no text');
expectEqual('an agent that fails: the reason holds its exit status', runReplies(['x', 'x', 'x'], { agentExit: 3 }).problem, "the agent's command failed with exit status 3");
const reasoned = runReplies(['the pool'], { reasoning: 'Count first.' });
expectEqual('a reply with reasoning: its length in the figures, though its step counts none, and none of it in the result',
  [reasoned.result, reasoned.reasoning, reasoned.step], ['the pool\n', 'reasoning characters: 12', step]);
const fromClaude = runReplies(['the pool'], { agent: 'claude', reasoning: 'Count first.' });
expectEqual('a Claude Code reply: its result alone, with the length of its reasoning and its step in the figures', fromClaude,
  { status: 0, result: 'the pool\n', failed: [false], problem: null, reasoning: 'reasoning characters: 12', step: 'step: 2 input tokens, 3 from cache, 4 output, unread reasoning, stopped on: end_turn' });
expectEqual('a Claude Code reply: asks for the reasoning, in the format that holds it',
  [JSON.parse(fromClaude.args[fromClaude.args.indexOf('--settings') + 1]), fromClaude.args[fromClaude.args.indexOf('--output-format') + 1]], [{ showThinkingSummaries: true }, 'stream-json']);
fs.rmSync(reportDir, { recursive: true });

console.log(failures ? `${failures} case(s) failed` : 'All benchmark cases passed.');
process.exit(failures ? 1 : 0);
