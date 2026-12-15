// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The markdown adapter: presents the markdown tables in a text as cells.
// markdownTables returns one list of cells per table, in the form the text
// table step's header states. A cell's markup ranges are its links, images,
// and code spans, as markdown draws them, so an escaped backtick or bracket is
// literal, a code span binds before a link's brackets, and a reference link
// counts only when the reply block defines its label. A <br> tag outside a
// markup range stands for a line break: the cell's text holds a line break in
// its place, as long as the tag, so every position still counts in the whole
// text. The tag then separates two text pieces, and digitsSpanPieces states
// whether the cell's digits sit in more than one.

const FENCE = /^(\s*)(`{3,}|~{3,})/;
const BACKTICK_RUN = /`+/g;
// The indentation, in columns, at which markdown reads a line as code.
const CODE_INDENT = 4;
const TAB_WIDTH = 4;
// Matched against a trimmed line. With the outer whitespace in the pattern,
// the match time grows with the square of a long run of spaces.
const SEPARATOR_ROW = /^(?=.*\|)\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

// A link reference definition line: up to three spaces, a bracketed label, and
// a colon. It defines its label for the rest of the reply block and is no
// table cell.
const DEFINITION_LINE = /^ {0,3}\[((?:[^\\[\]]|\\.)+)\]:/;

// Markdown matches a label whatever its case and the spacing of its words.
const labelKey = (label) => label.trim().replace(/\s+/g, ' ').toLowerCase();

const isSeparatorRow = (entry) => entry !== undefined && SEPARATOR_ROW.test(entry.line.trim());
const isRow = (entry) => entry !== undefined && entry.line.includes('|')
  && openingFence(entry.line) === null && !DEFINITION_LINE.test(entry.line);

function fenceParts(line) {
  const match = FENCE.exec(line);
  if (match === null) return null;
  const [whole, indent, fence] = match;
  const columns = [...indent].reduce((sum, character) => sum + (character === '\t' ? TAB_WIDTH : 1), 0);
  return { fence, columns, rest: line.slice(whole.length) };
}

// A line with a backtick after its backtick fence is inline code, and holds no
// opening fence. The indentation has no limit here, because a fence inside a
// list item sits as deep as the item's text.
function openingFence(line) {
  const parts = fenceParts(line);
  if (parts === null) return null;
  return parts.fence[0] === '`' && parts.rest.includes('`') ? null : parts;
}

// A fence line that fails this test is a line of the block.
function isClosingFence(line, opening) {
  const parts = fenceParts(line);
  return parts !== null && parts.fence[0] === opening.fence[0]
    && parts.fence.length >= opening.fence.length && parts.rest.trim() === ''
    && parts.columns - opening.columns < CODE_INDENT;
}

// The labels the reply block defines, outside its fenced code blocks. A
// definition may follow the table that uses it.
function definedLabels(lines) {
  const labels = new Set();
  let opening = null;
  for (const { line } of lines) {
    if (opening !== null) {
      if (isClosingFence(line, opening)) opening = null;
      continue;
    }
    const fence = openingFence(line);
    if (fence !== null) {
      opening = fence;
      continue;
    }
    const match = DEFINITION_LINE.exec(line);
    if (match !== null) labels.add(labelKey(match[1]));
  }
  return labels;
}

// A backslash makes the character after it literal, so an escaped backtick
// opens no code span and an escaped bracket closes no link text.
function isEscaped(text, index) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) backslashes++;
  return backslashes % 2 === 1;
}

function runLength(text, start) {
  let end = start;
  while (text[end] === '`') end++;
  return end - start;
}

// A code span opens at a run of backticks and closes at the next run of the
// same length, so a run with no such partner is a literal backtick. A
// backslash before a run makes that run literal. Returns each span's end by
// the start of its opening run.
function codeSpans(text) {
  const runs = [...text.matchAll(BACKTICK_RUN)].map((m) => ({
    start: m.index,
    end: m.index + m[0].length,
    literal: isEscaped(text, m.index),
  }));
  const nextOfLength = new Map();
  const partner = runs.map(() => -1);
  for (let i = runs.length - 1; i >= 0; i--) {
    const length = runs[i].end - runs[i].start;
    partner[i] = nextOfLength.get(length) ?? -1;
    nextOfLength.set(length, i);
  }
  const spans = new Map();
  for (let i = 0; i < runs.length; i++) {
    if (runs[i].literal || partner[i] === -1) continue;
    spans.set(runs[i].start, runs[partner[i]].end);
    i = partner[i];
  }
  return spans;
}

// The matching close bracket of each open bracket, with escapes and code spans
// taken as markdown draws them. Each link search is one lookup, so the scan
// stays linear in the cell's length.
function bracketMatches(text, spans) {
  const open = [];
  const matches = new Map();
  for (let i = 0; i < text.length;) {
    const character = text[i];
    if (character === '\\') {
      i += 2;
      continue;
    }
    if (character === '`') {
      const end = spans.get(i);
      i = end === undefined ? i + runLength(text, i) : end;
      continue;
    }
    if (character === '[') open.push(i);
    if (character === ']' && open.length > 0) matches.set(open.pop(), i);
    i++;
  }
  return matches;
}

// A link's target holds no parenthesis and no line break.
function linkTargetEnd(text, open) {
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] === '(' || text[i] === '\n') return -1;
    if (text[i] === ')') return i;
  }
  return -1;
}

// A reference link's label holds no unescaped bracket.
function labelEnd(text, open) {
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] === '\\') {
      i++;
      continue;
    }
    if (text[i] === '[') return -1;
    if (text[i] === ']') return i;
  }
  return -1;
}

// The link or image that starts at at, or null. A link's text may hold
// brackets, as a citation such as "[[12]](url)" does. A reference link
// resolves only against a label the reply block defines.
function linkRangeAt(text, at, labels, matches) {
  const open = text[at] === '!' ? at + 1 : at;
  const textEnd = matches.get(open) ?? -1;
  if (textEnd === -1) return null;
  const afterText = textEnd + 1;
  if (text[afterText] === '(') {
    const targetEnd = linkTargetEnd(text, afterText);
    if (targetEnd !== -1) return { start: at, end: targetEnd + 1 };
  }
  const textLabel = text.slice(open + 1, textEnd);
  if (text[afterText] === '[') {
    const end = labelEnd(text, afterText);
    if (end !== -1) {
      const written = text.slice(afterText + 1, end);
      if (labels.has(labelKey(written === '' ? textLabel : written))) return { start: at, end: end + 1 };
    }
  }
  return labels.has(labelKey(textLabel)) ? { start: at, end: afterText } : null;
}

// The cell's markup ranges: its links and images, and its code spans, as
// markdown draws them.
function markupRanges(text, labels) {
  const spans = codeSpans(text);
  const matches = bracketMatches(text, spans);
  const ranges = [];
  for (let i = 0; i < text.length;) {
    const character = text[i];
    if (character === '\\') {
      i += 2;
      continue;
    }
    if (character === '`') {
      const end = spans.get(i);
      if (end !== undefined) {
        ranges.push({ start: i, end });
        i = end;
      } else {
        i += runLength(text, i);
      }
      continue;
    }
    const link = character === '[' || (character === '!' && text[i + 1] === '[')
      ? linkRangeAt(text, i, labels, matches)
      : null;
    if (link !== null) {
      ranges.push(link);
      i = link.end;
      continue;
    }
    i++;
  }
  return ranges;
}

const BR_TAG = /<br\s*\/?>/gi;

function inRanges(index, ranges) {
  return ranges.some((range) => index >= range.start && index < range.end);
}

// The cell's text with each <br> tag outside the markup ranges replaced by a
// line break and spaces to the tag's length, and the cell's digit-holding
// text pieces counted on the same tags.
function presentLineBreaks(text, ranges) {
  const tags = [...text.matchAll(BR_TAG)].filter((m) => !inRanges(m.index, ranges));
  let presented = '';
  const pieces = [];
  let from = 0;
  for (const tag of tags) {
    pieces.push(text.slice(from, tag.index));
    presented += text.slice(from, tag.index) + '\n'.padEnd(tag[0].length, ' ');
    from = tag.index + tag[0].length;
  }
  pieces.push(text.slice(from));
  presented += text.slice(from);
  return { text: presented, digitsSpanPieces: pieces.filter((piece) => /\d/.test(piece)).length > 1 };
}

function linesWithStart(text) {
  let start = 0;
  return text.split('\n').map((line) => {
    const entry = { line, start };
    start += line.length + 1;
    return entry;
  });
}

function rowCells({ line, start }, rowIndex, labels) {
  const segments = [];
  let segmentStart = 0;
  for (let i = 0; i <= line.length; i++) {
    // A backslash keeps the character after it in the cell, so "\|" splits
    // no cell. A backslash that ends the line has no character to keep.
    if (line[i] === '\\' && i + 1 < line.length) {
      i++;
    } else if (i === line.length || line[i] === '|') {
      segments.push({ text: line.slice(segmentStart, i), start: start + segmentStart });
      segmentStart = i + 1;
    }
  }
  // The outer pipes are optional: a blank segment before the first pipe or
  // after the last one is no cell.
  const isOutside = (segment) => segment.text.trim() === '';
  return segments
    .slice(isOutside(segments[0]) ? 1 : 0, isOutside(segments.at(-1)) ? -1 : undefined)
    .map((segment, columnIndex) => {
      const ranges = markupRanges(segment.text, labels);
      return {
        ...segment, ...presentLineBreaks(segment.text, ranges), rowIndex, columnIndex, markupRanges: ranges,
      };
    });
}

// The header row is row 0 and the separator row presents no cells. A table
// inside a fenced code block is not a markdown table, and an unclosed fence
// covers the rest of the text.
export function markdownTables(text) {
  const lines = linesWithStart(text);
  const labels = definedLabels(lines);
  const tables = [];
  // The opening fence of the fenced code block the walk is inside, or null.
  let opening = null;
  for (let i = 0; i < lines.length; i++) {
    if (opening !== null) {
      if (isClosingFence(lines[i].line, opening)) opening = null;
      continue;
    }
    opening = openingFence(lines[i].line);
    const isHeaderRow = isRow(lines[i]) && isSeparatorRow(lines[i + 1]);
    if (!isHeaderRow) continue;

    const rows = [lines[i]];
    let j = i + 2;
    for (; isRow(lines[j]); j++) rows.push(lines[j]);
    tables.push(rows.flatMap((row, rowIndex) => rowCells(row, rowIndex, labels)));
    i = j - 1;
  }
  return tables;
}
