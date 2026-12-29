// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Reads the project's JavaScript as text: the names a script declares at its
 * top level, and the source files a built file joins.
 *
 * The Sheets build's self-test (scripts/build-sheets-test.js) and the
 * extension suite load this file. The self-test holds the cases for the
 * reads.
 * Node standard library only.
 */

'use strict';

const SECTION_MARKER = /^\/\/ ---- (\S+) ----$/gm;

// The source files a built file joins, in order, from the section markers
// the Sheets build writes. An empty list means the text holds no marker.
function sectionFiles(built) {
  return [...built.matchAll(SECTION_MARKER)].map((m) => m[1]);
}

const REGEX_AFTER_WORD = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void',
  'throw', 'case', 'do', 'else', 'yield', 'await',
]);

// A caller reads one source several times, for its names and for its tokens.
const tokensBySource = new Map();

// Splits source into code tokens: identifiers and keywords as words, every
// other code character as a punctuator. A string, a template, a number, or a
// regular expression becomes one literal token without its text, and a comment
// becomes none, so a word inside one is never read as code. Each token carries
// the count of brackets open around it.
function tokenize(source) {
  if (!tokensBySource.has(source)) tokensBySource.set(source, splitTokens(source));
  return tokensBySource.get(source);
}

function splitTokens(source) {
  const tokens = [];
  const stack = [];
  let i = 0;
  let prev = null;

  function push(type, value) {
    const token = { type, value, depth: stack.length };
    tokens.push(token);
    prev = token;
  }

  function regexAllowed() {
    if (prev === null) return true;
    if (prev.type === 'word') return REGEX_AFTER_WORD.has(prev.value);
    if (prev.type === 'literal') return false;
    return !(prev.value === ')' || prev.value === ']' || prev.value === '}');
  }

  function skipQuoted(quote) {
    i++;
    while (i < source.length && source[i] !== quote) {
      if (source[i] === '\\') i++;
      if (source[i] === '\n') throw new Error('unterminated string at offset ' + i);
      i++;
    }
    i++;
  }

  function skipRegex() {
    i++;
    let inClass = false;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '\n') throw new Error('unterminated regular expression at offset ' + i);
      if (ch === '[') inClass = true;
      else if (ch === ']') inClass = false;
      else if (ch === '/' && !inClass) break;
      i++;
    }
    i++;
    while (i < source.length && /[a-z]/i.test(source[i])) i++;
  }

  // Skips template text up to its closing backtick or to a "${", which opens
  // a template brace on the stack.
  function skipTemplateText() {
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') { i++; return; }
      if (ch === '$' && source[i + 1] === '{') {
        i += 2;
        stack.push('${');
        prev = null;
        return;
      }
      i++;
    }
    throw new Error('unterminated template literal');
  }

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      if (end === -1) throw new Error('unterminated comment at offset ' + i);
      i = end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      skipQuoted(ch);
      push('literal', 'string');
      continue;
    }
    if (ch === '`') {
      i++;
      skipTemplateText();
      if (stack[stack.length - 1] !== '${') push('literal', 'template');
      continue;
    }
    if (ch === '/' && regexAllowed()) {
      skipRegex();
      push('literal', 'regex');
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let end = i + 1;
      while (end < source.length && /[\w$]/.test(source[end])) end++;
      push('word', source.slice(i, end));
      i = end;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(next || ''))) {
      let end = i + 1;
      while (end < source.length && /[\w.]/.test(source[end])) end++;
      push('literal', 'number');
      i = end;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      push('punct', ch);
      stack.push(ch);
      i++;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      const open = stack.pop();
      if (open === undefined) throw new Error('unbalanced ' + ch + ' at offset ' + i);
      i++;
      if (open === '${') {
        skipTemplateText();
        if (stack[stack.length - 1] !== '${') push('literal', 'template');
        continue;
      }
      push('punct', ch);
      continue;
    }
    push('punct', ch);
    i++;
  }
  if (stack.length !== 0) throw new Error('unbalanced brackets at end of file');
  return tokens;
}

// The names a script declares at its top level, in order, with repeats:
// function, class, const, let, and var declarations outside every bracket.
// A destructuring declaration throws, because this read cannot list its names.
function topLevelNames(source) {
  const tokens = tokenize(source);
  const names = [];
  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t];
    if (token.type !== 'word' || token.depth !== 0) continue;
    if (token.value === 'function' || token.value === 'class') {
      let n = t + 1;
      if (tokens[n] && tokens[n].value === '*') n++;
      if (tokens[n] && tokens[n].type === 'word') names.push(tokens[n].value);
      continue;
    }
    if (token.value !== 'const' && token.value !== 'let' && token.value !== 'var') continue;
    let n = t + 1;
    for (;;) {
      const name = tokens[n];
      if (!name || name.type !== 'word') {
        throw new Error('a ' + token.value + ' declaration this read cannot list');
      }
      names.push(name.value);
      n++;
      while (tokens[n] && !(tokens[n].depth === 0 && (tokens[n].value === ',' || tokens[n].value === ';'))) n++;
      if (!tokens[n] || tokens[n].value === ';') break;
      n++;
    }
    t = n;
  }
  return names;
}

function repeats(names) {
  const seen = new Set();
  const repeated = new Set();
  for (const name of names) {
    if (seen.has(name)) repeated.add(name);
    seen.add(name);
  }
  return [...repeated];
}

module.exports = { repeats, sectionFiles, tokenize, topLevelNames };
