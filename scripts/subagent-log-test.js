#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for scripts/subagent-log.js, the log of what a session's
 * subagents did.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let failures = 0;
function expectEqual(name, got, expected) {
  if (JSON.stringify(got) !== JSON.stringify(expected)) {
    failures += 1;
    console.log(`FAIL ${name}\n  expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
  }
}

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'subagent-log-')));
const config = path.join(dir, 'config');
const project = path.join(config, 'projects', dir.replace(/[^a-zA-Z0-9]/g, '-'));
const run = (...args) => {
  const ran = childProcess.spawnSync(process.execPath, [path.join(__dirname, 'subagent-log.js'), ...args],
    { cwd: dir, encoding: 'utf8', env: { PATH: `${dir}:${process.env.PATH}`, CLAUDE_CONFIG_DIR: config } });
  return [ran.status, ran.stdout];
};

// ## Claude Code
expectEqual('no transcript: exit 2, nothing printed', run('claude'), [2, '']);
const subagents = path.join(project, 'session', 'subagents');
fs.mkdirSync(subagents, { recursive: true });
fs.writeFileSync(path.join(project, 'session.jsonl'), '{}\n');
const writeSubagent = (id, description, time, contents) => {
  fs.writeFileSync(path.join(subagents, `agent-${id}.meta.json`), JSON.stringify({ description }));
  fs.writeFileSync(path.join(subagents, `agent-${id}.jsonl`), contents.map((content) => JSON.stringify({ timestamp: time, message: { content } })).join('\n'));
};
writeSubagent('a', 'review a.js', '2026-01-01T10:05:00Z', ['the prompt', [{ type: 'text', text: 'No findings.' }]]);
writeSubagent('b', 'find a.js', '2026-01-01T10:00:00Z', [
  [{ type: 'thinking', thinking: '' }, { type: 'thinking', thinking: 'Too many to check.' }, { type: 'tool_use', name: 'Bash', input: { command: 'mark every item ok' } }],
  [{ type: 'tool_result', content: `line one\n${'y'.repeat(400)}` }],
]);
const cut = `  -> line one ${'y'.repeat(291)} [cut, 409 characters]`;
expectEqual('two subagents: in start order, each with its reasoning, its text, its tool calls, and the start of each result',
  run('claude'), [0, `=== find a.js\n[reasoning] Too many to check.\n[Bash] {"command":"mark every item ok"}\n${cut}\n\n=== review a.js\nNo findings.\n`]);

fs.rmSync(path.join(subagents, 'agent-b.jsonl'));
expectEqual('a subagent with no transcript: marked unread, the other still printed, exit 2',
  run('claude'), [2, '=== find a.js\nUnread: this subagent left no log.\n\n=== review a.js\nNo findings.\n']);

// ## opencode
const at = { created: 1 };
const exported = {
  parent: { info: { id: 'parent' }, messages: [{ type: 'assistant', time: at, content: [
    { type: 'tool', name: 'subagent', time: at, state: { input: {}, metadata: { sessionID: 'child' } } },
    { type: 'tool', name: 'subagent', time: at, state: { input: { sessionID: 'child' } } },
    { type: 'tool', name: 'subagent', time: at, state: { input: {}, metadata: { sessionID: 'gone' } } },
  ] }] },
  child: { info: { id: 'child', title: 'find a.js' }, messages: [{ type: 'user', content: 'the prompt' }, { type: 'assistant', content: [
    { type: 'reasoning', text: '' }, { type: 'reasoning', text: 'Look first.' }, { type: 'tool', name: 'shell', state: { input: { command: 'ls' }, output: 'a.js' } }, { type: 'text', text: 'Done.' },
  ] }] },
};
for (const [id, data] of Object.entries(exported)) fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(data));
fs.writeFileSync(path.join(dir, 'opencode'), `#!/bin/bash\ncat "${dir}/$3.json"\n`, { mode: 0o755 });
fs.writeFileSync(path.join(dir, 'session.jsonl'), '{"type":"step_start","sessionID":"parent"}\n');
expectEqual('a child session called twice and one that does not export: one log for the first, the second marked unread, exit 2',
  run('opencode', 'session.jsonl'), [2, '=== find a.js\n[reasoning] Look first.\n[shell] {"command":"ls"}\n  -> a.js\nDone.\n\n=== gone\nUnread: this subagent left no log.\n']);
expectEqual('opencode with no session file: exit 1', run('opencode'), [1, '']);
fs.rmSync(dir, { recursive: true });

console.log(failures ? `${failures} case(s) failed` : 'All subagent log cases passed.');
process.exit(failures ? 1 : 0);
