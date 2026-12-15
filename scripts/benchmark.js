#!/usr/bin/env node
/**
 * The steps of the benchmark workflow that read no network: the sessions a
 * benchmark runs, the prompt of each session and of the comparison, and the
 * figures table.
 *
 * A benchmark runs one skill on a list of files once per entry of its runs,
 * each entry an agent, every session on its own runner. Each session runs on
 * the LLM and provider of its agent's coding row in the agent table, and at
 * that row's effort unless the benchmark sets an effort for the agent; an
 * effort the benchmark sets also holds for the session's subagents.
 *
 * Usage, from the repository root:
 *   benchmark.js --plan
 *     Reads SKILL, FILES, RUNS, CLAUDE_EFFORT, and OPENCODE_EFFORT, and prints
 *     the line matrix=<sessions as JSON> for GITHUB_OUTPUT. Fails on a skill
 *     with no SKILL.md, a file that does not exist, an unknown agent, an
 *     unknown effort, or a count of sessions outside 1 to MAX_SESSIONS.
 *   benchmark.js --prompt OUT
 *     Prints the session prompt for SKILL and FILES, with OUT as its output
 *     folder.
 *   benchmark.js --figures DIR
 *     Prints the figures table of the session folders in DIR.
 *   benchmark.js --compare DIR
 *     Prints the comparison prompt: the instructions, the figures table, and
 *     each session's output and changes, each cut at PART_BYTES.
 * Exits 0 on success and 2 when it cannot run.
 * Node standard library only.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { AGENT_TABLE } = require('./sprint-controller.js');

const ROOT = path.join(__dirname, '..');
const TEMPLATES = path.join(ROOT, '.agents', 'benchmark');

// 8 sessions: each session of the refactor skill on one file took about 10
// minutes and 8 million tokens on Claude Code in two local runs on
// 2026-12-15 (estimate), so 8 keeps one benchmark under an hour of runner
// time in parallel and within a usage window.
const MAX_SESSIONS = 8;
// The effort values both agents take: Claude Code's command-line help, read
// on 2026-12-15, lists these five, and DeepInfra's chat completions reference,
// read the same day, lists them among its own.
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
// The most bytes of each session's output and of its changes the comparison
// prompt holds: 8 sessions of two parts each stay near 640,000 bytes, under
// the comparison LLM's context (estimate: 4 bytes a token).
const PART_BYTES = 40000;

class CannotRun extends Error {}

function plan(env) {
  const skill = (env.SKILL || '').trim();
  if (!/^[a-z0-9-]+$/.test(skill) || !fs.existsSync(path.join(ROOT, '.agents', 'skills', skill, 'SKILL.md'))) {
    throw new CannotRun(`no skill named ${JSON.stringify(skill)} under .agents/skills/`);
  }
  const files = (env.FILES || '').trim().split(/\s+/).filter(Boolean);
  if (!files.length) throw new CannotRun('no files');
  for (const file of files) {
    const full = path.resolve(ROOT, file);
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full)) throw new CannotRun(`no file ${JSON.stringify(file)} in the repository`);
  }
  const agents = (env.RUNS || '').trim().split(/\s+/).filter(Boolean);
  if (agents.length < 1 || agents.length > MAX_SESSIONS) throw new CannotRun(`${agents.length} sessions; a benchmark runs 1 to ${MAX_SESSIONS}`);
  const efforts = { claude: (env.CLAUDE_EFFORT || '').trim(), opencode: (env.OPENCODE_EFFORT || '').trim() };
  for (const [agent, effort] of Object.entries(efforts)) {
    if (effort && !EFFORTS.includes(effort)) throw new CannotRun(`unknown effort ${JSON.stringify(effort)} for ${agent}`);
  }
  const maxTurns = turnCap();
  return agents.map((agent, i) => {
    const row = AGENT_TABLE.find((r) => r.agent === agent && r.work === 'coding');
    if (!row) throw new CannotRun(`the agent table holds no coding row for ${JSON.stringify(agent)}`);
    const set = efforts[agent] || '';
    return { index: i + 1, agent, llm: row.llm, provider: row.provider, effort: set || row.effort, subagent_effort: set, max_turns: maxTurns };
  });
}

// A benchmark session runs under the sprint session's turn cap, so its
// figures compare with a sprint session's; the sprint session workflow holds
// the cap and its reason.
function turnCap() {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'sprint-session.yml'), 'utf8');
  const match = /^ {2}MAX_TURNS: ([1-9][0-9]*)$/m.exec(workflow);
  if (!match) throw new CannotRun('no MAX_TURNS line in the sprint session workflow');
  return Number(match[1]);
}

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new CannotRun(`no value for {{${key}}}`);
    return values[key];
  });
}

function sessionPrompt(env, out) {
  const files = (env.FILES || '').trim().split(/\s+/).filter(Boolean).map((f) => `\`${f}\``).join(', ');
  return fill(fs.readFileSync(path.join(TEMPLATES, 'session.md'), 'utf8'), { skill: (env.SKILL || '').trim(), files, out });
}

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

function sessionDirs(dir) {
  return fs.readdirSync(dir)
    .map((name) => ({ name, meta: readJson(path.join(dir, name, 'meta.json')) }))
    .filter((s) => s.meta && Number.isInteger(s.meta.index))
    .sort((a, b) => a.meta.index - b.meta.index)
    .map((s) => ({ ...s, path: path.join(dir, s.name) }));
}

// opencode's usage statistics: the first object, depth first, with a numeric
// input and output count. The shape is not yet checked in a run, so a shape
// this does not match shows as unread.
function findTokens(value) {
  if (!value || typeof value !== 'object') return null;
  if (Number.isFinite(value.input) && Number.isFinite(value.output)) {
    const cache = value.cache && typeof value.cache === 'object' ? value.cache : {};
    return { input: value.input, output: value.output, cache_read: cache.read ?? null, cache_write: cache.write ?? null };
  }
  for (const child of Object.values(value)) {
    const found = findTokens(child);
    if (found) return found;
  }
  return null;
}

function tokensOf(usage) {
  if (!usage) return null;
  return usage.agent === 'claude' ? usage.tokens || null : findTokens(usage.stats);
}

const number = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : 'unread');
const minutes = (ms) => (Number.isFinite(ms) ? `${Math.max(1, Math.round(ms / 60000))}m` : 'unread');

function figures(dir) {
  const sessions = sessionDirs(dir);
  if (!sessions.length) throw new CannotRun(`no session folders in ${dir}`);
  const rows = sessions.map(({ meta, path: p }) => {
    const stats = readJson(path.join(p, 'session-stats.json')) || {};
    const tokens = tokensOf(readJson(path.join(p, 'usage.json'))) || {};
    const capped = stats.subtype === 'error_max_turns' ? ', stopped at the turn cap' : '';
    return `| ${meta.index} | ${meta.agent} | \`${meta.provider}/${meta.llm}\` | ${meta.effort} | ${meta.subagent_effort || 'default'} | `
      + `${minutes(stats.duration_ms)} | ${Number.isInteger(stats.num_turns) ? stats.num_turns : 'unread'}${capped} | `
      + `${number(tokens.input)} | ${number(tokens.output)} | ${number(tokens.cache_read)} | ${number(tokens.cache_write)} |`;
  });
  return ['| Session | Agent | LLM | Effort | Subagent effort | Time | Turns | Input tokens | Output tokens | Cache read | Cache write |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |', ...rows, ''].join('\n');
}

function cut(text) {
  if (text === null) return '(none)';
  const bytes = Buffer.from(text, 'utf8');
  return bytes.length <= PART_BYTES ? text : `${bytes.subarray(0, PART_BYTES).toString('utf8')}\n[Cut here: the first ${PART_BYTES} of ${bytes.length} bytes.]`;
}

function comparePrompt(dir) {
  const parts = [fs.readFileSync(path.join(TEMPLATES, 'compare.md'), 'utf8'), '## Figures', '', figures(dir)];
  for (const { meta, path: p } of sessionDirs(dir)) {
    parts.push(`## Session ${meta.index}: ${meta.agent}, \`${meta.provider}/${meta.llm}\``, '', '### Output', '',
      cut(readText(path.join(p, 'output.md'))), '', '### Changes against main', '', '```diff', cut(readText(path.join(p, 'changes.diff'))), '```', '');
  }
  return parts.join('\n');
}

if (require.main === module) {
  const [command, arg] = process.argv.slice(2);
  try {
    if (command === '--plan') process.stdout.write(`matrix=${JSON.stringify(plan(process.env))}\n`);
    else if (command === '--prompt' && arg) process.stdout.write(sessionPrompt(process.env, arg));
    else if (command === '--figures' && arg) process.stdout.write(figures(arg));
    else if (command === '--compare' && arg) process.stdout.write(comparePrompt(arg));
    else throw new CannotRun('usage: benchmark.js --plan | --prompt OUT | --figures DIR | --compare DIR');
  } catch (e) {
    if (!(e instanceof CannotRun)) throw e;
    process.stderr.write(`benchmark.js: ${e.message}\n`);
    process.exit(2);
  }
}

module.exports = { plan, sessionPrompt, figures, comparePrompt, findTokens, MAX_SESSIONS, PART_BYTES, CannotRun };
