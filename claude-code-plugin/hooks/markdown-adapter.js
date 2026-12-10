// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The markdown adapter: presents the markdown tables in a text as cells.
// markdownTables returns one list of cells per table, in the form the text
// table step's header states. A cell's markup ranges are its links, images,
// and code spans. A <br> tag outside a markup range stands for a line break:
// the cell's text holds a line break in its place, as long as the tag, so
// every position still counts in the whole text. The tag then separates two
// text pieces, and digitsSpanPieces states whether the cell's digits sit in
// more than one.

const FENCE = /^(\s*)(`{3,}|~{3,})/;
// The indentation, in columns, at which markdown reads a line as code.
const CODE_INDENT = 4;
const TAB_WIDTH = 4;
// Matched against a trimmed line. With the outer whitespace in the pattern,
// the match time grows with the square of a long run of spaces.
const SEPARATOR_ROW = /^(?=.*\|)\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

const isSeparatorRow = (entry) => entry !== undefined && SEPARATOR_ROW.test(entry.line.trim());
const isRow = (entry) => entry !== undefined && entry.line.includes('|') && openingFence(entry.line) === null;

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

// A link's text may hold brackets one level deep, as a citation such as
// "[[12]](url)" does; its target holds no parenthesis and no line break.
// Each search stops at the next unmatched bracket, so the scan stays linear
// in the cell's length.
const LINK = /!?\[(?:[^[\]]|\[[^[\]]*\])*\]\([^()\n]*\)/g;
const BACKTICK_RUN = /`+/g;

// A code span opens at a run of backticks and closes at the next run of the
// same length. A run with no such partner is a literal backtick.
function codeSpanRanges(text) {
  const runs = [...text.matchAll(BACKTICK_RUN)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  const nextOfLength = new Map();
  const partner = runs.map(() => -1);
  for (let i = runs.length - 1; i >= 0; i--) {
    const length = runs[i].end - runs[i].start;
    partner[i] = nextOfLength.get(length) ?? -1;
    nextOfLength.set(length, i);
  }
  const ranges = [];
  for (let i = 0; i < runs.length; i++) {
    if (partner[i] === -1) continue;
    ranges.push({ start: runs[i].start, end: runs[partner[i]].end });
    i = partner[i];
  }
  return ranges;
}

function markupRanges(text) {
  const links = [...text.matchAll(LINK)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  return [...links, ...codeSpanRanges(text)];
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

function rowCells({ line, start }, rowIndex) {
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
      const ranges = markupRanges(segment.text);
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
    tables.push(rows.flatMap(rowCells));
    i = j - 1;
  }
  return tables;
}
