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
const { plan, planLines, sessionPrompt, sessionsIn, figures, comparePrompt, tokensOf, MAX_SESSIONS, PART_BYTES } = require('./benchmark.js');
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
const session = (index, agent, effort = '') => ({
  index, agent, llm: coding(agent).llm, provider: coding(agent).provider, effort: effort || coding(agent).effort, subagent_effort: effort,
});
const base = { SKILL: 'refactor', FILES: 'chrome-extension/app/model.js', RUNS: 'claude opencode' };

// ## Sessions a benchmark runs
// Each row: the inputs, and the sessions, or 'cannot run'.
const PLAN_CASES = [
  ['two agents, no effort set: each agent table coding row at its own effort', base, [session(1, 'claude'), session(2, 'opencode')]],
  ['effort set for Claude Code: its sessions and their subagents at that effort, opencode at its row', { ...base, RUNS: 'claude claude opencode', CLAUDE_EFFORT: 'high' },
    [session(1, 'claude', 'high'), session(2, 'claude', 'high'), session(3, 'opencode')]],
  ['effort set for opencode: its sessions at that effort', { ...base, RUNS: 'opencode', OPENCODE_EFFORT: 'max' }, [session(1, 'opencode', 'max')]],
  ['two files: one plan', { ...base, FILES: ' chrome-extension/app/model.js  chrome-extension/app/bus.js ', RUNS: 'claude' }, [session(1, 'claude')]],
  ['skill with no SKILL.md: cannot run', { ...base, SKILL: 'no-such-skill' }, 'cannot run'],
  ['skill name with a path: cannot run', { ...base, SKILL: '../refactor' }, 'cannot run'],
  ['file that does not exist: cannot run', { ...base, FILES: 'no/such/file.js' }, 'cannot run'],
  ['file outside the repository: cannot run', { ...base, FILES: '../outside.js' }, 'cannot run'],
  ['no files: cannot run', { ...base, FILES: ' ' }, 'cannot run'],
  ['unknown agent: cannot run', { ...base, RUNS: 'claude other' }, 'cannot run'],
  ['unknown effort: cannot run', { ...base, CLAUDE_EFFORT: 'extreme' }, 'cannot run'],
  ['effort none, which Claude Code does not take: cannot run', { ...base, CLAUDE_EFFORT: 'none' }, 'cannot run'],
  ['no sessions: cannot run', { ...base, RUNS: '' }, 'cannot run'],
  [`${MAX_SESSIONS} sessions: runs`, { ...base, RUNS: Array(MAX_SESSIONS).fill('claude').join(' ') }, Array.from({ length: MAX_SESSIONS }, (_, i) => session(i + 1, 'claude'))],
  [`${MAX_SESSIONS + 1} sessions: cannot run`, { ...base, RUNS: Array(MAX_SESSIONS + 1).fill('claude').join(' ') }, 'cannot run'],
];
for (const [name, env, expected] of PLAN_CASES) {
  const got = outcome(() => plan(env));
  expectEqual(name, got === 'cannot run' ? got : got.matrix, expected);
}
const planning = agentRow('planning', 'claude');
expectEqual('plan lines: the trimmed skill, the turn cap, the comparison row, then the sessions', planLines({ ...base, SKILL: ' refactor ', RUNS: 'claude' }).split('\n'),
  ['skill=refactor', `max_turns=${TURN_CAP}`, `compare_llm=${planning.llm}`, `compare_effort=${planning.effort}`, `matrix=${JSON.stringify([session(1, 'claude')])}`, '']);
const ran = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'benchmark.js'), '--plan'], { encoding: 'utf8', env: { PATH: process.env.PATH, ...base, RUNS: 'nobody' } });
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

// ## Figures table and comparison prompt
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'benchmark-test-'));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
write('session-2/meta.json', JSON.stringify(session(2, 'opencode')));
write('session-2/session-stats.json', JSON.stringify({ subtype: 'error_max_turns', num_turns: 120, duration_ms: 3000000 }));
write('session-2/usage.json', JSON.stringify({ agent: 'opencode', stats: { tokens: { input: 1000, output: 20, cache: { read: 3000, write: 0 } } } }));
write('session-2/output.md', 'x'.repeat(PART_BYTES + 10));
write('session-1/meta.json', JSON.stringify(session(1, 'claude', 'high')));
write('session-1/session-stats.json', JSON.stringify({ subtype: 'success', num_turns: 17, duration_ms: 637773 }));
write('session-1/usage.json', JSON.stringify({ agent: 'claude', modelUsage: { m: { inputTokens: 154, outputTokens: 46312, cacheReadInputTokens: 7415405, cacheCreationInputTokens: 511917 } } }));
write('session-1/output.md', 'Group A: 9');
write('session-1/changes.diff', '+ a line');
write('comparison/figures.md', 'not a session');
const matrix = [session(1, 'claude', 'high'), session(2, 'opencode'), session(3, 'claude')];
const row = (index, agent, effort, subagent, rest) => `| ${index} | ${agent} | \`${coding(agent).provider}/${coding(agent).llm}\` | ${effort} | ${subagent} | ${rest} |`;
expectEqual('figures: one row per planned session in index order, a session with no upload unread, other folders left out',
  figures(sessionsIn(dir, matrix)).split('\n'), [
    '| Session | Agent | LLM | Effort | Subagent effort | Time | Turns | Input tokens | Output tokens | Cache read | Cache write |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    row(1, 'claude', 'high', 'high', '10m | 17 | 154 | 46,312 | 7,415,405 | 511,917'),
    row(2, 'opencode', coding('opencode').effort, 'default', '50m | 120, stopped at the turn cap | 1,000 | 20 | 3,000 | 0'),
    row(3, 'claude', coding('claude').effort, 'default', 'unread | unread | unread | unread | unread | unread'),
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
