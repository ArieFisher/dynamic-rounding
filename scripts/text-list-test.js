#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for .agents/skills/refactor/text-list.js, which numbers the
 * comments and test names the refactor skill's find subagent checks.
 *
 * Run with no arguments; exits 0 when every case passes and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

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
].join('\n');
const words = retiredWords(vocabulary);

expectEqual('vocabulary tables: each retired word with its term and its sense', words.map(({ word, term, sense }) => [word, term, sense || '']), [
  ['pot', 'red kettle', ''], ['kettle', 'red kettle', 'alone; "tea kettle" stays'], ['ladle', 'spoon', ''], ['scoop', 'spoon', ''],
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

const marks = (text) => format([{ file: 'a.js', line: 3, kind: 'comment', text }], words).split('\n').slice(2);
for (const [name, text, expected] of [
  ['retired word, plural: its term', 'Two pots.', ['   retired word "pot": the term is "red kettle"']],
  ['term that holds a retired word: no mark', 'The red kettle.', []],
  ['retired word beside its term: its term, with the sense', 'A kettle beside the red kettle.', ['   retired word "kettle" (alone; "tea kettle" stays): the term is "red kettle"']],
  ['longer word that starts with a retired word: no mark', 'A potato.', []],
]) expectEqual(name, marks(text), expected);

console.log(failures ? `${failures} text list case(s) failed.` : 'All text list cases passed.');
process.exit(failures ? 1 : 0);
