#!/usr/bin/env node
/**
 * The steps of the benchmark workflow that read no network: the sessions a
 * benchmark runs, the prompt of each session and of the comparison, and the
 * figures.
 *
 * A benchmark runs one skill on a list of files RUNS_EACH times for each of
 * its two runs inputs, every session on its own runner. A runs input holds
 * an agent, an LLM, and an optional effort: "agent, LLM[, effort]". Each
 * session runs on its runs input's LLM, with the provider of its agent's
 * coding row in the agent table, under the turn cap, and at its runs input's
 * effort, or at the row's effort when the runs input holds none; an effort
 * the runs input holds also holds for the session's subagents. The
 * comparison runs on Claude Code's planning row.
 *
 * Usage, from the repository root:
 *   benchmark.js --plan
 *     Reads SKILL, FILES, RUNS_1, and RUNS_2, and prints the lines skill=,
 *     max_turns=, compare_llm=, compare_effort=, and matrix=<sessions as
 *     JSON>, for GITHUB_OUTPUT. Fails on a skill with no SKILL.md, a file
 *     outside the repository or missing, a runs input with an unknown agent,
 *     a missing LLM or one that is not one word, an unknown effort, or more
 *     than three parts.
 *   benchmark.js --prompt OUT
 *     Prints the session prompt for SKILL and FILES, with OUT as its output
 *     folder.
 *   benchmark.js --figures DIR
 *   benchmark.js --compare DIR
 *     Print the figures: the cost and benefit tables, one column for each
 *     combination of agent, LLM, provider, effort, and subagent effort, then
 *     one row for each session. Or print the comparison prompt: the
 *     instructions, the figures, and each session's output and changes, each
 *     cut at PART_BYTES. DIR holds one folder per session that uploaded its
 *     files; MATRIX, the plan's sessions, adds a row for each session that
 *     did not.
 * Exits 0 on success and 2 when it cannot run.
 * Node standard library only.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { CannotRun } = require('./sprint-plan.js');
const { AGENTS, EFFORTS, TURN_CAP, agentRow, readSessionStats, durationText, capText } = require('./sprint-controller.js');

const ROOT = path.join(__dirname, '..');
const TEMPLATES = path.join(ROOT, '.github', 'benchmark');

// 3 sessions for each runs input: one combination's results vary from run to run,
// and the repeats show how far, so a gap between the two runs inputs can be
// told from that variation. The two runs inputs make 6 sessions, the most one
// benchmark runs: each session of the refactor skill on one file took about
// 10 minutes and 8 million tokens on Claude Code in two local runs on
// 2026-12-15 (estimate). The sessions run at once, so each session adds
// tokens, not time: 6 keeps one benchmark near 48 million tokens, within a
// usage window.
const RUNS_EACH = 3;
const RUNS_INPUTS = ['RUNS_1', 'RUNS_2'];
// Claude Code takes no 'none' effort; its command-line help, read on
// 2026-12-15, lists the other five.
const BENCHMARK_EFFORTS = EFFORTS.filter((e) => e !== 'none');
// The most bytes of each session's output and of its changes the comparison
// prompt holds: 6 sessions of two parts each stay near 480,000 bytes, under
// the comparison LLM's context (estimate: 4 bytes a token for prose, fewer
// for code).
const PART_BYTES = 40000;

const words = (text) => (text || '').trim().split(/\s+/).filter(Boolean);

// The agent matches its key or its name in the agent table, in any case and
// with spaces, hyphens, and underscores left out, so "Claude Code", "claude",
// "claude-code", and "OpenCode" each match; the effort matches in any case.
// The LLM stays as typed, since it must match the provider's own name, and is
// not checked against a list: a session on an LLM its agent's provider does
// not serve fails at its first request. It must be one word of letters,
// digits, and . _ / : [ ] -, so it cannot break the figures' markdown tables.
const squeeze = (text) => text.replace(/[\s_-]+/g, '').toLowerCase();
function runsInput(name, text) {
  const parts = (text || '').split(',').map((part) => part.trim());
  const [agentText, llm = ''] = parts;
  const effort = (parts[2] || '').toLowerCase();
  const said = squeeze(agentText);
  const row = AGENTS.map((key) => agentRow('coding', key)).find((r) => [r.agent, r.name].some((n) => squeeze(n) === said));
  const usage = `${name} is ${JSON.stringify(text || '')}; write "agent, model [, effort]"`;
  if (!row) throw new CannotRun(`${usage}, with the agent one of ${AGENTS.join(', ')}`);
  if (parts.length > 3 || !/^[\w./:[\]-]+$/.test(llm)) throw new CannotRun(usage);
  if (effort && !BENCHMARK_EFFORTS.includes(effort)) throw new CannotRun(`${usage}, with the effort one of ${BENCHMARK_EFFORTS.join(', ')}`);
  return { agent: row.agent, llm, provider: row.provider, effort: effort || row.effort, subagent_effort: effort };
}

function plan(env) {
  const skill = (env.SKILL || '').trim();
  if (!/^[a-z0-9-]+$/.test(skill) || !fs.existsSync(path.join(ROOT, '.agents', 'skills', skill, 'SKILL.md'))) {
    throw new CannotRun(`no skill named ${JSON.stringify(skill)} under .agents/skills/`);
  }
  const files = words(env.FILES);
  if (!files.length) throw new CannotRun('no files');
  for (const file of files) {
    const full = path.resolve(ROOT, file);
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full)) throw new CannotRun(`no file ${JSON.stringify(file)} in the repository`);
  }
  const runs = RUNS_INPUTS.map((name) => runsInput(name, env[name]));
  const sessions = runs.flatMap((run) => Array(RUNS_EACH).fill(run)).map((run, i) => ({ index: i + 1, ...run }));
  const compare = agentRow('planning', 'claude');
  return { skill, max_turns: TURN_CAP, compare_llm: compare.llm, compare_effort: compare.effort, matrix: sessions };
}

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new CannotRun(`no value for {{${key}}}`);
    return values[key];
  });
}

function sessionPrompt(env, out) {
  const files = words(env.FILES).map((f) => `\`${f}\``).join(', ');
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

// Each session the plan ran, with the folder of the files it uploaded, or no
// folder when it uploaded none.
function sessionsIn(dir, matrix) {
  const uploaded = fs.readdirSync(dir)
    .map((name) => ({ path: path.join(dir, name), meta: readJson(path.join(dir, name, 'meta.json')) }))
    .filter((s) => s.meta && Number.isInteger(s.meta.index));
  const byIndex = new Map(uploaded.map((s) => [s.meta.index, s]));
  for (const meta of matrix || []) if (!byIndex.has(meta.index)) byIndex.set(meta.index, { path: null, meta });
  const sessions = [...byIndex.values()].sort((a, b) => a.meta.index - b.meta.index);
  if (!sessions.length) throw new CannotRun(`no sessions in ${dir}`);
  return sessions;
}

// opencode's usage statistics: the first object, depth first, with a numeric
// input and output count. A run on 2026-12-15 held this shape; a shape this
// does not match shows as unread.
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

// The usage file the agent session script writes: Claude Code's modelUsage,
// summed over its models, or opencode's usage statistics.
function tokensOf(usage) {
  if (!usage) return null;
  if (usage.agent === 'opencode') return findTokens(usage.stats);
  const models = Object.values(usage.modelUsage || {});
  if (!models.length) return null;
  const sum = (key) => models.reduce((total, m) => total + (m[key] || 0), 0);
  return { input: sum('inputTokens'), output: sum('outputTokens'), cache_read: sum('cacheReadInputTokens'), cache_write: sum('cacheCreationInputTokens') };
}

// The session's cost at its provider's list prices, as its agent reports it:
// Claude Code's costUSD for each model, summed, or the cost in opencode's
// usage statistics.
function costOf(usage) {
  if (!usage) return null;
  if (usage.agent === 'opencode') return Number.isFinite(usage.stats && usage.stats.cost) ? usage.stats.cost : null;
  const costs = Object.values(usage.modelUsage || {}).map((m) => m.costUSD).filter(Number.isFinite);
  return costs.length ? costs.reduce((total, c) => total + c, 0) : null;
}

// The last findings line the session prompt asks for, as counts.
function findingsOf(output) {
  const lines = [...(output || '').matchAll(/^Findings: A (\d+), B (\d+)[ \t]*$/gm)];
  if (!lines.length) return { a: null, b: null };
  const [, a, b] = lines[lines.length - 1];
  return { a: Number(a), b: Number(b) };
}

// The rounding of the cost and benefit tables: a time under a minute to 5
// seconds and a longer one to 30 seconds, a cost under $1 to 5 cents and a
// larger one to 50 cents, a count of findings to a half. The average rounds
// to the nearest step, and a value halfway between two steps rounds down. The
// spread rounds up, in the average's step, so the range a cell shows holds
// every session's value, give or take half a step.
const minutes = (seconds) => `${Math.round((seconds / 60) * 100) / 100} min`;
const MEASURES = {
  time: { step: (s) => (s < 60 ? 5 : 30), text: (s, mean) => (mean < 60 ? `${Math.round(s)} s` : minutes(s)) },
  cost: { step: (d) => (d < 1 ? 0.05 : 0.5), text: (d) => `$${d.toFixed(2)}` },
  count: { step: () => 0.5, text: (n) => String(n) },
};

// The average of the values a combination's sessions read, and the largest
// distance of one value from it, rounded as MEASURES holds.
function spread(values, measure) {
  const read = values.filter(Number.isFinite);
  if (!read.length) return 'unread';
  const mean = read.reduce((total, v) => total + v, 0) / read.length;
  const step = measure.step(mean);
  const average = Math.ceil(mean / step - 0.5 - 1e-9) * step;
  const distance = Math.ceil(Math.max(...read.map((v) => Math.abs(v - mean))) / step - 1e-9) * step;
  const shown = distance ? `${measure.text(average, mean)} ± ${measure.text(distance, mean)}` : measure.text(average, mean);
  return read.length < values.length ? `${shown} (${read.length} of ${values.length} sessions read)` : shown;
}

// The display name of a model ID: a Claude ID as its family and version,
// without a date ("claude-opus-5-5" is "Opus 5.5", "claude-haiku-4-5-20251001"
// is "Haiku 4.5"), any other ID as its last path part with spaces for hyphens
// ("deepseek-ai/DeepSeek-V4.1-Flash-1214" is "DeepSeek V4.1 Flash 1214"), with
// its first letter in capitals.
function modelName(id) {
  const claude = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(id);
  const name = claude ? `${claude[1]} ${claude[2]}${claude[3] ? `.${claude[3]}` : ''}` : id.split('/').pop().replace(/[-_]+/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// The display name of each provider the agent table holds, as the provider
// writes it; a provider missing here shows its key.
const PROVIDER_NAMES = { anthropic: 'Anthropic', deepinfra: 'DeepInfra' };
const providerName = (key) => PROVIDER_NAMES[key] || key;

// The display name of the model a session's runs input chose: of the models
// the session reports, the one whose ID holds the runs input's LLM, since
// the report also lists each model its subagents ran on, in name order. With
// no such report, the runs input's LLM.
function sessionModel(stats, meta) {
  const reported = (Array.isArray(stats.models) ? stats.models : [])
    .map((id) => (id.startsWith(`${meta.provider}/`) ? id.slice(meta.provider.length + 1) : id));
  return modelName(reported.find((id) => id.includes(meta.llm)) || meta.llm);
}

function sessionFigures({ meta, path: p }) {
  const stats = (p && readSessionStats(p)) || {};
  const usage = p && readJson(path.join(p, 'usage.json'));
  return {
    meta, stats, tokens: tokensOf(usage) || {}, cost: costOf(usage), ...findingsOf(p && readText(path.join(p, 'output.md'))),
    model: sessionModel(stats, meta),
  };
}

// Sessions on the same agent, LLM, provider, effort, and subagent effort form
// one combination, named by the first session's model. The name shows the
// subagent effort when the subagents run at their default, so two
// combinations share a name only when their LLMs are one model typed two ways
// ("opus" and "claude-opus-5-5").
function combinations(rows) {
  const byKey = new Map();
  for (const row of rows) {
    const { agent, llm, provider, effort, subagent_effort: subagentEffort } = row.meta;
    const key = JSON.stringify([agent, llm, provider, effort, subagentEffort]);
    const efforts = subagentEffort ? effort : `${effort}, subagents at default`;
    if (!byKey.has(key)) byKey.set(key, { name: `${agentRow('coding', agent).name} · ${row.model} (${providerName(provider)}) · ${efforts}`, rows: [] });
    byKey.get(key).rows.push(row);
  }
  return [...byKey.values()];
}

const number = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : 'unread');

// A session's new input tokens: the input tokens its provider did not read
// from its cache, which is its input plus its cache writes. Claude Code counts
// text it caches as a cache write. DeepInfra reports no cache writes, as its
// prompt caching documentation, read on 2026-12-15, states, and opencode's
// statistics leave cache reads out of input, as a run on 2026-12-15 showed
// (489,754 input beside 13,037,568 cache read). So the sum means the same on
// either agent, and the report shows it in place of the two raw counts. Text
// sent again after its cache entry expires counts again, so a gap in this
// figure can come from cache misses as well as from more text.
const newInput = (tokens) => (Number.isFinite(tokens.input) ? tokens.input + (tokens.cache_write || 0) : null);

function figures(sessions) {
  const rows = sessions.map(sessionFigures);
  const groups = combinations(rows);
  const table = (lines) => [`| | ${groups.map((g) => g.name).join(' | ')} |`, `| --- |${' --- |'.repeat(groups.length)}`,
    ...lines.map(([label, measure, value]) => `| ${label} | ${groups.map((g) => spread(g.rows.map(value), measure)).join(' | ')} |`)];
  const sessionRows = rows.map(({ meta, stats, tokens, cost, a, b, model }) => {
    const time = Number.isFinite(stats.duration_ms) ? durationText(stats.duration_ms) : 'unread';
    const turns = Number.isInteger(stats.num_turns) ? `${stats.num_turns}${capText(stats)}` : 'unread';
    const findings = Number.isFinite(a) ? `${a} / ${b}` : 'unread';
    return `| ${meta.index} | ${agentRow('coding', meta.agent).name} | ${model} | ${providerName(meta.provider)} | ${meta.effort} | ${meta.subagent_effort || 'default'} | `
      + `${time} | ${turns} | ${Number.isFinite(cost) ? `$${cost.toFixed(2)}` : 'unread'} | ${findings} | `
      + `${number(newInput(tokens))} | ${number(tokens.output)} | ${number(tokens.cache_read)} |`;
  });
  return ['## Cost', '', ...table([
    ['Time', MEASURES.time, (r) => r.stats.duration_ms / 1000],
    ['Cost at list prices', MEASURES.cost, (r) => r.cost],
  ]), '', '## Benefit', '', ...table([
    ['A findings (no decision needed)', MEASURES.count, (r) => r.a],
    ['B findings (decisions for the product manager)', MEASURES.count, (r) => r.b],
  ]), '', '## Sessions', '',
  '| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | A / B findings | New input tokens | Output tokens | Cache read |',
  `|${' --- |'.repeat(13)}`, ...sessionRows, ''].join('\n');
}

function cut(text) {
  if (text === null) return '(none)';
  const bytes = Buffer.from(text, 'utf8');
  return bytes.length <= PART_BYTES ? text : `${bytes.subarray(0, PART_BYTES).toString('utf8')}\n[Cut here: the first ${PART_BYTES} of ${bytes.length} bytes.]`;
}

function comparePrompt(sessions) {
  const parts = [fs.readFileSync(path.join(TEMPLATES, 'compare.md'), 'utf8'), '## Figures', '', figures(sessions)];
  for (const { meta, path: p } of sessions) {
    const read = (file) => (p ? readText(path.join(p, file)) : null);
    parts.push(`## Session ${meta.index}: ${meta.agent}, \`${meta.provider}/${meta.llm}\``, '', '### Output', '',
      cut(read('output.md')), '', '### Changes against main', '', '```diff', cut(read('changes.diff')), '```', '');
  }
  return parts.join('\n');
}

function planLines(env) {
  const { matrix, ...rest } = plan(env);
  return [...Object.entries(rest).map(([key, value]) => `${key}=${value}`), `matrix=${JSON.stringify(matrix)}`, ''].join('\n');
}

if (require.main === module) {
  const [command, arg] = process.argv.slice(2);
  try {
    const matrix = () => (process.env.MATRIX ? JSON.parse(process.env.MATRIX) : []);
    if (command === '--plan') process.stdout.write(planLines(process.env));
    else if (command === '--prompt' && arg) process.stdout.write(sessionPrompt(process.env, arg));
    else if (command === '--figures' && arg) process.stdout.write(figures(sessionsIn(arg, matrix())));
    else if (command === '--compare' && arg) process.stdout.write(comparePrompt(sessionsIn(arg, matrix())));
    else throw new CannotRun('usage: benchmark.js --plan | --prompt OUT | --figures DIR | --compare DIR');
  } catch (e) {
    if (!(e instanceof CannotRun)) throw e;
    process.stderr.write(`benchmark.js: ${e.message}\n`);
    process.exit(2);
  }
}

module.exports = { plan, planLines, sessionPrompt, sessionsIn, figures, comparePrompt, tokensOf, costOf, findingsOf, spread, modelName, providerName, sessionModel, MEASURES, RUNS_EACH, PART_BYTES };
