#!/usr/bin/env node
/**
 * Self-test for scripts/refactor-cost.js, the refactor skill's cost report.
 *
 * Builds an invented session transcript with two files, a review that runs
 * two rounds, and a subagent from before the run, then compares the report
 * with an answer worked out by hand from the timeline below. The last cases
 * check the exit codes.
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

function reply(clock, request, cacheRead, output = 0, tools = []) {
  return {
    type: 'assistant',
    timestamp: at(clock),
    requestId: request,
    message: {
      usage: { input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: cacheRead, output_tokens: output },
      content: tools.map(([name, id, input]) => ({ type: 'tool_use', name, id, input })),
    },
  };
}

function writeJsonl(file, records, tail = '') {
  fs.writeFileSync(file, records.map((r) => JSON.stringify(r)).join('\n') + '\n' + tail);
}

function subagent(id, description, start, records) {
  fs.writeFileSync(path.join(subDir, `agent-${id}.meta.json`), JSON.stringify({ description, toolUseId: `use-${id}` }));
  const marked = records.map((r) => ({ ...r, isSidechain: true }));
  writeJsonl(path.join(subDir, `agent-${id}.jsonl`), [{ type: 'user', timestamp: at(start), isSidechain: true }, ...marked]);
}

const transcript = path.join(dir, 'session.jsonl');
const subDir = path.join(dir, 'session', 'subagents');
fs.mkdirSync(subDir, { recursive: true });

// The run starts at 10:00:00. The 09:59 reply and the 09:58 subagent sit
// before it, and the duplicate m2 record repeats one reply's usage.
writeJsonl(transcript, [
  reply('09:59:00', 'm0', 1000),
  reply('10:00:30', 'm1', 1000),
  reply('10:05:30', 'm2', 1500),
  reply('10:05:30', 'm2', 1500),
  reply('10:06:00', 'm3', 1600),
  reply('10:10:30', 'm4', 1700),
  reply('10:13:30', 'm5', 2000),
  reply('10:15:30', 'm6', 2100, 0, [['Agent', 'use-rv', { name: 'rev' }]]),
  reply('10:21:00', 'm7', 2500),
  reply('10:22:00', 'm8', 2600, 0, [['SendMessage', 'send-1', { to: 'rev' }]]),
  reply('10:26:00', 'm9', 2700, 300),
], '{"type":"assist');

subagent('old', 'find old.js', '09:58:00', [reply('09:58:30', 'o1', 9000)]);
subagent('fa', 'find src/a.js', '10:01:00', [reply('10:02:00', 'fa1', 10000), reply('10:05:00', 'fa2', 25000, 10000)]);
subagent('aa', 'action src/a.js', '10:06:10', [reply('10:10:10', 'aa1', 40000)]);
subagent('fb', 'find src/b.js', '10:11:00', [reply('10:13:00', 'fb1', 5000)]);
subagent('ab', 'action src/b.js', '10:14:00', [reply('10:15:00', 'ab1', 8000)]);
subagent('rv', 'review', '10:16:00', [reply('10:20:00', 'rv1', 30000), reply('10:25:00', 'rv2', 31000)]);

fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'src', 'a.js'), '1\n2\n3\n');
fs.mkdirSync(path.join(dir, 'private'));
fs.writeFileSync(path.join(dir, 'private', 'run-a.js.md'), 'one [A]\ntwo [A]\nthree [B]\n');

function run(args) {
  return childProcess.spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
}

function check(name, actual, expected) {
  if (actual === expected) return;
  failures += 1;
  process.stderr.write(`FAIL ${name}\n--- expected\n${expected}\n--- actual\n${actual}\n`);
}

const squeeze = (text) => text.split('\n').map((l) => l.replace(/ {2,}/g, ' ').trimEnd()).join('\n');

const report = run(['--since', at('10:00:00'), '--label', 'test run', '--findings', 'private/run-', '--transcript', transcript]);
check('report exit code', report.status, 0);
check('report text', squeeze(report.stdout), [
  'Refactor cost: test run, 2 files (estimates)',
  'Elapsed 26 min · 177k tokens · 94% cached',
  '',
  'By agent and pass',
  'Agent Pass Runs Time Tokens Cached',
  'orchestrator first 1 5 min 10k 100%',
  'find first 2 6 min 50k 80%',
  'action first 2 5 min 48k 100%',
  'review first 1 4 min 30k 100%',
  'orchestrator fixes 1 3 min 8k 96%',
  'review fixes 1 3 min 31k 100%',
  '',
  'By pass',
  'Agent Pass Runs Time Tokens Cached',
  'first - - 20 min 138k 93%',
  'fixes - - 6 min 39k 99%',
  '',
  'Orchestrator, first pass, by file (setup before the first file: 1 turns, 1k)',
  'File Lines Turns Context at start Tokens',
  'src/a.js 3 3 2k 5k',
  'src/b.js ? 2 2k 4k',
  '',
  'Find and action, by file',
  'File Lines Findings Find Action',
  'src/a.js 3 2 A / 1 B 45k 40k',
  'src/b.js ? ? 5k 8k',
  '',
].join('\n'));

const empty = run(['--since', at('11:00:00'), '--transcript', transcript]);
check('no find subagent since the start exits 2', empty.status, 2);
check('missing transcript exits 2', run(['--since', at('10:00:00'), '--transcript', path.join(dir, 'none.jsonl')]).status, 2);
check('unreadable start time exits 1', run(['--since', 'soon', '--transcript', transcript]).status, 1);
check('unknown option exits 1', run(['--start', at('10:00:00')]).status, 1);

fs.rmSync(dir, { recursive: true, force: true });
if (failures) {
  process.stderr.write(`${failures} case(s) failed\n`);
  process.exit(1);
}
process.stdout.write('refactor-cost: all cases pass\n');
