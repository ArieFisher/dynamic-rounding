#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Numbers every comment of a file, so the find subagent of the refactor skill
 * checks each one and skips none.
 *
 *   text-list.js <file> [--tests <regular expression>]
 *
 * Under each item it names each word the Not column of docs/vocabulary.md
 * retires, with the term that replaces it. The word can be right in another
 * sense, so the reader judges each one. --tests adds the test names and
 * comments of the test files whose text matches the expression and holds a
 * retired word, up to TEST_ITEMS of them. The others stay out: they gave the
 * reader about 100 items per file with nothing to check them for.
 *
 * Run it from the repository root: the benchmark runs a copy of the skill from
 * another folder, so the script finds the repository by the working folder. It
 * leaves out a comment that shares its line with code in a file whose comments
 * start with "#", a block comment after code on its line, a Python docstring,
 * and a test name held in a case table or a printed heading. It prints how
 * many test items matched, so an expression that matches none shows. Exits 1
 * on a usage error, and 2 when the vocabulary holds no retired word or the
 * file's comments cannot be read. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const path = require('path');

// Past this many, the list costs more to read than the tests it covers
// (estimate).
const TEST_ITEMS = 120;
const READABLE = /\.(js|mjs|cjs|css|py|sh|ya?ml)$/;
const TEST_FILE = /(^|\/)(tests\.js|test_[^/]*\.py|[^/]*-tests?\.(js|sh)|[^/]*\.test\.tsx)$/;
const TEST_NAME = /^\s*(?:(?:eq|expectEqual|test\w*|check)\(\s*(['"`])(.+?)\1\s*[,)]|def (test_\w+))/;
const END_OF_LINE_COMMENT = /^(?:[^'"`]|'[^']*'|"[^"]*"|`[^`]*`)*?[\s;,{}()]\/\/ (.+)$/;

const cells = (line) => line.replace(/\\\|/g, '\0').split('|').slice(1, -1).map((cell) => cell.replace(/\0/g, '|').trim());

// The word in any case, with a plural or verb ending.
function wordPattern(word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b(?:${escaped}(?:s|es|ed|ing)?${/[^aeiou]y$/i.test(word) ? `|${escaped.slice(0, -1)}ies` : ''})\\b`, 'i');
}

// Each retired word with the term that replaces it. The Not column separates
// words with commas or semicolons and puts the retired sense in brackets.
function retiredWords(vocabulary) {
  const words = [];
  let column = -1;
  let inTable = false;
  for (const line of vocabulary.split('\n')) {
    if (!line.startsWith('|')) { inTable = false; continue; }
    const row = cells(line);
    if (!inTable) { inTable = true; column = row.indexOf('Not'); continue; }
    if (column < 0 || !row[column] || /^-+$/.test(row[column])) continue;
    for (const part of row[column].match(/(?:\([^)]*\)|[^,;(])+/g)) {
      const word = part.replace(/\([^)]*\)/g, '').trim();
      const sense = (part.match(/\(([^)]*)\)/) || [])[1];
      if (word) words.push({ word, term: row[0], sense, pattern: wordPattern(word) });
    }
  }
  return words;
}

function textItems(file, text, { readComments, commentText }) {
  const source = readComments(file, text);
  const items = source.blocks.map((block) => ({ line: block.start + 1, kind: 'comment', text: commentText(file, source, block) }));
  const inComment = new Set(source.blocks.flatMap((block) => source.lines.slice(block.start, block.end).map((_, i) => block.start + i)));
  source.lines.forEach((line, i) => {
    if (inComment.has(i)) return;
    const comment = /\.(js|mjs|cjs)$/.test(file) && line.match(END_OF_LINE_COMMENT);
    if (comment) items.push({ line: i + 1, kind: 'comment', text: comment[1] });
    const name = TEST_FILE.test(file) && line.match(TEST_NAME);
    if (name) items.push({ line: i + 1, kind: 'test name', text: name[2] || name[3] });
  });
  return items.filter((item) => item.text.trim()).sort((a, b) => a.line - b.line).map((item) => ({ file, ...item }));
}

// A comment can wrap inside a term, and a Python test name joins its words
// with underscores, so both read as a space.
function marksOf(item, words) {
  const text = item.text.toLowerCase().replace(item.kind === 'test name' ? /[\s_]+/g : /\s+/g, ' ');
  return words.filter(({ term, pattern }) => pattern.test(text.split(term.toLowerCase()).join(' ')));
}

function format(items, words) {
  return items.map((item, i) => [
    `${i + 1}. ${item.file}:${item.line} (${item.kind})`,
    ...item.text.split('\n').map((line) => `   ${line}`.trimEnd()),
    ...marksOf(item, words).map(({ word, term, sense }) => `   retired word "${word}"${sense ? ` (${sense})` : ''}: the term is "${term}"`),
  ].join('\n')).join('\n');
}

function main(argv, root = process.cwd()) {
  const [file, flag, expression, ...rest] = argv;
  if (!file || rest.length || (flag !== undefined && (flag !== '--tests' || !expression))) {
    process.stderr.write('Usage: text-list.js <file> [--tests <regular expression>]\n');
    return 1;
  }
  if (!READABLE.test(file)) {
    process.stderr.write(`text-list: cannot read the comments of ${file}: read the file itself\n`);
    return 2;
  }
  let matches;
  try {
    matches = flag && new RegExp(expression);
  } catch (error) {
    process.stderr.write(`text-list: ${error.message}\n`);
    return 1;
  }
  if (!fs.existsSync(path.join(root, file))) {
    process.stderr.write(`text-list: no file ${file} under ${root}\n`);
    return 2;
  }
  const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
  const reader = require(path.join(root, 'scripts', 'comment-pointers.js'));
  const words = retiredWords(read('docs/vocabulary.md'));
  if (!words.length) {
    process.stderr.write('text-list: docs/vocabulary.md holds no retired word\n');
    return 2;
  }
  const items = textItems(file, read(file), reader);
  if (flag) {
    const tracked = childProcess.execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n');
    const matching = tracked.filter((name) => name !== file && (TEST_FILE.test(name) || (/(^|\/)tests\//.test(name) && READABLE.test(name))))
      .flatMap((name) => textItems(name, read(name), reader)).filter((item) => matches.test(item.text));
    const found = matching.filter((item) => marksOf(item, words).length);
    items.push(...found.slice(0, TEST_ITEMS));
    process.stderr.write(`text-list: ${matching.length} test items match, and ${found.length} of them hold a retired word\n`);
    if (found.length > TEST_ITEMS) process.stderr.write(`text-list: the list holds the first ${TEST_ITEMS} of them: use a narrower expression\n`);
  }
  process.stdout.write(`${format(items, words)}\n`);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { retiredWords, textItems, format };
