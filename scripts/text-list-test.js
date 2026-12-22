#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for .agents/skills/refactor/text-list.js, which numbers the
 * comments the refactor skill's find subagent checks.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { retiredWords, textItems, format } = require('../.agents/skills/refactor/text-list.js');
const reader = require('./comment-pointers.js');

let failures = 0;

function expectEqual(name, actual, expected) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) return;
  failures++;
  console.error(`FAIL ${name}\n  expected ${JSON.stringify(expected)}\n  actual   ${JSON.stringify(actual)}`);
}

const vocabulary = [
  '| Term | Meaning | Rule | Not | Example | Block pattern |',
  '| --- | --- | --- | --- | --- | --- |',
  '| red kettle | A kettle. | | pot, kettle (alone; "tea kettle" stays) | | `a\\|b` |',
  '| cup | A cup. | | | | |',
  '',
  '| Name | Not |',
  '| --- | --- |',
  '| spoon | ladle; scoop |',
  '| big spoon | big ladle |',
  '| row | entry |',
].join('\n');
const words = retiredWords(vocabulary);

expectEqual('vocabulary tables: each retired word with its term and its sense', words.map(({ word, term, sense }) => [word, term, sense || '']), [
  ['pot', 'red kettle', ''], ['kettle', 'red kettle', 'alone; "tea kettle" stays'], ['ladle', 'spoon', ''], ['scoop', 'spoon', ''], ['big ladle', 'big spoon', ''], ['entry', 'row', ''],
]);

const source = [
  '// Opens the file.',
  "const url = 'https://x.test'; // Where it goes.",
  "const plain = 'a // b';",
  '',
  '// Two lines',
  '// of text.',
  "eq('a name', 1, 1);",
].join('\n');
const items = (file) => textItems(file, source, reader).map(({ line, kind, text }) => [line, kind, text]);
const comments = [[1, 'comment', 'Opens the file.'], [2, 'comment', 'Where it goes.'], [5, 'comment', 'Two lines\nof text.']];
expectEqual('code file: its comments, one that ends a code line included, and no text inside quotes', items('src/a.js'), comments);
expectEqual('test file: its comments and test names in line order', items('src/a-tests.js'), [...comments, [7, 'test name', 'a name']]);

const marks = (text) => format([{ file: 'a.js', line: 3, kind: 'comment', text }], words).split('\n').filter((line) => line.startsWith('   retired word'));
for (const [name, text, expected] of [
  ['retired word, plural: its term', 'Two pots.', ['   retired word "pot": the term is "red kettle"']],
  ['term that holds a retired word: no mark', 'The red kettle.', []],
  ['retired word beside its term: its term, with the sense', 'A kettle beside the red kettle.', ['   retired word "kettle" (alone; "tea kettle" stays): the term is "red kettle"']],
  ['retired word split by a line wrap: its term', 'Two big\nladles.', ['   retired word "ladle": the term is "spoon"', '   retired word "big ladle": the term is "big spoon"']],
  ['term split by a line wrap: no mark', 'The red\nkettle.', []],
  ['retired word ending in y, plural: its term', 'Two entries.', ['   retired word "entry": the term is "row"']],
  ['longer word that starts with a retired word: no mark', 'A potato.', []],
]) expectEqual(name, marks(text), expected);

// ## The command
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'text-list-'));
const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
write('docs/vocabulary.md', vocabulary);
write('scripts/comment-pointers.js', `module.exports = require(${JSON.stringify(path.join(__dirname, 'comment-pointers.js'))});`);
write('src/a.js', '// Opens the file.\nconst a = 1;\n');
write('src/a-tests.js', "eq('open: a pot', 1, 1);\neq('open: a cup', 1, 1);\neq('shut: a pot', 1, 1);\n");
childProcess.execFileSync('git', ['init', '-q'], { cwd: root });
childProcess.execFileSync('git', ['add', 'src/a.js', 'src/a-tests.js'], { cwd: root });
const run = (...args) => childProcess.spawnSync(process.execPath, [path.join(__dirname, '../.agents/skills/refactor/text-list.js'), ...args], { cwd: root, encoding: 'utf8' });
const numbered = (ran) => ran.stdout.split('\n').filter((line) => /^\d/.test(line));
expectEqual('file with tests: its own comments, then only the matching test items that hold a retired word',
  numbered(run('src/a.js', '--tests', 'open')), ['1. src/a.js:1 (comment)', '2. src/a-tests.js:1 (test name)']);
write('src/b.py', '# Reads a row.\nx = 1\n');
write('src/test_b.py', 'def test_open_a_pot():\n    pass\n');
childProcess.execFileSync('git', ['add', 'src/test_b.py'], { cwd: root });
expectEqual('Python file: its comment and its test function that holds a retired word', numbered(run('src/b.py', '--tests', 'a_pot')), ['1. src/b.py:1 (comment)', '2. src/test_b.py:1 (test name)']);
write('src/many-tests.js', "eq('many: a pot', 1, 1);\n".repeat(130));
childProcess.execFileSync('git', ['add', 'src/many-tests.js'], { cwd: root });
const many = run('src/a.js', '--tests', 'many');
expectEqual('130 matching test items: the file\'s comment, the first 120, and a line that says so', [numbered(many).length, many.stderr.includes('the first 120 of them')], [121, true]);
// Each row: the arguments, the exit status, and text the message holds.
for (const [name, args, status, message] of [
  ['no file', [], 1, 'Usage'],
  ['unknown option', ['src/a.js', '--test', 'x'], 1, 'Usage'],
  ['expression that does not parse', ['src/a.js', '--tests', '['], 1, 'text-list: Invalid regular expression'],
  ['file that does not exist', ['src/none.js'], 2, 'no file src/none.js'],
  ['file kind with no comment reader', ['src/a.html'], 2, 'cannot read the comments'],
  ['expression that matches no test', ['src/a.js', '--tests', 'zzz'], 0, '0 test items match'],
]) {
  const ran = run(...args);
  expectEqual(`${name}: exit status and message`, [ran.status, ran.stderr.includes(message)], [status, true]);
}
write('docs/vocabulary.md', '| Term | Not |\n| --- | --- |\n| cup | |\n');
expectEqual('vocabulary with no retired word: exit 2', run('src/a.js').status, 2);
fs.rmSync(root, { recursive: true });

console.log(failures ? `${failures} text list case(s) failed.` : 'All text list cases passed.');
process.exit(failures ? 1 : 0);
