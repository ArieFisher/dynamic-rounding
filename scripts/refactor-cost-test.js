#!/usr/bin/env node
/**
 * Self-test for scripts/refactor-cost.js, the script that writes the refactor
 * skill's cost report.
 *
 * Builds an invented session transcript with two files, a review per file,
 * one of which runs two rounds, a check, and a subagent from before the run, then compares the report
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

function reply(clock, request, cacheRead, output = 0, tools = [], cacheWrite = 0) {
  return {
    type: 'assistant',
    timestamp: at(clock),
    requestId: request,
    message: {
      usage: { input_tokens: 0, cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead, output_tokens: output },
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
// before it, and the duplicate m2 record repeats one reply's usage. Fix
// intervals: 10:11-10:12 after file a's review, 10:18-10:21 after file b's
// review's first round, and 10:24 to the end after the check. Reply fa1
// holds the run's one cache write.
writeJsonl(transcript, [
  reply('09:59:00', 'm0', 1000),
  reply('10:00:30', 'm1', 1000),
  reply('10:05:30', 'm2', 1500),
  reply('10:05:30', 'm2', 1500),
  reply('10:08:30', 'm3', 1600),
  reply('10:11:30', 'm4', 1700),
  reply('10:13:30', 'm5', 2000),
  reply('10:15:30', 'm6', 2100, 0, [['Agent', 'use-rvb', { name: 'revb' }]]),
  reply('10:18:30', 'm7', 2200, 0, [['SendMessage', 'send-1', { to: 'revb' }]]),
  reply('10:20:45', 'm8', 2300),
  reply('10:25:00', 'm9', 2400, 300),
], '{"type":"assist');

subagent('old', 'find old.js', '09:58:00', [reply('09:58:30', 'o1', 9000)]);
subagent('fa', 'find src/a.js', '10:01:00', [reply('10:02:00', 'fa1', 5000, 0, [], 5000), reply('10:05:00', 'fa2', 25000, 10000)]);
subagent('aa', 'action src/a.js', '10:06:00', [reply('10:08:00', 'aa1', 40000)]);
subagent('rva', 'review src/a.js', '10:09:00', [reply('10:11:00', 'rva1', 30000)]);
subagent('fb', 'find src/b.js', '10:12:00', [reply('10:13:00', 'fb1', 5000)]);
subagent('ab', 'action src/b.js', '10:14:00', [reply('10:15:00', 'ab1', 8000)]);
subagent('rvb', 'review src/b.js', '10:16:00', [reply('10:18:00', 'rvb1', 20000), reply('10:20:30', 'rvb2', 21000)]);
subagent('ck', 'check', '10:21:00', [reply('10:24:00', 'ck1', 15000)]);

fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'src', 'a.js'), '1\n2\n3\n');
fs.mkdirSync(path.join(dir, 'private'));
fs.writeFileSync(path.join(dir, 'private', 'run-src-a.js.md'), 'one [A]\ntwo [A]\nthree [B]\n');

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
check('a run with two files exits 0', report.status, 0);
check('a run with two files prints the report worked out by hand', squeeze(report.stdout), [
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
