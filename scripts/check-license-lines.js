#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
//
// Fails when a tracked code file lacks its license line.
//
//   node scripts/check-license-lines.js
//
// A code file is a tracked .js, .py, or .sh file that is not empty. Each one
// holds LICENSE_TAG within its first LINE_LIMIT lines. A hand-written file
// holds the line first, or second under an interpreter line. The two files
// the Sheets build writes hold it lower, under the build's notice, which is
// the reason for the limit: the notice is 11 lines in the Sheets library.
//
// Exit 0 when every file holds the line, 1 when one lacks it, and 2 when git
// lists no code file, so an empty list never reads as a pass.
// Documents point to this comment.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LICENSE_TAG = 'SPDX-License-Identifier: MIT';
const LINE_LIMIT = 15;
// The Sheets library opens with this file, which holds the license header in
// the long form a person reads after pasting the library into Apps Script.
const LONG_FORM = { 'js/src/header.js': 'MIT License' };

const files = execFileSync('git', ['ls-files', '*.js', '*.py', '*.sh'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n').filter(Boolean);
if (!files.length) {
  console.error('check-license-lines: git lists no code file');
  process.exit(2);
}

const missing = files.filter((file) => {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  if (!text.trim()) return false;
  const head = text.split('\n').slice(0, LINE_LIMIT).join('\n');
  return !head.includes(LONG_FORM[file] || LICENSE_TAG);
});

if (missing.length) {
  console.error('check-license-lines: these files lack the license line "' + LICENSE_TAG + '":');
  for (const file of missing) console.error('  ' + file);
  process.exit(1);
}
console.log('check-license-lines: ' + files.length + ' files checked');
