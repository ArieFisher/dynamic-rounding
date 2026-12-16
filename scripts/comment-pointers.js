#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
//
// Checks every comment pointer in the living documents, and writes the code
// reasons document.
//
//   node scripts/comment-pointers.js            write docs/code-reasons.md
//   node scripts/comment-pointers.js --check    fail when a rule below breaks
//   node scripts/comment-pointers.js --pairs [path ...]
//                                               print each pointer beside the
//                                               comment it names
//
// AGENTS.md ("Keep the reason beside the code") puts a reason in one comment
// and has every document point to it. Nothing else fails when the comment or
// its function goes away, so this script reads both sides:
//
// - A comment pointer is a document sentence in one of two forms:
//     the header comment of `path`          (or "in")
//     the comment on `text` in `path`       (or "above", "beside", "in")
//   A header comment is the comments a file opens with, up to its first line
//   of code. "on", "above", and "beside" mean the comment sits directly over
//   a line that holds the text, and a line that declares the text counts
//   before a line that only uses it. "in" means the comment sits inside the block
//   that a line holding the text opens.
// - A pointed comment holds TAG, so an editor who sees the comment alone can
//   tell that a document depends on it.
//
// --check fails when: a document holds a phrase that looks like a comment
// pointer and is not in one of the two forms; a pointer's file is missing; no
// tagged comment sits where the pointer says; a tagged comment has no
// pointer; or docs/code-reasons.md differs from what this script writes.
//
// The check proves that each pointed comment exists. It does not prove that
// the comment still holds what the document says it holds: --pairs prints
// each sentence beside its comment for a model or a person to judge, and the
// refactor skill holds when a run does that.
//
// The script reads the list of living documents from AGENTS.md itself, and
// exits 2 when it finds no list, no document, or no pointer at all, so
// "found nothing" never reads as a pass. Exit 1 is a broken rule.
// Documents point to this comment.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const TAG = ['Documents', 'point', 'to', 'this', 'comment.'].join(' ');
const REASONS_DOC = 'docs/code-reasons.md';
const AGENTS = 'AGENTS.md';

const HASH_COMMENT = /\.(py|sh|ya?ml)$/;
const SLASH_COMMENT = /\.(js|mjs|cjs|css)$/;

function fail(code, message) {
  console.error('comment-pointers: ' + message);
  process.exit(code);
}

// --- reading a file's comments ---

// One entry per line: true when the whole line is comment text.
function commentLines(file, lines) {
  const flags = [];
  let inBlock = false;
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].trim();
    if (HASH_COMMENT.test(file)) {
      flags.push(text.startsWith('#') && !(i === 0 && text.startsWith('#!')));
    } else if (SLASH_COMMENT.test(file)) {
      if (inBlock) {
        flags.push(true);
        if (text.includes('*/')) inBlock = false;
      } else if (text.startsWith('//')) {
        flags.push(true);
      } else if (text.startsWith('/*')) {
        flags.push(true);
        inBlock = !text.includes('*/');
      } else {
        flags.push(false);
      }
    } else {
      flags.push(false);
    }
  }
  return flags;
}

// The comments of a file: each a run of comment lines with no other line
// between them, as { start, end } line indexes, end exclusive. The header
// comment is the one exception: it runs across blank lines, up to the first
// line of code.
function readComments(file, text) {
  const lines = text.split('\n');
  const flags = commentLines(file, lines);
  const blocks = [];
  let i = 0;
  let first = lines.length && lines[0].startsWith('#!') ? 1 : 0;
  while (first < lines.length && !lines[first].trim()) first++;
  if (flags[first]) {
    let end = first;
    let last = first;
    while (end < lines.length && (flags[end] || !lines[end].trim())) {
      if (flags[end]) last = end;
      end++;
    }
    blocks.push({ start: first, end: last + 1, header: true });
    i = last + 1;
  }
  while (i < lines.length) {
    if (!flags[i]) { i++; continue; }
    const start = i;
    while (i < lines.length && flags[i]) i++;
    blocks.push({ start, end: i, header: false });
  }
  for (const block of blocks) {
    block.tagged = lines.slice(block.start, block.end).some((line) => line.includes(TAG));
  }
  return { lines, blocks };
}

const DECLARATION = /^\s*(?:export\s+)?(?:async\s+)?(?:function\s+|const\s+|let\s+|var\s+|def\s+|class\s+)?/;

function holdsText(line, text) {
  if (/^[\w$]+$/.test(text)) return new RegExp('(^|[^\\w$])' + text.replace(/\$/g, '\\$') + '($|[^\\w$])').test(line);
  return line.includes(text);
}

function indentOf(line) {
  return line.length - line.trimStart().length;
}

// The comments that sit where a pointer says, tagged or not.
function candidates(pointer, source) {
  const { lines, blocks } = source;
  if (pointer.kind === 'header') return blocks.filter((block) => block.header);
  if (pointer.place === 'in') {
    return blocks.filter((block) => {
      let indent = indentOf(lines[block.start]);
      for (let i = block.start - 1; i >= 0 && indent > 0; i--) {
        if (!lines[i].trim() || indentOf(lines[i]) >= indent) continue;
        indent = indentOf(lines[i]);
        if (holdsText(lines[i], pointer.text)) return true;
      }
      return false;
    });
  }
  const over = blocks.filter((block) => block.end < lines.length && holdsText(lines[block.end], pointer.text));
  // A line that declares the text counts before a line that only uses it.
  const declares = over.filter((block) => DECLARATION.test(lines[block.end])
    && lines[block.end].replace(DECLARATION, '').startsWith(pointer.text));
  return declares.length ? declares : over;
}

// A comment's text with its comment signs and the tag left out.
function commentText(file, source, block) {
  return source.lines.slice(block.start, block.end)
    .map((line) => {
      const text = line.trim();
      if (HASH_COMMENT.test(file)) return text.replace(/^# ?/, '');
      return text.replace(/^\/\*+ ?/, '').replace(/ ?\*+\/$/, '').replace(/^\* ?/, '').replace(/^\/\/ ?/, '');
    })
    .filter((line) => !line.includes(TAG))
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
}

// --- reading the documents ---

function livingDocuments(root, tracked) {
  let agents;
  try { agents = fs.readFileSync(path.join(root, AGENTS), 'utf8'); } catch (e) { fail(2, 'cannot read ' + AGENTS); }
  const line = agents.split('\n').find((text) => text.startsWith('**Living documents:**'));
  if (!line) fail(2, AGENTS + ' holds no "**Living documents:**" line');
  const named = [...line.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  const documents = [];
  for (const name of named) {
    if (name.endsWith('/')) documents.push(...tracked.filter((file) => file.startsWith(name) && file.endsWith('.md')));
    else if (tracked.includes(name)) documents.push(name);
    else fail(2, AGENTS + ' lists the living document ' + name + ', which git does not track');
  }
  if (!documents.length) fail(2, AGENTS + ' lists no living document');
  return documents.filter((file) => file !== REASONS_DOC);
}

const FORM_HEADER = /^[Tt]he header comment (?:of|in) `([^`]+)`/;
const FORM_PLACED = /^[Tt]he (?:\w+ )?comment (on|above|beside|in) `([^`]+)` in `([^`]+)`/;
// Any phrase that reads as a comment pointer. Each match has to open one of
// the two forms above, so a pointer written another way fails the check
// instead of going unread.
const POINTER_PHRASE = /\b[Tt]he (?:(?!header )\w+ )?comments? (?:on|above|beside|in|of|at) |(?:\b[Tt]he |\b[\w`'./-]+ )?header comments?\b|\b[Tt]he (?:\w+ )?comment(?:'s|s)? [^.;|]{0,60}?\bholds?\b/g;

function readPointers(document, text) {
  const pointers = [];
  const unread = [];
  text.split('\n').forEach((line, index) => {
    for (const match of line.matchAll(POINTER_PHRASE)) {
      const rest = line.slice(match.index);
      const where = document + ':' + (index + 1);
      const sentenceStart = Math.max(line.lastIndexOf('. ', match.index) + 2, line.lastIndexOf('| ', match.index) + 2, 0);
      let sentenceEnd = line.indexOf('. ', match.index + match[0].length);
      const cellEnd = line.indexOf(' |', match.index);
      if (sentenceEnd < 0 || (cellEnd >= 0 && cellEnd < sentenceEnd)) sentenceEnd = cellEnd < 0 ? line.length : cellEnd;
      const sentence = line.slice(sentenceStart, sentenceEnd + 1).trim();
      const header = rest.match(FORM_HEADER);
      const placed = rest.match(FORM_PLACED);
      if (header) pointers.push({ where, document, sentence, kind: 'header', file: header[1] });
      else if (placed) pointers.push({ where, document, sentence, kind: 'placed', place: placed[1], text: placed[2], file: placed[3] });
      else unread.push(where + ': "' + rest.slice(0, 90) + '"');
    }
  });
  return { pointers, unread };
}

function pointerLabel(pointer) {
  return pointer.kind === 'header'
    ? 'the header comment'
    : 'the comment ' + pointer.place + ' `' + pointer.text + '`';
}

// --- the run ---

function run(root, mode, paths) {
  const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  const documents = livingDocuments(root, tracked);
  const problems = [];
  const pointers = [];
  for (const document of documents) {
    const read = readPointers(document, fs.readFileSync(path.join(root, document), 'utf8'));
    pointers.push(...read.pointers);
    for (const text of read.unread) {
      problems.push(text + '\n    reads as a comment pointer and is in neither form the header comment of this script lists');
    }
  }
  if (!pointers.length && !problems.length) fail(2, 'the living documents hold no comment pointer');

  const sources = new Map();
  const readSource = (file) => {
    if (!sources.has(file)) sources.set(file, readComments(file, fs.readFileSync(path.join(root, file), 'utf8')));
    return sources.get(file);
  };
  const pointedAt = new Map();
  for (const pointer of pointers) {
    if (!tracked.includes(pointer.file)) {
      problems.push(pointer.where + ': ' + pointer.file + ' is not a tracked file');
      continue;
    }
    const source = readSource(pointer.file);
    const found = candidates(pointer, source);
    const tagged = found.filter((block) => block.tagged);
    if (!found.length) {
      problems.push(pointer.where + ': ' + pointer.file + ' holds no comment where the pointer says: ' + pointerLabel(pointer));
    } else if (!tagged.length) {
      problems.push(pointer.where + ': ' + pointerLabel(pointer) + ' in ' + pointer.file + ' (line '
        + found.map((block) => block.start + 1).join(', ') + ') lacks the line "' + TAG + '"');
    } else if (tagged.length > 1) {
      problems.push(pointer.where + ': ' + pointerLabel(pointer) + ' in ' + pointer.file + ' matches '
        + tagged.length + ' tagged comments (lines ' + tagged.map((block) => block.start + 1).join(', ') + ')');
    } else {
      pointer.block = tagged[0];
      const key = pointer.file + ':' + tagged[0].start;
      if (!pointedAt.has(key)) pointedAt.set(key, []);
      pointedAt.get(key).push(pointer);
    }
  }

  // A tag no pointer reaches: the document sentence went away, or never came.
  const selfFiles = ['scripts/comment-pointers.js', 'scripts/comment-pointers-test.js', REASONS_DOC];
  for (const file of tracked) {
    if (selfFiles.includes(file) || documents.includes(file)) continue;
    if (!HASH_COMMENT.test(file) && !SLASH_COMMENT.test(file)) continue;
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    if (!text.includes(TAG)) continue;
    // A file a build writes holds a copy of its sources' comments.
    if (/^\/\/ Generated by /m.test(text.split('\n').slice(0, 15).join('\n'))) continue;
    for (const block of readSource(file).blocks) {
      if (block.tagged && !pointedAt.has(file + ':' + block.start)) {
        problems.push(file + ':' + (block.start + 1) + ': the comment holds "' + TAG + '" and no living document points to it');
      }
    }
  }

  const resolved = pointers.filter((pointer) => pointer.block);
  if (mode === 'pairs') {
    const wanted = (pointer) => !paths.length || paths.includes(pointer.file) || paths.includes(pointer.document);
    for (const pointer of resolved.filter(wanted)) {
      console.log('=== ' + pointer.where + ' -> ' + pointer.file + ':' + (pointer.block.start + 1));
      console.log('SENTENCE: ' + pointer.sentence);
      console.log('COMMENT:\n' + commentText(pointer.file, readSource(pointer.file), pointer.block) + '\n');
    }
  }

  const written = reasonsDocument(pointedAt, readSource);
  const reasonsPath = path.join(root, REASONS_DOC);
  if (mode === 'write' && !problems.length) {
    fs.writeFileSync(reasonsPath, written);
    console.log('comment-pointers: wrote ' + REASONS_DOC + ' from ' + pointedAt.size + ' comments');
  } else if (mode === 'check' && !problems.length) {
    let current = null;
    try { current = fs.readFileSync(reasonsPath, 'utf8'); } catch (e) { current = null; }
    if (current !== written) {
      problems.push(REASONS_DOC + ' differs from what this script writes: run `node scripts/comment-pointers.js` and commit the file');
    }
  }

  if (problems.length) {
    console.error('comment-pointers: ' + problems.length + ' problem(s):');
    for (const text of problems) console.error('  ' + text);
    return 1;
  }
  if (mode === 'check') console.log('comment-pointers: ' + pointers.length + ' pointers to ' + pointedAt.size + ' comments passed');
  return 0;
}

function reasonsDocument(pointedAt, readSource) {
  const out = [
    '# Code reasons',
    '',
    'Generated by `node scripts/comment-pointers.js`: do not edit this file. It holds a copy of every code comment a living document points to, in file order. Edit the comment in its file, then run the script.',
    '',
  ];
  const keys = [...pointedAt.keys()].sort((a, b) => {
    const [fileA, lineA] = [a.slice(0, a.lastIndexOf(':')), Number(a.slice(a.lastIndexOf(':') + 1))];
    const [fileB, lineB] = [b.slice(0, b.lastIndexOf(':')), Number(b.slice(b.lastIndexOf(':') + 1))];
    return fileA === fileB ? lineA - lineB : (fileA < fileB ? -1 : 1);
  });
  let lastFile = null;
  for (const key of keys) {
    const pointers = pointedAt.get(key);
    const file = pointers[0].file;
    if (file !== lastFile) { out.push('## `' + file + '`', ''); lastFile = file; }
    const labels = [...new Set(pointers.map(pointerLabel))];
    out.push('### ' + labels.join(', ').replace(/^t/, 'T'), '');
    out.push('Pointed to from: ' + [...new Set(pointers.map((pointer) => '`' + pointer.document + '`'))].join(', ') + '.', '');
    out.push('~~~text', commentText(file, readSource(file), pointers[0].block), '~~~', '');
  }
  return out.join('\n');
}

module.exports = { TAG, readComments, readPointers, candidates, commentText, run };

if (require.main === module) {
  const args = process.argv.slice(2);
  const mode = args[0] === '--check' ? 'check' : args[0] === '--pairs' ? 'pairs' : args.length ? null : 'write';
  if (!mode) fail(2, 'usage: comment-pointers.js [--check | --pairs [path ...]]');
  process.exit(run(path.join(__dirname, '..'), mode, args.slice(1)));
}
