// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The markdown adapter: presents the markdown tables and the delimited blocks
// in a text as cells. listTables returns one list of cells per table, in the
// form the text table step's header states. A markdown table cell's markup ranges are its links, images,
// and code spans, as markdown draws them, so an escaped backtick or bracket is
// literal, a code span binds before a link's brackets, and a reference link
// counts only when the reply block defines its label. A <br> tag outside a
// markup range stands for a line break: the cell's text holds a line break in
// its place, as long as the tag, so every position still counts in the whole
// text. The tag then separates two text pieces, and digitsSpanPieces states
// whether the cell's digits sit in more than one. Markdown draws no link, code
// span, or <br> tag inside a fenced code block, so a delimited block's field
// has none of them.

import { readDelimitedText } from './library.js';

const FENCE = /^(\s*)(`{3,}|~{3,})/;
const BACKTICK_RUN = /`+/g;
// The indentation, in columns, at which markdown reads a line as code.
const CODE_INDENT = 4;
const TAB_WIDTH = 4;
// The first word of a fenced code block's label, in lower case, that makes the
// block a delimited block when its lines hold delimited text.
const DELIMITERS = new Map([['csv', ','], ['tsv', '\t']]);
// Matched against a trimmed line. With the outer whitespace in the pattern,
// the match time grows with the square of a long run of spaces.
const SEPARATOR_ROW = /^(?=.*\|)\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

// A link reference definition line: a label, a colon, a target, and an optional
// quoted title. It defines its label for the whole reply block and is no table
// cell.
const DEFINITION_LINE = /^ {0,3}\[((?:[^\\[\]]|\\.)+)\]:[ \t]*(?:<(?:\\.|[^<>\n])*>|\S+)(?:[ \t]+(?:"(?:\\.|[^"\n])*"|'(?:\\.|[^'\n])*'|\((?:\\.|[^)\n])*\)))?[ \t]*$/;

// A link label holds at most 999 characters, as markdown reads it.
const LABEL_LIMIT = 999;

// Markdown matches a label whatever its case and the spacing of its words.
const labelKey = (label) => label.trim().replace(/\s+/g, ' ').toLowerCase();

const definitionLabel = (line) => {
  const match = DEFINITION_LINE.exec(line.trimEnd());
  if (match === null || match[1].length > LABEL_LIMIT) return null;
  return labelKey(match[1]);
};

const isSeparatorRow = (entry) => entry !== undefined && SEPARATOR_ROW.test(entry.line.trim());
const isRow = (entry) => entry !== undefined && entry.line.includes('|')
  && openingFence(entry.line) === null && definitionLabel(entry.line) === null;

function fenceParts(line) {
  const match = FENCE.exec(line);
  if (match === null) return null;
  const [whole, indent, fence] = match;
  const columns = [...indent].reduce((sum, character) => sum + (character === '\t' ? TAB_WIDTH : 1), 0);
  return { fence, columns, rest: line.slice(whole.length) };
}

// A line with a backtick after its backtick fence is a code span, and holds no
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

// A backslash makes the character after it literal, so an escaped backtick
// opens no code span and an escaped bracket closes no link text.
function isEscaped(text, index) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) backslashes++;
  return backslashes % 2 === 1;
}

// A code span opens at a run of backticks and closes at the next run of the
// same length, so a run with no such partner is a literal backtick, and a
// backslash before a run makes that run literal. Maps the start of each run to
// where the scan continues after it, and whether that run opened a span.
function backtickRuns(text) {
  const found = [...text.matchAll(BACKTICK_RUN)].map((m) => ({
    start: m.index,
    end: m.index + m[0].length,
    literal: isEscaped(text, m.index),
  }));
  const nextOfLength = new Map();
  const partner = found.map(() => -1);
  for (let i = found.length - 1; i >= 0; i--) {
    const length = found[i].end - found[i].start;
    partner[i] = nextOfLength.get(length) ?? -1;
    nextOfLength.set(length, i);
  }
  const runs = new Map(found.map((run) => [run.start, { end: run.end, span: false }]));
  for (let i = 0; i < found.length; i++) {
    if (found[i].literal || partner[i] === -1) continue;
    runs.set(found[i].start, { end: found[partner[i]].end, span: true });
    i = partner[i];
  }
  return runs;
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

// The label between two positions, or null when it is longer than markdown
// reads a label.
function labelBetween(text, start, end) {
  return end - start <= LABEL_LIMIT ? text.slice(start, end) : null;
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
  const textLabel = labelBetween(text, open + 1, close);
  if (text[afterText] === '[') {
    const end = labelEnd(text, afterText);
    if (end !== -1) {
      const written = labelBetween(text, afterText + 1, end);
      const label = written === '' ? textLabel : written;
      if (label !== null && labels.has(labelKey(label))) return { start: at, end: end + 1 };
    }
  }
  return textLabel !== null && labels.has(labelKey(textLabel)) ? { start: at, end: afterText } : null;
}

// The cell's markup ranges: its links and images, and its code spans, as
// markdown draws them. One walk keeps the scan linear in the cell's length.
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

function labelDelimiter(opening) {
  return DELIMITERS.get(opening.rest.trim().split(/\s+/, 1)[0].toLowerCase());
}

// Markdown draws each line of a fenced code block without the indentation of
// its opening fence, up to the whitespace the line has.
function withoutFenceIndent({ line, start }, columns) {
  let removed = 0;
  for (let column = 0; column < columns && /[ \t]/.test(line[removed] ?? ''); removed++) {
    column += line[removed] === '\t' ? TAB_WIDTH : 1;
  }
  return { line: line.slice(removed), start: start + removed };
}

// The fields of a labeled block as cells, or none when its lines are not
// delimited text. The reader reads the lines as markdown draws them, and each
// cell holds the text and the start the field has in the whole text.
function delimitedCells(text, blockLines, opening) {
  const drawn = blockLines.map((entry) => withoutFenceIndent(entry, opening.columns));
  const read = readDelimitedText(drawn.map(({ line }) => `${line}\n`).join(''), labelDelimiter(opening));
  if (read === null) return [];
  // The fields come in text order, so one pass over the lines places them all.
  let lineIndex = 0;
  let lineStart = 0;
  const placeInText = (position) => {
    while (position > lineStart + drawn[lineIndex].line.length) {
      lineStart += drawn[lineIndex].line.length + 1;
      lineIndex++;
    }
    return drawn[lineIndex].start + position - lineStart;
  };
  return read.rows.flatMap((fields, rowIndex) => fields.map((field, columnIndex) => {
    const start = placeInText(field.start);
    return {
      text: text.slice(start, placeInText(field.end)),
      start,
      rowIndex,
      columnIndex,
      markupRanges: [],
      digitsSpanPieces: false,
      delimited: { delimiter: read.delimiter, isQuoted: field.isQuoted },
    };
  }));
}

// In a markdown table, the header row is row 0 and the separator row presents
// no cells. A table inside a fenced code block is not a markdown table, and an
// unclosed fence covers the rest of the text. A labeled block counts only once
// its closing fence arrives: a half-written row makes the rows uneven, so a
// block still arriving would switch between simplified and original. A
// definition may follow the table that uses it, so the walk collects every
// label before it builds any markdown table's cells.
export function listTables(text) {
  const lines = linesWithStart(text);
  const labels = new Set();
  const tables = [];
  // The opening fence of the fenced code block the walk is inside, or null,
  // and the index of the first line under it.
  let opening = null;
  let blockStart = 0;
  for (let i = 0; i < lines.length; i++) {
    if (opening !== null) {
      if (!isClosingFence(lines[i].line, opening)) continue;
      if (labelDelimiter(opening) !== undefined) {
        const blockLines = lines.slice(blockStart, i);
        const fence = opening;
        tables.push(() => delimitedCells(text, blockLines, fence));
      }
      opening = null;
      continue;
    }
    const fence = openingFence(lines[i].line);
    if (fence !== null) {
      opening = fence;
      blockStart = i + 1;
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
