#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Prints what each subagent of a finished session did: its reasoning, its
 * text, its tool calls, and the start of each tool result. A session's own output holds none
 * of it, so without this log a benchmark shows only what a session reports
 * about its subagents.
 *
 *   subagent-log.js claude                run from the session's checkout
 *   subagent-log.js opencode SESSION      SESSION holds the session's output
 *
 * On Claude Code it reads the subagent transcripts beside the newest session
 * transcript of the working folder, and on opencode the export of each child
 * session. Exits 0 after printing a log, 1 on a usage error, and 2 with a
 * message when it finds no subagent or cannot read one, after printing the
 * subagents it read. Node standard library only.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { readJsonl, defaultTranscript, exportOpencodeSession, subagentCalls } = require('./refactor-cost.js');

// A tool call's input holds what the subagent chose to do, such as the text of
// a findings file, so it keeps more than a result, which mostly repeats files
// the checkout holds. The whole log stops at LOG_CHARS so one stuck subagent
// cannot fill the results branch. All three are estimates.
const INPUT_CHARS = 6000;
const RESULT_CHARS = 300;
const LOG_CHARS = 1000000;
const UNREAD_LOG = 'Unread: this subagent left no log.';

function clip(value, size) {
  const text = typeof value === 'string' ? value : JSON.stringify(value === undefined ? '' : value);
  return text.length <= size ? text : `${text.slice(0, size)} [cut, ${text.length} characters]`;
}

// scripts/agent-session.sh writes the same mark in a session's main log.
const REASONING = '[reasoning] ';

const callLine = (name, input) => `[${name}] ${clip(input, INPUT_CHARS)}`;
const resultLine = (result) => `  -> ${clip(result, RESULT_CHARS).replace(/\s+/g, ' ')}`;

function claudeLines(records) {
  return records.flatMap(({ message }) => (message && Array.isArray(message.content) ? message.content : []).flatMap((part) => {
    if (part.type === 'thinking') return part.thinking ? [REASONING + part.thinking] : [];
    if (part.type === 'text') return [part.text];
    if (part.type === 'tool_use') return [callLine(part.name, part.input)];
    if (part.type === 'tool_result') return [resultLine(part.content)];
    return [];
  }));
}

function opencodeLines(session) {
  return (session.messages || []).filter((m) => m.type === 'assistant').flatMap((m) => (m.content || []).flatMap((part) => {
    if (part.type === 'reasoning') return part.text ? [REASONING + part.text] : [];
    if (part.type === 'text') return [part.text];
    if (part.type !== 'tool') return [];
    const { input, ...rest } = part.state || {};
    return [callLine(part.name, input), resultLine(rest.output === undefined ? rest : rest.output)];
  }));
}

function claudeSubagents() {
  const transcript = defaultTranscript();
  const dir = transcript && path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.meta.json')).map((f) => {
    const file = path.join(dir, f.replace(/\.meta\.json$/, '.jsonl'));
    const records = fs.existsSync(file) ? readJsonl(file) : [];
    const start = records.map((r) => Date.parse(r.timestamp)).find((time) => !Number.isNaN(time)) || 0;
    return { name: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).description, start, lines: claudeLines(records) };
  }).sort((a, b) => a.start - b.start);
}

function opencodeSubagents(output) {
  const first = readJsonl(output).find((r) => r.sessionID);
  const parent = first && exportOpencodeSession(first.sessionID);
  if (!parent) return [];
  return [...new Set(subagentCalls(parent, 0).map((call) => call.child))].map((id) => {
    const child = exportOpencodeSession(id);
    return { name: child ? child.info.title : id, lines: child ? opencodeLines(child) : [] };
  });
}

function main([agent, output, ...rest]) {
  if (rest.length || !((agent === 'claude' && !output) || (agent === 'opencode' && output))) {
    process.stderr.write('Usage: subagent-log.js claude | subagent-log.js opencode SESSION\n');
    return 1;
  }
  const subagents = agent === 'claude' ? claudeSubagents() : opencodeSubagents(output);
  const text = subagents.map(({ name, lines }) => `=== ${name}\n${lines.length ? lines.join('\n') : UNREAD_LOG}\n`).join('\n');
  process.stdout.write(clip(text, LOG_CHARS));
  const unread = subagents.filter(({ lines }) => !lines.length).length;
  if (subagents.length && !unread) return 0;
  process.stderr.write(`subagent-log: ${subagents.length ? `${unread} of ${subagents.length} subagents unread` : 'found no subagent'}\n`);
  return 2;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { UNREAD_LOG, REASONING };
