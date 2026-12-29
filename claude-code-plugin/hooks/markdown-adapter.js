// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The markdown adapter: presents the markdown tables and the delimited blocks
// in a text as cells. listTables returns one list of cells per table, in the
// form the text table step's header states.

import { DR_DELIMITED } from './library.js';

const FENCE = /^(\s*)(`{3,}|~{3,})/;
// A fence, also after list markers on its line. Markdown reads five or more
// spaces after a list marker as the indentation of code, and a number of 10 or
// more digits as no list marker.
const OPENING_FENCE = /^(\s*(?:(?:[-+*]|\d{1,9}[.)]) {1,4})*)(`{3,}|~{3,})/;
const BACKTICK_RUN = /`+/g;
// The indentation, in columns, at which markdown reads a line as code.
const CODE_INDENT = 4;
// The columns a tab counts for in indentation. Not the tab width, which places
// the columns of a TSV row.
const INDENT_TAB_COLUMNS = 4;
const indentColumns = (character) => (character === '\t' ? INDENT_TAB_COLUMNS : 1);
// The first word of a labeled block's label, in lower case, and the delimiter it
// sets.
const DELIMITERS = new Map([['csv', ','], ['tsv', '\t']]);
// Matched against a trimmed line. With the outer whitespace in the pattern,
// the match time grows with the square of a long run of spaces.
const SEPARATOR_ROW = /^(?=.*\|)\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

// A link reference definition line: a label, a colon, a target, and an optional
// title. It defines its label for the whole reply block and is no table row.
const DEFINITION_LINE = /^ {0,3}\[((?:[^\\[\]]|\\.)+)\]:[ \t]*(?:<(?:\\[<>]|[^<>])*>|\S+)(?:[ \t]+(?:"(?:\\"|[^"])*"|'(?:\\'|[^'])*'|\((?:\\\)|[^)])*\)))?$/;

// A reference link label holds at most 999 characters, as markdown reads it.
const LABEL_LIMIT = 999;

// Markdown matches a label whatever its case and the spacing of its words. A
// label past the limit has no key, so it matches none.
const labelKey = (label) => (label.length > LABEL_LIMIT
  ? null
  : label.trim().replace(/\s+/g, ' ').toLowerCase());

const definitionLabel = (line) => {
  const match = DEFINITION_LINE.exec(line.trimEnd());
  return match === null ? null : labelKey(match[1]);
};

const isSeparatorRow = (entry) => entry !== undefined && SEPARATOR_ROW.test(entry.line.trim());
const isRow = (entry) => entry !== undefined && entry.line.includes('|')
  && openingFence(entry.line) === null && definitionLabel(entry.line) === null;

function fenceParts(line, pattern) {
  const match = pattern.exec(line);
  if (match === null) return null;
  const [whole, indent, fence] = match;
  const columns = [...indent].reduce((sum, character) => sum + indentColumns(character), 0);
  return { fence, columns, rest: line.slice(whole.length) };
}

// A backtick fence with another backtick later on its line opens no block. The
// indentation has no limit here, because a fence inside a list item sits as
// deep as the item's text. List markers before the fence count as
// indentation, because markdown draws the block's lines without their width.
function openingFence(line) {
  const parts = fenceParts(line, OPENING_FENCE);
  if (parts === null) return null;
  return parts.fence[0] === '`' && parts.rest.includes('`') ? null : parts;
}

// A fence line that fails this test is a line of the block, and so is a fence
// after a list marker.
function isClosingFence(line, opening) {
  const parts = fenceParts(line, FENCE);
  return parts !== null && parts.fence[0] === opening.fence[0]
    && parts.fence.length >= opening.fence.length && parts.rest.trim() === ''
    && parts.columns - opening.columns < CODE_INDENT;
}

// A backslash makes the character after it literal, so an escaped exclamation
// mark starts no image and an escaped backtick starts no run.
function isEscaped(text, index) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) backslashes++;
  return backslashes % 2 === 1;
}

// A code span opens at a run of backticks and closes at the next run of the
// same length, so a run with no such partner is a literal backtick. Outside a
// code span a backslash makes the character after it literal, so an escaped
// backtick is dropped and the rest of its backticks form the next run; inside
// a code span a backslash is literal. Maps the start of each run to where the
// scan continues after it, and whether that run opened a span.
function backtickRuns(text) {
  const found = [...text.matchAll(BACKTICK_RUN)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  const indicesByLength = new Map();
  found.forEach((run, index) => {
    const length = run.end - run.start;
    if (!indicesByLength.has(length)) indicesByLength.set(length, []);
    indicesByLength.get(length).push(index);
  });
  const cursors = new Map();
  const nextRunOfLength = (length, after) => {
    const indices = indicesByLength.get(length);
    if (indices === undefined) return -1;
    let cursor = cursors.get(length) ?? 0;
    while (cursor < indices.length && indices[cursor] <= after) cursor++;
    cursors.set(length, cursor);
    return cursor < indices.length ? indices[cursor] : -1;
  };
  const runs = new Map(found.map((run) => [run.start, { end: run.end, span: false }]));
  for (let i = 0; i < found.length;) {
    const run = found[i];
    const start = run.start + (isEscaped(text, run.start) ? 1 : 0);
    if (start === run.end) {
      i++;
      continue;
    }
    const partner = nextRunOfLength(run.end - start, i);
    if (partner === -1) {
      runs.set(start, { end: run.end, span: false });
      i++;
      continue;
    }
    runs.set(start, { end: found[partner].end, span: true });
    i = partner + 1;
  }
  return runs;
}

// The deepest nesting of parentheses a link target may hold: 32. The markdown
// specification asks for at least three levels and allows a limit; 32 stops a
// cell of thousands of opening parentheses from taking quadratic time.
const LINK_TARGET_NESTING_LIMIT = 32;

// The end of a link's target, or -1. A target holds balanced parentheses, and
// a backslash makes the character after it literal. A target nested deeper than
// LINK_TARGET_NESTING_LIMIT is not read.
function linkTargetEnd(text, open) {
  let depth = 0;
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] === '\\') {
      i++;
      continue;
    }
    if (text[i] === '(') {
      depth++;
      if (depth > LINK_TARGET_NESTING_LIMIT) return -1;
      continue;
    }
    if (text[i] === ')') {
      if (depth === 0) return i;
      depth--;
    }
  }
  return -1;
}

// A reference link label holds no unescaped bracket.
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

// The link or image whose text closes at close, with its target or label, or
// null. A reference link resolves only against a label the reply block
// defines.
function linkRangeAt(text, open, close, labels) {
  const hasImageMark = open > 0 && text[open - 1] === '!' && !isEscaped(text, open - 1);
  const at = hasImageMark ? open - 1 : open;
  const afterText = close + 1;
  if (text[afterText] === '(') {
    const targetEnd = linkTargetEnd(text, afterText);
    if (targetEnd !== -1) return { start: at, end: targetEnd + 1 };
  }
  const textLabel = text.slice(open + 1, close);
  const end = text[afterText] === '[' ? labelEnd(text, afterText) : -1;
  if (end !== -1) {
    const label = text.slice(afterText + 1, end) || textLabel;
    if (labels.has(labelKey(label))) return { start: at, end: end + 1 };
  }
  return labels.has(labelKey(textLabel)) ? { start: at, end: afterText } : null;
}

// The cell's markup ranges: its links, images, and code spans, as markdown
// draws them. An escaped bracket is literal, and a code span binds before a
// link's brackets. One walk keeps the scan linear in the cell's length.
function markupRanges(text, labels) {
  const runs = backtickRuns(text);
  const ranges = [];
  const open = [];
  for (let i = 0; i < text.length;) {
    const character = text[i];
    if (character === '\\') {
      i += 2;
      continue;
    }
    if (character === '`') {
      const run = runs.get(i);
      if (run.span) ranges.push({ start: i, end: run.end });
      i = run.end;
      continue;
    }
    if (character === '[') open.push(i);
    if (character === ']') {
      const link = open.length > 0 ? linkRangeAt(text, open.pop(), i, labels) : null;
      if (link !== null) {
        ranges.push(link);
        i = link.end;
        continue;
      }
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
// line break, the position of each replaced tag, and whether the cell's digits
// sit in more than one text piece. Spaces fill the line break to the tag's
// length, so every position still counts in the whole text. A cell sits on one
// line of the whole text, so its only line breaks are those tags, and each one
// separates two text pieces.
function presentLineBreaks(text, ranges) {
  const pieceBreaks = [];
  const presented = text.replace(BR_TAG, (tag, index) => {
    if (inRanges(index, ranges)) return tag;
    pieceBreaks.push(index);
    return '\n'.padEnd(tag.length, ' ');
  });
  return {
    text: presented,
    pieceBreaks,
    digitsSpanPieces: presented.split('\n').filter((piece) => /\d/.test(piece)).length > 1,
  };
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

function fenceLabelDelimiter(opening) {
  return DELIMITERS.get(opening.rest.trim().split(/\s+/, 1)[0].toLowerCase());
}

// Markdown draws each line of a fenced code block without the indentation of
// its opening fence, list markers included, up to the whitespace the line has.
function withoutFenceIndent({ line, start }, columns) {
  let removed = 0;
  let column = 0;
  while (column < columns && (line[removed] === ' ' || line[removed] === '\t')) {
    column += indentColumns(line[removed]);
    removed++;
  }
  return { line: line.slice(removed), start: start + removed };
}

// The fields of a labeled block as cells, or none when its lines are not
// delimited text. The reader reads the lines as markdown draws them, and each
// cell holds the text and the start the field has in the whole text. Markdown
// draws no link, code span, or <br> tag inside a fenced code block, so a field
// has no markup range and is one text piece.
function delimitedCells(text, blockLines, fenceColumns, delimiter) {
  const drawn = blockLines.map((entry) => withoutFenceIndent(entry, fenceColumns));
  const read = DR_DELIMITED.readDelimitedText(drawn.map(({ line }) => `${line}\n`).join(''), delimiter);
  if (read === null) return [];
  // The place in the whole text of each character the reader read.
  const places = drawn.flatMap(({ line, start }) => Array.from({ length: line.length + 1 }, (_, i) => start + i));
  return read.rows.flatMap((fields, rowIndex) => fields.map((field, columnIndex) => {
    const start = places[field.start];
    return {
      text: text.slice(start, places[field.end]),
      start,
      rowIndex,
      columnIndex,
      markupRanges: [],
      pieceBreaks: [],
      digitsSpanPieces: false,
      delimited: { delimiter, isQuoted: field.isQuoted },
    };
  }));
}

// In a markdown table, the header row is row 0 and the separator row presents
// no cells. A table inside a fenced code block is not a markdown table, and an
// unclosed fence covers the rest of the text. A labeled block counts only once
// its closing fence arrives: a half-written row makes the rows uneven, so a
// block still arriving would switch between simplified and original. A
// definition may follow the table that uses it, so the walk collects every
// reference link label before it builds any markdown table's cells.
export function listTables(text) {
  const lines = linesWithStart(text);
  const labels = new Set();
  const tables = [];
  for (let i = 0; i < lines.length; i++) {
    const opening = openingFence(lines[i].line);
    if (opening !== null) {
      const blockStart = i + 1;
      i = blockStart;
      while (i < lines.length && !isClosingFence(lines[i].line, opening)) i++;
      const delimiter = fenceLabelDelimiter(opening);
      if (i < lines.length && delimiter !== undefined) {
        const blockLines = lines.slice(blockStart, i);
        tables.push(() => delimitedCells(text, blockLines, opening.columns, delimiter));
      }
      continue;
    }
    const label = definitionLabel(lines[i].line);
    if (label !== null) labels.add(label);
    if (!isRow(lines[i]) || !isSeparatorRow(lines[i + 1])) continue;

    const rows = [lines[i]];
    let j = i + 2;
    for (; isRow(lines[j]); j++) rows.push(lines[j]);
    tables.push(() => rows.flatMap((row, rowIndex) => rowCells(row, rowIndex, labels)));
    i = j - 1;
  }
  return tables.map((cellsOf) => cellsOf()).filter((cells) => cells.length > 0);
}
