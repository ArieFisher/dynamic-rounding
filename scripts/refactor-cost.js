#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Cost report for one run of the refactor skill: time and tokens for the
 * orchestrator agent and the find, action, review, and check agents, split
 * into the first pass and fix passes, with the orchestrator agent's first
 * pass and the find, action, and review cost also given per file.
 *
 * On Claude Code it reads the session transcript and its subagent
 * transcripts. On opencode, which sets OPENCODE_SESSION_ID in its shell tool,
 * it reads the session's export and the export of each subagent's child
 * session. --transcript names a Claude Code transcript and overrides
 * OPENCODE_SESSION_ID. Both readers return one shape, and one function
 * measures it. The figures are estimates: a reply's tokens count where the
 * reply's timestamp falls, and the orchestrator agent's time is the run's
 * elapsed time less the time its subagents ran.
 *
 * The refactor skill's Orchestrator agent section states the subagent
 * descriptions this script reads. --batch lists the run's files, joined by
 * commas, and the script prints `Failed: <file>, find subagent not run` after
 * the report for each one with no find subagent since the start time, so a
 * skipped file never reads as a file with no findings. Exits 0 after printing
 * the report, 1 on a usage error, and 2 when it finds no transcript, opencode
 * does not export the session or one of its subagent sessions, or a file of
 * the batch has no find subagent.
 * Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROLES = ['find', 'action', 'review', 'check'];
const failedLine = (file) => `Failed: ${file}, find subagent not run`;
// A file name holds no line break, so one splits the line around its file.
const FAILED_LINE = new RegExp(`^${failedLine('\n').split('\n').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+')}$`, 'm');

function readJsonl(file) {
  const records = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      records.push(JSON.parse(line));
    } catch (_) {
      // A transcript Claude Code is still writing can end in a partial line.
    }
  }
  return records;
}

// The comment on newInput in scripts/benchmark.js holds why input and cache
// writes mean the same on either agent. A reply's usage covers that request
// alone, so the script sums replies; summing a subagent's own running total
// instead would count its whole conversation again on every turn.
function reply(time, { input, cacheWrite, cacheRead, output }) {
  return {
    time,
    context: input + cacheWrite + cacheRead,
    tokens: input + cacheWrite + cacheRead + output,
    cached: cacheRead,
    written: cacheWrite,
  };
}

// A reply split over several records holds the same usage on each, so the
// script counts each reply once, by its request.
function replies(records, since) {
  const seen = new Set();
  const out = [];
  for (const r of records) {
    const usage = r.type === 'assistant' && r.message && r.message.usage;
    if (!usage) continue;
    const key = r.requestId || r.message.id || r.uuid;
    if (seen.has(key)) continue;
    seen.add(key);
    const time = Date.parse(r.timestamp);
    if (time < since) continue;
    out.push(reply(time, {
      input: usage.input_tokens || 0,
      cacheWrite: usage.cache_creation_input_tokens || 0,
      cacheRead: usage.cache_read_input_tokens || 0,
      output: usage.output_tokens || 0,
    }));
  }
  return out;
}

function toolUses(records, since, name) {
  const out = [];
  for (const r of records) {
    if (r.type !== 'assistant' || Date.parse(r.timestamp) < since) continue;
    for (const part of (r.message && r.message.content) || []) {
      if (part.type === 'tool_use' && part.name === name) {
        out.push({ time: Date.parse(r.timestamp), id: part.id, input: part.input || {} });
      }
    }
  }
  return out;
}

function defaultTranscript() {
  const home = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  const dir = path.join(home, 'projects', process.cwd().replace(/[^a-zA-Z0-9]/g, '-'));
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => path.join(dir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return files[0] || null;
}

function sum(list) {
  return list.reduce((acc, r) => ({ tokens: acc.tokens + r.tokens, cached: acc.cached + r.cached, written: acc.written + r.written }), { tokens: 0, cached: 0, written: 0 });
}

// Segment 0 runs from the subagent's start to its last reply before the
// first follow-up message; each later segment runs from a follow-up to its
// last reply. Segment 0 is the first pass and every later segment a fix pass.
function segments(start, sendTimes, list) {
  const bounds = [start, ...sendTimes];
  return bounds.map((from, i) => {
    const to = i + 1 < bounds.length ? bounds[i + 1] : Infinity;
    const inside = list.filter((r) => r.time >= from && r.time < to);
    const end = inside.length ? inside[inside.length - 1].time : from;
    return { replies: inside, ms: end - from, end };
  });
}

function roleAndFile(description) {
  const [word, ...rest] = (description || '').trim().split(/\s+/);
  return { role: ROLES.includes(word) ? word : 'other', file: path.posix.normalize(rest.join(' ')) };
}

// Each reader returns the orchestrator agent's replies and, for each subagent
// started since the start time, its role, file, start, replies, and the times
// of the follow-up messages it received.
function readClaudeCode(transcript, since) {
  const main = readJsonl(transcript);
  // Side-chain records belong to subagents, and the script counts them from
  // each subagent's own file.
  const mainReplies = replies(main.filter((r) => r.isSidechain !== true), since);
  const spawnNames = new Map(toolUses(main, since, 'Agent').map((u) => [u.id, u.input.name]));
  const sends = toolUses(main, since, 'SendMessage');

  const subDir = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  const agents = [];
  for (const f of fs.existsSync(subDir) ? fs.readdirSync(subDir) : []) {
    if (!f.endsWith('.meta.json')) continue;
    const meta = JSON.parse(fs.readFileSync(path.join(subDir, f), 'utf8'));
    const id = f.replace(/^agent-/, '').replace(/\.meta\.json$/, '');
    const records = readJsonl(path.join(subDir, `agent-${id}.jsonl`));
    const start = Math.min(...records.map((r) => Date.parse(r.timestamp)).filter((t) => !Number.isNaN(t)));
    if (!(start >= since)) continue;
    const name = spawnNames.get(meta.toolUseId);
    const sendTimes = sends
      .filter((s) => [id, name].includes(String(s.input.to || '').split(' ')[0]))
      .map((s) => s.time);
    agents.push({ ...roleAndFile(meta.description), start, replies: replies(records, since), sendTimes });
  }
  return { mainReplies, agents };
}

// An export holds the session's whole conversation, tool output included, so
// the buffer allows 256 MiB, an estimate well above a 10-file run. An export
// past it or past 60 seconds reads as failed; a local export took under a
// second. --standalone reads the database without opencode's background
// service, as the session runner does. A run of opencode 2.5.1 on 2026-12-15,
// on a stand-in provider, showed this script reading its own session from
// inside a running session started as the runner starts one, standalone and
// archived, and showed the facts the opencode functions below rest on.
function exportOpencodeSession(id) {
  const result = childProcess.spawnSync('opencode', ['session', 'export', id, '--standalone'],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 60000 });
  if (result.status !== 0) return null;
  try {
    return JSON.parse(result.stdout);
  } catch (_) {
    return null;
  }
}

// opencode counts reasoning apart from output, where Claude Code counts it in
// output, so the reply adds the two.
function opencodeReplies(session, since) {
  return (session.messages || [])
    .filter((m) => m.type === 'assistant' && m.tokens)
    .map((m) => reply(m.time.completed || m.time.created, {
      input: m.tokens.input || 0,
      cacheWrite: (m.tokens.cache && m.tokens.cache.write) || 0,
      cacheRead: (m.tokens.cache && m.tokens.cache.read) || 0,
      output: (m.tokens.output || 0) + (m.tokens.reasoning || 0),
    }))
    .filter((r) => r.time >= since);
}

// Each subagent is a child session titled with the description of the call
// that started it. A follow-up is a later call that names the child's session
// identifier. Each call's result holds the child's identifier, and opencode
// lists top-level sessions alone, so the parent's calls are the one list of
// children.
function subagentCalls(parent, since) {
  const calls = [];
  for (const m of parent.messages || []) {
    for (const part of m.content || []) {
      const state = part.type === 'tool' && part.name === 'subagent' && part.state;
      if (!state) continue;
      const followUp = state.input && state.input.sessionID;
      const child = followUp || (state.metadata && state.metadata.sessionID);
      const time = (part.time && part.time.created) || (m.time && m.time.created);
      if (child && time >= since) calls.push({ child, time, followUp: Boolean(followUp) });
    }
  }
  return calls;
}

// Returns null when a session does not export.
function readOpencode(sessionId, since) {
  const parent = exportOpencodeSession(sessionId);
  if (!parent) return null;
  const calls = subagentCalls(parent, since);
  const agents = [];
  for (const id of new Set(calls.map((c) => c.child))) {
    const child = exportOpencodeSession(id);
    if (!child) return null;
    const start = child.info.time.created;
    if (!(start >= since)) continue;
    agents.push({
      ...roleAndFile(child.info.title),
      start,
      replies: opencodeReplies(child, since),
      sendTimes: calls.filter((c) => c.child === id && c.followUp).map((c) => c.time),
    });
  }
  return { mainReplies: opencodeReplies(parent, since), agents };
}

function measure({ session, since, findings }) {
  const { mainReplies } = session;
  const agents = session.agents.map((a) => ({ ...a, segs: segments(a.start, a.sendTimes, a.replies) }));
  const finds = agents.filter((a) => a.role === 'find').sort((a, b) => a.start - b.start);
  if (!finds.length) return null;

  // A file's fix interval runs from the end of its review's first round to
  // the next file's find subagent, or to the check subagent after the last
  // file. The orchestrator agent's turns after the check also count as fixes.
  const check = agents.find((a) => a.role === 'check');
  const lastTime = Math.max(...mainReplies.map((r) => r.time), ...agents.flatMap((a) => a.segs.map((s) => s.end)));
  const fileEnds = finds.map((a, i) => (i + 1 < finds.length ? finds[i + 1].start : (check ? check.start : Infinity)));
  const reviewOf = (file) => agents.find((b) => b.role === 'review' && b.file === file);
  const fixIntervals = finds.map((a, i) => {
    const review = reviewOf(a.file);
    return [review ? review.segs[0].end : fileEnds[i], fileEnds[i]];
  });
  if (check) fixIntervals.push([check.segs[0].end, Infinity]);
  const isFix = (time) => fixIntervals.some(([from, to]) => time >= from && time < to);
  const fixMs = fixIntervals.reduce((t, [from, to]) => t + Math.max(0, Math.min(to, lastTime) - from), 0);
  const subMs = (first) => agents.reduce((acc, a) => acc + a.segs.filter((_, i) => (i === 0) === first).reduce((t, s) => t + s.ms, 0), 0);

  const firstRows = [];
  const fixRows = [];
  const orchestratorAgentFirst = mainReplies.filter((r) => !isFix(r.time));
  const orchestratorAgentFixes = mainReplies.filter((r) => isFix(r.time));
  firstRows.push({ role: 'orchestrator agent', pass: 'first', runs: 1, ms: Math.max(0, lastTime - since - fixMs - subMs(true)), ...sum(orchestratorAgentFirst) });
  if (orchestratorAgentFixes.length) {
    fixRows.push({ role: 'orchestrator agent', pass: 'fixes', runs: 1, ms: Math.max(0, fixMs - subMs(false)), ...sum(orchestratorAgentFixes) });
  }
  for (const role of [...ROLES, 'other']) {
    const mine = agents.filter((a) => a.role === role);
    if (!mine.length) continue;
    firstRows.push({ role, pass: 'first', runs: mine.length, ms: mine.reduce((t, a) => t + a.segs[0].ms, 0), ...sum(mine.flatMap((a) => a.segs[0].replies)) });
    const fixes = mine.filter((a) => a.segs.length > 1);
    if (fixes.length) {
      const segs = fixes.flatMap((a) => a.segs.slice(1));
      fixRows.push({ role, pass: 'fixes', runs: fixes.length, ms: segs.reduce((t, s) => t + s.ms, 0), ...sum(segs.flatMap((s) => s.replies)) });
    }
  }
  const rows = [...firstRows, ...fixRows];

  const firstTokens = (agent) => (agent ? sum(agent.segs[0].replies).tokens : 0);
  const files = finds.map((a, i) => {
    const window = orchestratorAgentFirst.filter((r) => r.time >= a.start && r.time < fileEnds[i]);
    return {
      file: a.file,
      lines: countLines(a.file),
      findings: countFindings(findings, a.file),
      turns: window.length,
      context: window.length ? window[0].context : 0,
      orchestratorAgent: sum(window).tokens,
      find: firstTokens(a),
      action: firstTokens(agents.find((b) => b.role === 'action' && b.file === a.file)),
      review: firstTokens(reviewOf(a.file)),
    };
  });
  const setup = orchestratorAgentFirst.filter((r) => r.time < finds[0].start);
  return { rows, files, setup: { turns: setup.length, tokens: sum(setup).tokens }, elapsed: lastTime - since };
}

function countLines(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    return String(text.split('\n').length - (text.endsWith('\n') ? 1 : 0));
  } catch (_) {
    return '?';
  }
}

function countFindings(prefix, file) {
  if (!prefix) return '?';
  try {
    const lines = fs.readFileSync(`${prefix}${file.split('/').join('-')}.md`, 'utf8').split('\n');
    const count = (g) => lines.filter((l) => new RegExp(`\\[${g}\\]\\s*$`).test(l)).length;
    return `${count('A')} A / ${count('B')} B`;
  } catch (_) {
    return '?';
  }
}

function tokens(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
}

function minutes(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return '<1 min';
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}

function percent(part, whole) {
  return whole ? `${Math.round((100 * part) / whole)}%` : '-';
}

function table(header, body) {
  const all = [header, ...body];
  const widths = header.map((_, i) => Math.max(...all.map((r) => String(r[i]).length)));
  return all.map((r) => r.map((c, i) => String(c).padEnd(widths[i])).join('  ').trimEnd()).join('\n');
}

function format(result, label) {
  const { rows, files, setup, elapsed } = result;
  const total = sum(rows);
  const byPass = ['first', 'fixes'].map((pass) => {
    const mine = rows.filter((r) => r.pass === pass);
    const t = sum(mine);
    const ms = mine.reduce((acc, r) => acc + r.ms, 0);
    return [pass, '-', '-', minutes(ms), tokens(t.tokens), percent(t.cached, t.tokens), percent(t.written, t.tokens)];
  }).filter((r) => r[4] !== '0');
  const header = ['Agent', 'Pass', 'Runs', 'Time', 'Tokens', 'Cached', 'Written'];
  return [
    `Refactor cost${label ? `: ${label}` : ''}, ${files.length} files (estimates)`,
    `Elapsed ${minutes(elapsed)} · ${tokens(total.tokens)} tokens · ${percent(total.cached, total.tokens)} cached · ${percent(total.written, total.tokens)} written`,
    '',
    'By agent and pass',
    table(header, rows.map((r) => [r.role, r.pass, r.runs, minutes(r.ms), tokens(r.tokens), percent(r.cached, r.tokens), percent(r.written, r.tokens)])),
    '',
    'By pass',
    table(header, byPass),
    '',
    `Orchestrator agent, first pass, by file (setup before the first file: ${setup.turns} turns, ${tokens(setup.tokens)})`,
    table(['File', 'Lines', 'Turns', 'Context at start', 'Tokens'],
      files.map((f) => [f.file, f.lines, f.turns, tokens(f.context), tokens(f.orchestratorAgent)])),
    '',
    'Find, action, and review, by file',
    table(['File', 'Lines', 'Findings', 'Find', 'Action', 'Review'],
      files.map((f) => [f.file, f.lines, f.findings, tokens(f.find), tokens(f.action), tokens(f.review)])),
  ].join('\n');
}

function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--since', '--batch', '--label', '--findings', '--transcript'].includes(argv[i]) || argv[i + 1] === undefined) {
      process.stderr.write(`Usage: node scripts/refactor-cost.js --since <UTC start time> --batch <file,file,...> [--label <text>] [--findings <prefix>] [--transcript <file>]\n`);
      return 1;
    }
    args[argv[i].slice(2)] = argv[i + 1];
  }
  const batch = (args.batch || '').split(',').map((f) => f.trim()).filter(Boolean).map(path.posix.normalize);
  if (!batch.length) {
    process.stderr.write('refactor-cost: --batch needs the run\'s files, joined by commas\n');
    return 1;
  }
  const since = Date.parse(args.since);
  if (Number.isNaN(since)) {
    process.stderr.write('refactor-cost: --since needs a time such as 2026-11-29T15:04:00Z\n');
    return 1;
  }
  const opencodeId = !args.transcript && process.env.OPENCODE_SESSION_ID;
  let session;
  if (opencodeId) {
    session = readOpencode(opencodeId, since);
    if (!session) {
      process.stderr.write(`refactor-cost: opencode did not export session ${opencodeId} or one of its subagent sessions\n`);
      return 2;
    }
  } else {
    const transcript = args.transcript || defaultTranscript();
    if (!transcript || !fs.existsSync(transcript)) {
      process.stderr.write('refactor-cost: no session transcript found; pass --transcript\n');
      return 2;
    }
    session = readClaudeCode(transcript, since);
  }
  const result = measure({ session, since, findings: args.findings });
  if (result) process.stdout.write(`${format(result, args.label)}\n`);
  const found = new Set(result ? result.files.map((f) => f.file) : []);
  const skipped = batch.filter((file) => !found.has(file));
  for (const file of skipped) process.stdout.write(`${failedLine(file)}\n`);
  return skipped.length ? 2 : 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { main, FAILED_LINE, readJsonl, defaultTranscript, exportOpencodeSession, subagentCalls };
