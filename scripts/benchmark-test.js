#!/usr/bin/env node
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
const { plan, planLines, sessionPrompt, sessionsIn, figures, comparePrompt, tokensOf, costOf, findingsOf, spread, modelName, providerName, sessionModel, MEASURES, RUNS_EACH, PART_BYTES } = require('./benchmark.js');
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
const session = (index, agent, effort = '', llm = coding(agent).llm) => ({
  index, agent, llm, provider: coding(agent).provider, effort: effort || coding(agent).effort, subagent_effort: effort,
});
// The sessions of one runs input, from the given index on.
const repeated = (first, ...args) => Array.from({ length: RUNS_EACH }, (_, i) => session(first + i, ...args));
const base = { SKILL: 'refactor', FILES: 'chrome-extension/app/model.js', RUNS_1: 'Claude Code, opus, high', RUNS_2: 'opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, max' };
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
];
for (const [name, env, expected] of PLAN_CASES) {
  const got = outcome(() => plan(env));
  expectEqual(name, got === 'cannot run' ? got : got.matrix, expected);
}
const planning = agentRow('planning', 'claude');
expectEqual('plan lines: the trimmed skill, the turn cap, the comparison row, then the sessions', planLines({ ...base, SKILL: ' refactor ' }).split('\n'),
  ['skill=refactor', `max_turns=${TURN_CAP}`, `compare_llm=${planning.llm}`, `compare_effort=${planning.effort}`, `matrix=${JSON.stringify(plan(base).matrix)}`, '']);
const ran = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'benchmark.js'), '--plan'], { encoding: 'utf8', env: { PATH: process.env.PATH, ...base, RUNS_1: 'nobody, opus' } });
expectEqual('plan command with an unknown agent: exit 2, nothing printed', [ran.status, ran.stdout], [2, '']);

// ## Session prompt
const prompt = sessionPrompt({ SKILL: 'refactor', FILES: 'a.js b.js' }, '/tmp/out');
expectEqual('session prompt: the skill, the files, and the output file filled in',
  [prompt.includes('.agents/skills/refactor/SKILL.md'), prompt.includes('`a.js`, `b.js`'), prompt.includes('/tmp/out/output.md'), prompt.includes('{{')], [true, true, true, false]);

// ## Tokens in a usage file
// Each row: the usage file the agent session script writes, and its tokens.
const TOKEN_CASES = [
  ['Claude Code, two models: their counts summed',
    { agent: 'claude', modelUsage: { a: { inputTokens: 1, outputTokens: 2, cacheReadInputTokens: 3, cacheCreationInputTokens: 4 }, b: { inputTokens: 10 } } },
    { input: 11, output: 2, cache_read: 3, cache_write: 4 }],
  ['Claude Code, no models: none', { agent: 'claude', modelUsage: {} }, null],
  ['opencode, tokens at the top: read', { agent: 'opencode', stats: { input: 5, output: 6, cache: { read: 7, write: 8 } } }, { input: 5, output: 6, cache_read: 7, cache_write: 8 }],
  ['opencode, tokens nested: the first match', { agent: 'opencode', stats: { totals: { tokens: { input: 1, output: 2 } } } }, { input: 1, output: 2, cache_read: null, cache_write: null }],
  ['opencode, no token counts: none', { agent: 'opencode', stats: { days: [{ cost: 1 }] } }, null],
  ['no usage file: none', null, null],
];
for (const [name, usage, expected] of TOKEN_CASES) expectEqual(name, tokensOf(usage), expected);

// ## Cost in a usage file
// Each row: the usage file the agent session script writes, and its cost.
const COST_CASES = [
  ['Claude Code, two models: their costs summed', { agent: 'claude', modelUsage: { a: { costUSD: 3.5 }, b: { costUSD: 0.25 } } }, 3.75],
  ['Claude Code, no cost: none', { agent: 'claude', modelUsage: { a: { inputTokens: 1 } } }, null],
  ['opencode, a cost: read', { agent: 'opencode', stats: { cost: 0.14 } }, 0.14],
  ['opencode, no cost: none', { agent: 'opencode', stats: {} }, null],
  ['no usage file: none', null, null],
];
for (const [name, usage, expected] of COST_CASES) expectEqual(name, costOf(usage), expected);

// ## Findings line in an output file
// Each row: the output file, and its counts.
const FINDINGS_CASES = [
  ['one findings line: its counts', 'text\nFindings: A 5, B 1\n', { a: 5, b: 1 }],
  ['two findings lines: the last', 'Findings: A 1, B 0\nmore\nFindings: A 8, B 2', { a: 8, b: 2 }],
  ['findings inside a sentence: none', 'The run made Findings: A 5, B 1 today.', { a: null, b: null }],
  ['no output file: none', null, { a: null, b: null }],
];
for (const [name, output, expected] of FINDINGS_CASES) expectEqual(name, findingsOf(output), expected);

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

// ## Display name of a provider
// Each row: the provider key, and its display name.
const PROVIDER_NAME_CASES = [
  ['known provider: its name as the provider writes it', 'deepinfra', 'DeepInfra'],
  ['provider with no display name: its key', 'openrouter', 'openrouter'],
];
for (const [name, key, expected] of PROVIDER_NAME_CASES) expectEqual(name, providerName(key), expected);

// ## Model a session ran on
// Each row: the models the session reports, the session's runs input, and
// the display name.
const SESSION_MODEL_CASES = [
  ['subagent model first in name order: the one that holds the runs input LLM',
    ['claude-opus-5-5', 'claude-sonnet-5-5'], session(1, 'claude', 'high', 'sonnet'), 'Sonnet 5.5'],
  ['ID with the provider in front: the provider left out', [`${coding('opencode').provider}/${coding('opencode').llm}`], session(1, 'opencode'), modelName(coding('opencode').llm)],
  ['no reported model: the runs input LLM', undefined, session(1, 'claude', 'high', 'opus'), 'Opus'],
];
for (const [name, models, meta, expected] of SESSION_MODEL_CASES) expectEqual(name, sessionModel({ models }, meta), expected);

// ## Average and spread of one combination
// Each row: the sessions' values, the measure, and the cell.
const SPREAD_CASES = [
  ['times of 9.5 and 10 minutes: average halfway between steps, rounded down, 9.5 min ± 0.5 min', [570, 600], MEASURES.time, '9.5 min ± 0.5 min'],
  ['costs equal but for floating-point noise: no spread', [0.1 + 0.2, 0.3], MEASURES.cost, '$0.30'],
  ['one time of 9.4 minutes: to the nearest 30 seconds, 9.5 min', [564], MEASURES.time, '9.5 min'],
  ['three times under a minute: to the nearest 5 seconds, spread up', [40, 47, 52], MEASURES.time, '45 s ± 10 s'],
  ['costs of $5.50 and $7.04: $6.50 ± $1.00', [5.5, 7.04], MEASURES.cost, '$6.50 ± $1.00'],
  ['costs under $1: to 5 cents', [0.14, 0.14, 0.22], MEASURES.cost, '$0.15 ± $0.10'],
  ['counts of 3 and 4: 3.5 ± 0.5', [3, 4], MEASURES.count, '3.5 ± 0.5'],
  ['three equal counts: no spread', [8, 8, 8], MEASURES.count, '8'],
  ['one session unread: the others, and how many read', [3, null, 4], MEASURES.count, '3.5 ± 0.5 (2 of 3 sessions read)'],
  ['no session read: unread', [null, undefined], MEASURES.count, 'unread'],
];
for (const [name, values, measure, expected] of SPREAD_CASES) expectEqual(name, spread(values, measure), expected);

// ## Figures and comparison prompt
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-test-'));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
write('session-2/meta.json', JSON.stringify(session(2, 'opencode')));
write('session-2/session-stats.json', JSON.stringify({ subtype: 'error_max_turns', num_turns: 120, duration_ms: 3000000, models: [`${coding('opencode').provider}/${coding('opencode').llm}`] }));
write('session-2/usage.json', JSON.stringify({ agent: 'opencode', stats: { cost: 0.14, tokens: { input: 1000, output: 20, cache: { read: 3000, write: 0 } } } }));
write('session-2/output.md', 'x'.repeat(PART_BYTES + 10));
write('session-1/meta.json', JSON.stringify(session(1, 'claude', 'high')));
write('session-1/session-stats.json', JSON.stringify({ subtype: 'success', num_turns: 17, duration_ms: 637773, models: ['claude-opus-5-5'] }));
write('session-1/usage.json', JSON.stringify({ agent: 'claude', modelUsage: { m: { inputTokens: 154, outputTokens: 46312, cacheReadInputTokens: 7415405, cacheCreationInputTokens: 511917, costUSD: 6.27 } } }));
write('session-1/output.md', 'Group A: 9\nFindings: A 9, B 3');
write('session-4/meta.json', JSON.stringify(session(4, 'claude', 'high')));
write('session-4/session-stats.json', JSON.stringify({ subtype: 'success', num_turns: 20, duration_ms: 540000, models: ['claude-haiku-5-5', 'claude-opus-5-5'] }));
write('session-4/usage.json', JSON.stringify({ agent: 'claude', modelUsage: { m: { costUSD: 5.5 } } }));
write('session-4/output.md', 'Findings: A 7, B 4');
write('session-1/changes.diff', '+ a line');
write('comparison/figures.md', 'not a session');
const matrix = [session(1, 'claude', 'high'), session(2, 'opencode'), session(3, 'claude'), session(4, 'claude', 'high')];
const shown = (agent) => ({ model: modelName(coding(agent).llm), provider: providerName(coding(agent).provider) });
const claudeHigh = `Claude Code · Opus 5.5 (${shown('claude').provider}) · high`;
const opencodeRow = `opencode · ${shown('opencode').model} (${shown('opencode').provider}) · ${coding('opencode').effort}, subagents at default`;
const claudeDefault = `Claude Code · ${shown('claude').model} (${shown('claude').provider}) · ${coding('claude').effort}, subagents at default`;
const sessionRow = (index, name, llm, provider, effort, subagent, rest) => `| ${index} | ${name} | ${llm} | ${provider} | ${effort} | ${subagent} | ${rest} |`;
expectEqual('figures: one column per combination with its averages and spreads, then one row per planned session, a session with no upload unread, other folders left out',
  figures(sessionsIn(dir, matrix)).split('\n'), [
    '## Cost', '',
    `| | ${claudeHigh} | ${opencodeRow} | ${claudeDefault} |`,
    '| --- | --- | --- | --- |',
    '| Time | 10 min ± 1 min | 50 min | unread |',
    '| Cost at list prices | $6.00 ± $0.50 | $0.15 | unread |',
    '', '## Benefit', '',
    `| | ${claudeHigh} | ${opencodeRow} | ${claudeDefault} |`,
    '| --- | --- | --- | --- |',
    '| A findings (no decision needed) | 8 ± 1 | unread | unread |',
    '| B findings (decisions for the product manager) | 3.5 ± 0.5 | unread | unread |',
    '', '## Sessions', '',
    '| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | A / B findings | New input tokens | Input tokens | Output tokens | Cache read | Cache write |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    sessionRow(1, 'Claude Code', 'Opus 5.5', shown('claude').provider, 'high', 'high', '10m | 17 | $6.27 | 9 / 3 | 512,071 | 154 | 46,312 | 7,415,405 | 511,917'),
    sessionRow(2, 'opencode', shown('opencode').model, shown('opencode').provider, coding('opencode').effort, 'default', '50m | 120, stopped at the turn cap | $0.14 | unread | 1,000 | 1,000 | 20 | 3,000 | 0'),
    sessionRow(3, 'Claude Code', shown('claude').model, shown('claude').provider, coding('claude').effort, 'default', 'unread | unread | unread | unread | unread | unread | unread | unread | unread'),
    sessionRow(4, 'Claude Code', 'Opus 5.5', shown('claude').provider, 'high', 'high', '9m | 20 | $5.50 | 7 / 4 | 0 | 0 | 0 | 0 | 0'),
    '',
  ]);
const compare = comparePrompt(sessionsIn(dir, matrix));
expectEqual('comparison prompt: instructions, figures, then each session in order, long output cut, missing parts marked',
  [compare.startsWith('Compare the sessions of one benchmark.'), compare.indexOf('## Session 1') < compare.indexOf('## Session 2'),
    compare.includes(`[Cut here: the first ${PART_BYTES} of ${PART_BYTES + 10} bytes.]`), compare.includes('```diff\n(none)\n```'), compare.includes('## Session 3')],
  [true, true, true, true, true]);
expectEqual('sessions of an empty folder with no plan: cannot run', outcome(() => sessionsIn(fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-empty-')), [])), 'cannot run');
fs.rmSync(dir, { recursive: true });

console.log(failures ? `${failures} case(s) failed` : 'All benchmark cases passed.');
process.exit(failures ? 1 : 0);
