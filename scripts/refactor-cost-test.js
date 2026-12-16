#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for scripts/refactor-cost.js, the script that writes the refactor
 * skill's cost report.
 *
 * Builds one invented run with two files, a review per file, one of which
 * runs two rounds, a check, and a subagent from before the run. It writes the
 * run as a Claude Code session transcript and as opencode session exports,
 * which a stand-in opencode command prints, then compares each report with
 * one answer worked out by hand from the timeline below. The last cases check
 * the exit codes.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, 'refactor-cost.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refactor-cost-test-'));
let failures = 0;

function at(clock) {
  return `2026-11-29T${clock}Z`;
}

// The run starts at 10:00:00. The 09:59 reply and the 09:58 subagent sit
// before it. Fix intervals: 10:11-10:12 after file a's review, 10:18-10:21
// after file b's review's first round, and 10:24 to the end after the check.
// Reply fa1 holds the run's one cache write. Each reply is its time, its
// request, its cache reads, its output, its reasoning, and its cache writes;
// Claude Code counts reasoning in output. The orchestrator agent starts rvb
// in m6 and sends it a follow-up in m7.
const MAIN = [
  ['09:59:00', 'm0', 1000],
  ['10:00:30', 'm1', 1000],
  ['10:05:30', 'm2', 1500],
  ['10:08:30', 'm3', 1600],
  ['10:11:30', 'm4', 1700],
  ['10:13:30', 'm5', 2000],
  ['10:15:30', 'm6', 2100],
  ['10:18:30', 'm7', 2200],
  ['10:20:45', 'm8', 2300],
  ['10:25:00', 'm9', 2400, 200, 100],
];
const SUBAGENTS = [
  ['old', 'find old.js', '09:58:00', [['09:58:30', 'o1', 9000]]],
  ['fa', 'find src/a.js', '10:01:00', [['10:02:00', 'fa1', 5000, 0, 0, 5000], ['10:05:00', 'fa2', 25000, 10000]]],
  ['aa', 'action src/a.js', '10:06:00', [['10:08:00', 'aa1', 40000]]],
  ['rva', 'review src/a.js', '10:09:00', [['10:11:00', 'rva1', 30000]]],
  ['fb', 'find src/b.js', '10:12:00', [['10:13:00', 'fb1', 5000]]],
  ['ab', 'action src/b.js', '10:14:00', [['10:15:00', 'ab1', 8000]]],
  ['rvb', 'review src/b.js', '10:16:00', [['10:18:00', 'rvb1', 20000], ['10:20:30', 'rvb2', 21000]]],
  ['ck', 'check', '10:21:00', [['10:24:00', 'ck1', 15000]]],
];

function writeJsonl(file, records, tail = '') {
  fs.writeFileSync(file, records.map((r) => JSON.stringify(r)).join('\n') + '\n' + tail);
}

function claudeReply([clock, request, cacheRead, output = 0, reasoning = 0, cacheWrite = 0], tools = []) {
  return {
    type: 'assistant',
    timestamp: at(clock),
    requestId: request,
    message: {
      usage: { input_tokens: 0, cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead, output_tokens: output + reasoning },
      content: tools.map(([name, id, input]) => ({ type: 'tool_use', name, id, input })),
    },
  };
}

const transcript = path.join(dir, 'session.jsonl');
const subDir = path.join(dir, 'session', 'subagents');
fs.mkdirSync(subDir, { recursive: true });
const claudeTools = {
  m6: [['Agent', 'use-rvb', { name: 'revb' }]],
  m7: [['SendMessage', 'send-1', { to: 'revb' }]],
};
const mainRecords = MAIN.map((row) => claudeReply(row, claudeTools[row[1]]));
// The transcript also holds a second record of m2, which repeats its usage,
// and ends in a partial line.
writeJsonl(transcript, [...mainRecords.slice(0, 3), mainRecords[2], ...mainRecords.slice(3)], '{"type":"assist');
for (const [id, description, start, rows] of SUBAGENTS) {
  fs.writeFileSync(path.join(subDir, `agent-${id}.meta.json`), JSON.stringify({ description, toolUseId: `use-${id}` }));
  const marked = rows.map((row) => ({ ...claudeReply(row), isSidechain: true }));
  writeJsonl(path.join(subDir, `agent-${id}.jsonl`), [{ type: 'user', timestamp: at(start), isSidechain: true }, ...marked]);
}

// opencode: one export per session, which the stand-in command prints. The
// parent's calls start each subagent at its start time, each call sitting in
// the latest reply at or before it, so m7 holds the follow-up to rvb and m1
// a follow-up to old, which started before the run. A follow-up call holds
// the child's identifier in its input alone. A reply counts at its
// completion, and each one starts 90 seconds before it, so m1 starts before
// the run. The parent's export also holds a message with no time, whose
// call has no time either, so it counts for no subagent.
function opencodeMessage([clock, request, cacheRead, output = 0, reasoning = 0, cacheWrite = 0], content = []) {
  return {
    id: request,
    type: 'assistant',
    time: { created: Date.parse(at(clock)) - 90000, completed: Date.parse(at(clock)) },
    tokens: { input: 0, output, reasoning, cache: { read: cacheRead, write: cacheWrite } },
    content,
  };
}

function subagentCall(clock, child, followUp) {
  return {
    type: 'tool',
    name: 'subagent',
    time: { created: Date.parse(at(clock)) },
    state: followUp ? { input: { sessionID: child } } : { input: {}, metadata: { sessionID: child } },
  };
}

const exportsDir = path.join(dir, 'opencode-exports');
fs.mkdirSync(exportsDir);
const calls = [...SUBAGENTS.map(([id, , start]) => [start, id, false]), ['10:00:45', 'old', true], ['10:18:30', 'rvb', true]];
const replyOf = (clock) => (MAIN.filter((row) => row[0] <= clock).pop() || MAIN[0])[1];
const parentMessages = MAIN.map((row) => opencodeMessage(row, calls
  .filter(([clock]) => replyOf(clock) === row[1])
  .map(([clock, child, followUp]) => subagentCall(clock, child, followUp))));
const writeExport = (id, info, messages) => fs.writeFileSync(path.join(exportsDir, `${id}.json`), JSON.stringify({ info: { id, ...info }, messages }));
writeExport('ses_parent', { title: 'Refactor run', time: { created: Date.parse(at('09:58:50')) } }, [{ type: 'user', time: { created: Date.parse(at('09:58:50')) } }, ...parentMessages,
  { type: 'synthetic', content: [{ type: 'tool', name: 'shell', state: {} }, { type: 'tool', name: 'subagent', state: { input: { sessionID: 'ck' } } }] }]);
for (const [id, description, start, rows] of SUBAGENTS) {
  const created = Date.parse(at(start));
  writeExport(id, { parentID: 'ses_parent', title: description, time: { created } }, [{ type: 'user', time: { created } }, ...rows.map((row) => opencodeMessage(row))]);
}
const binDir = path.join(dir, 'bin');
fs.mkdirSync(binDir);
fs.writeFileSync(path.join(binDir, 'opencode'), [
  '#!/usr/bin/env node',
  `const file = require('path').join(${JSON.stringify(exportsDir)}, process.argv[4] + '.json');`,
  "const ok = process.argv[2] === 'session' && process.argv[3] === 'export' && process.argv[5] === '--standalone' && require('fs').existsSync(file);",
  "if (ok) process.stdout.write(require('fs').readFileSync(file, 'utf8')); else process.exitCode = 1;",
  '',
].join('\n'), { mode: 0o755 });

fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'src', 'a.js'), '1\n2\n3\n');
fs.mkdirSync(path.join(dir, 'private'));
fs.writeFileSync(path.join(dir, 'private', 'run-src-a.js.md'), 'one [A]\ntwo [A]\nthree [B]\n');

function run(args, opencodeSession) {
  const env = { ...process.env, PATH: `${binDir}${path.delimiter}${process.env.PATH}` };
  delete env.OPENCODE_SESSION_ID;
  if (opencodeSession) env.OPENCODE_SESSION_ID = opencodeSession;
  return childProcess.spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8', env });
}

function check(name, actual, expected) {
  if (actual === expected) return;
  failures += 1;
  process.stderr.write(`FAIL ${name}\n--- expected\n${expected}\n--- actual\n${actual}\n`);
}

const squeeze = (text) => text.split('\n').map((l) => l.replace(/ {2,}/g, ' ').trimEnd()).join('\n');

const REPORT = [
  'Refactor cost: test run, 2 files (estimates)',
  'Elapsed 25 min · 201k tokens · 92% cached · 2% written',
  '',
  'By agent and pass',
  'Agent Pass Runs Time Tokens Cached Written',
  'orchestrator agent first 1 5 min 8k 100% 0%',
  'find first 2 5 min 50k 70% 10%',
  'action first 2 3 min 48k 100% 0%',
  'review first 2 4 min 50k 100% 0%',
  'check first 1 3 min 15k 100% 0%',
  'orchestrator agent fixes 1 3 min 9k 97% 0%',
  'review fixes 1 2 min 21k 100% 0%',
  '',
  'By pass',
  'Agent Pass Runs Time Tokens Cached Written',
  'first - - 20 min 171k 91% 3%',
  'fixes - - 5 min 30k 99% 0%',
  '',
  'Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 1k)',
  'File Lines Turns Context at start Tokens',
  'src/a.js 3 2 2k 3k',
  'src/b.js ? 2 2k 4k',
  '',
  'Find, action, and review, by file',
  'File Lines Findings Find Action Review',
  'src/a.js 3 2 A / 1 B 45k 40k 30k',
  'src/b.js ? ? 5k 8k 20k',
  '',
].join('\n');

const BATCH = ['--batch', 'src/a.js,src/b.js'];
const REPORT_ARGS = ['--since', at('10:00:00'), ...BATCH, '--label', 'test run', '--findings', 'private/run-'];
for (const [name, args, opencodeSession] of [
  ['a Claude Code run with two files', [...REPORT_ARGS, '--transcript', transcript]],
  ['an opencode run with two files', REPORT_ARGS, 'ses_parent'],
]) {
  const report = run(args, opencodeSession);
  check(`${name} exits 0`, report.status, 0);
  check(`${name} prints the report worked out by hand`, squeeze(report.stdout), REPORT);
}

// ## Files of the batch with no find subagent
// Each row: the batch, the start time, the failed lines, and the exit status.
for (const [name, batch, since, failed, status] of [
  ['a third file with no find subagent: its failed line', 'src/a.js,src/b.js,src/c.js', '10:00:00', ['Failed: src/c.js, find subagent not run'], 2],
  ['a batch file written with a leading ./: no failed line', './src/a.js,src/b.js', '10:00:00', [], 0],
  ['no find subagent since the start: a failed line for each file', 'src/a.js,src/b.js', '11:00:00', ['Failed: src/a.js, find subagent not run', 'Failed: src/b.js, find subagent not run'], 2],
]) {
  const out = run(['--since', at(since), '--batch', batch, '--transcript', transcript]);
  check(`${name}: exit status`, out.status, status);
  check(`${name}: failed lines`, out.stdout.split('\n').filter((l) => l.startsWith('Failed: ')).join('\n'), failed.join('\n'));
}

check('missing transcript exits 2', run(['--since', at('10:00:00'), ...BATCH, '--transcript', path.join(dir, 'none.jsonl')]).status, 2);
check('an opencode session that does not export exits 2', run(['--since', at('10:00:00'), ...BATCH], 'ses_none').status, 2);
fs.rmSync(path.join(exportsDir, 'ck.json'));
check('an opencode subagent session that does not export exits 2', run(['--since', at('10:00:00'), ...BATCH], 'ses_parent').status, 2);
check('unreadable start time exits 1', run(['--since', 'soon', ...BATCH, '--transcript', transcript]).status, 1);
check('no batch exits 1', run(['--since', at('10:00:00'), '--transcript', transcript]).status, 1);
check('unknown option exits 1', run(['--start', at('10:00:00')]).status, 1);

fs.rmSync(dir, { recursive: true, force: true });
if (failures) {
  process.stderr.write(`${failures} case(s) failed\n`);
  process.exit(1);
}
process.stdout.write('refactor-cost: all cases pass\n');
