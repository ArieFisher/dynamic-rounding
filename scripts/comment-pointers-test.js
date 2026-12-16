#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
//
// Self-test of scripts/comment-pointers.js: builds a scratch repository for
// each case, runs a copy of the script in it, and requires the exit status
// and the message the case lists.
//
//   node scripts/comment-pointers-test.js

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, 'comment-pointers.js');
const { TAG } = require(SCRIPT);

const AGENTS = '**Living documents:** `AGENTS.md`, `docs/guide.md`.\n';
const GUIDE = 'The header comment of `src/a.js` holds the limits. The comment on `CAP` in `src/a.js` holds the reason, '
  + 'and the comment in `walk` in `src/a.js` holds the order.\n';
const CODE = [
  '// The limits of this file.',
  '// ' + TAG,
  '',
  'const other = CAP + 1;',
  '// Ten, because a walk past ten cells is slow.',
  '// ' + TAG,
  'const CAP = 10;',
  'function walk() {',
  '  // Rows first.',
  '  // ' + TAG,
  '  return CAP;',
  '}',
  '',
].join('\n');

function runCase(name, files, args, status, message) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'comment-pointers-'));
  try {
    const all = { 'AGENTS.md': AGENTS, 'docs/guide.md': GUIDE, 'src/a.js': CODE, ...files };
    all['scripts/comment-pointers.js'] = fs.readFileSync(SCRIPT, 'utf8');
    for (const [file, text] of Object.entries(all)) {
      if (text === null) continue;
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
    const git = (...gitArgs) => execFileSync('git', gitArgs, { cwd: root, stdio: 'ignore' });
    git('init', '-q');
    git('add', '.');
    const script = path.join(root, 'scripts/comment-pointers.js');
    if (args[0] === '--check' && !('docs/code-reasons.md' in files)) {
      spawnSync('node', [script], { cwd: root });
      git('add', '.');
    }
    const result = spawnSync('node', [script, ...args], { cwd: root, encoding: 'utf8' });
    const output = result.stdout + result.stderr;
    const ok = result.status === status && (!message || output.includes(message));
    console.log((ok ? '  pass  ' : '  FAIL  ') + name);
    if (!ok) console.log('        exit ' + result.status + ', expected ' + status + (message ? ' with "' + message + '"' : '') + '\n' + output);
    return ok;
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const untag = (text, line) => text.split('\n').filter((_, index) => index !== line).join('\n');
const results = [
  runCase('three pointers to three tagged comments: the check passes', {}, ['--check'], 0, '3 pointers to 3 comments passed'),
  runCase('pairs: each sentence prints beside its comment, the tag left out', {}, ['--pairs'], 0,
    'COMMENT:\nTen, because a walk past ten cells is slow.\n'),
  runCase('a pointer to a file git does not track: exits 1', { 'docs/guide.md': 'The header comment of `src/b.js` holds the limits.\n' },
    ['--check'], 1, 'src/b.js is not a tracked file'),
  runCase('a pointer to a function with no comment over it: exits 1',
    { 'docs/guide.md': GUIDE + 'The comment on `walk` in `src/a.js` holds the rule.\n' }, ['--check'], 1, 'holds no comment where the pointer says'),
  runCase('a pointed comment with no tag: exits 1', { 'src/a.js': untag(CODE, 5) }, ['--check'], 1, 'lacks the line'),
  runCase('a tagged comment no document points to: exits 1',
    { 'docs/guide.md': 'The header comment of `src/a.js` holds the limits.\n' }, ['--check'], 1, 'no living document points to it'),
  runCase('a pointer that names its comment in prose alone: exits 1',
    { 'docs/guide.md': GUIDE + 'The comment on the table holds the rule.\n' }, ['--check'], 1, 'is in neither form'),
  runCase('a code reasons document that differs from the comments: exits 1',
    { 'docs/code-reasons.md': '# Code reasons\n' }, ['--check'], 1, 'differs from what this script writes'),
  runCase('living documents with no pointer: exits 2', { 'docs/guide.md': 'No pointer here.\n', 'src/a.js': 'const CAP = 10;\n' },
    ['--check'], 2, 'hold no comment pointer'),
  runCase('no living documents line: exits 2', { 'AGENTS.md': 'Nothing.\n' }, ['--check'], 2, 'holds no "**Living documents:**" line'),
  runCase('a comment over a line that only uses the name: the comment over its declaration counts', {}, ['--pairs', 'src/a.js'], 0,
    '-> src/a.js:5'),
];
const failed = results.filter((ok) => !ok).length;
console.log((results.length - failed) + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
