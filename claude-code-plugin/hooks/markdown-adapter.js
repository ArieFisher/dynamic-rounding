// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The markdown adapter: presents the markdown tables and the delimited blocks
// in a text as cells. listTables returns one list of cells per table, in the
// form the text table step's header states.

import { DR_DELIMITED } from './library.js';

const FENCE_RUN = /(`{3,}|~{3,})/y;
// A list marker, with a number of 10 or more digits read as no list marker.
const LIST_MARKER = /(?:[-+*]|\d{1,9}[.)])/y;
const BACKTICK_RUN = /`+/g;
// The indentation, in columns, at which markdown reads a line as code.
const CODE_INDENT = 4;
// A tab advances to the next multiple of four columns, as markdown counts
// indentation. Not the tab width, which places the columns of a TSV row.
const TAB_COLUMNS = 4;
// The first word of a labeled block's label, in lower case, and the delimiter it
// sets.
const DELIMITERS = new Map([['csv', ','], ['tsv', '\t']]);
// Matched against a trimmed line. With the outer whitespace in the pattern,
// the match time grows with the square of a long run of spaces.
const SEPARATOR_ROW = /^(?=.*\|)\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;

// A link destination in angle brackets: no unescaped `<` or `>` and no line
// ending inside.
const ANGLE_DESTINATION = /<(?:\\[\s\S]|[^<>\\\n])*>/y;
// A link title in double quotes, single quotes, or parentheses. A backslash
// makes the ASCII punctuation after it literal.
const TITLE = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|\((?:\\.|[^()\\\n])*\)/y;
// The label, colon, and spaces or tabs after them that start a link reference
// definition.
const DEFINITION_LABEL = /^\[((?:[^\\[\]]|\\.)+)\]:[ \t]*/;
// The deepest nesting of parentheses a link target may hold. The markdown
// specification asks for at least three levels and allows a limit; this one
// stops a cell of thousands of opening parentheses from taking quadratic time.
const LINK_TARGET_NESTING_LIMIT = 32;

function matchAt(pattern, text, index) {
  pattern.lastIndex = index;
  return pattern.exec(text);
}

// Reads spaces and tabs from index, advancing column to the next multiple of
// four for each tab. It stops at limit columns.
function readSpaces(text, index, column = 0, limit = Infinity) {
  let i = index;
  while (column < limit && (text[i] === ' ' || text[i] === '\t')) {
    column = text[i] === '\t' ? column + TAB_COLUMNS - (column % TAB_COLUMNS) : column + 1;
    i++;
  }
  return { end: i, column };
}

const skipSpacesOrTabs = (text, index) => readSpaces(text, index).end;

const isAsciiControlCharacter = (character) => {
  const code = character.charCodeAt(0);
  return code < 0x20 || code === 0x7f;
};

const isAsciiPunctuation = (character) => {
  if (character === undefined) return false;
  const code = character.charCodeAt(0);
  return (code >= 0x21 && code <= 0x2f) || (code >= 0x3a && code <= 0x40)
    || (code >= 0x5b && code <= 0x60) || (code >= 0x7b && code <= 0x7e);
};

// The end of a link destination that is not in angle brackets: a sequence with
// no space or ASCII control character, balanced parentheses, and a backslash
// escape only before ASCII punctuation. A closing parenthesis at the outer
// level ends the destination.
function plainDestinationEnd(text, start) {
  let depth = 0;
  let i = start;
  for (; i < text.length; i++) {
    const character = text[i];
    if (character === '\\' && isAsciiPunctuation(text[i + 1])) {
      i++;
      continue;
    }
    if (character === '(') {
      depth++;
      if (depth > LINK_TARGET_NESTING_LIMIT) return -1;
      continue;
    }
    if (character === ')') {
      if (depth === 0) break;
      depth--;
      continue;
    }
    if (character === ' ' || isAsciiControlCharacter(character)) break;
  }
  return depth === 0 ? i : -1;
}

// The end of a link destination in either form: in angle brackets, or one with
// no space or ASCII control character. A no-break space is an ordinary
// character.
function destinationEnd(text, start) {
  if (text[start] === '<') {
    const match = matchAt(ANGLE_DESTINATION, text, start);
    return match === null ? -1 : start + match[0].length;
  }
  return plainDestinationEnd(text, start);
}

// Reads a list marker at index and the spaces or tabs after it, advancing
// column. Returns null when no list marker starts at index or no space or tab
// follows it.
function readListMarker(line, index, column) {
  const marker = matchAt(LIST_MARKER, line, index);
  if (marker === null) return null;
  const markerEnd = index + marker[0].length;
  const markerColumn = column + marker[0].length;
  const spaces = readSpaces(line, markerEnd, markerColumn);
  if (spaces.end === markerEnd) return null;
  return { end: spaces.end, column: spaces.column, spaceColumns: spaces.column - markerColumn };
}

// A definition line may sit after any indentation, block quote marks, and list
// markers. It defines its label for the whole reply block and is no table row.
function stripDefinitionPrefix(line) {
  let index = 0;
  for (;;) {
    index = skipSpacesOrTabs(line, index);
    if (line[index] === '>') {
      index++;
      continue;
    }
    const marker = readListMarker(line, index, 0);
    if (marker === null) return index === 0 ? line : line.slice(index);
    index = marker.end;
  }
}

// A reference link label holds at most 999 characters, as markdown reads it.
const LABEL_LIMIT = 999;

// Markdown matches a label whatever its case and the spacing of its words. A
// label past the limit has no key, so it matches none.
const labelKey = (label) => (label.length > LABEL_LIMIT
  ? null
  : label.trim().replace(/\s+/g, ' ').toLowerCase());

// Reads a link destination and an optional title separated from it by spaces
// or tabs, after a link's opening parenthesis or a definition's colon. Returns
// the index of the terminator, or -1; a null terminator stands for the end of
// the line.
function targetEnd(text, start, terminator) {
  const atTerminator = (index) => (terminator === null
    ? index === text.length
    : text[index] === terminator);
  let i = skipSpacesOrTabs(text, start);
  if (!atTerminator(i)) {
    i = destinationEnd(text, i);
    if (i === -1) return -1;
    if (atTerminator(i)) return i;
    if (text[i] !== ' ' && text[i] !== '\t') return -1;
    i = skipSpacesOrTabs(text, i);
    if (atTerminator(i)) return i;
    const title = matchAt(TITLE, text, i);
    if (title === null) return -1;
    i = skipSpacesOrTabs(text, i + title[0].length);
  }
  return atTerminator(i) ? i : -1;
}

// A definition line: a label, a colon, a destination, and an optional title.
// The destination and title use the link target's forms.
const definitionLabel = (line) => {
  if (!line.includes('[')) return null;
  const body = stripDefinitionPrefix(line.replace(/\r$/, '').replace(/[ \t]+$/, ''));
  const start = DEFINITION_LABEL.exec(body);
  if (start === null) return null;
  const end = targetEnd(body, start[0].length, null);
  return end === -1 || end === start[0].length ? null : labelKey(start[1]);
};

const isSeparatorRow = (entry) => entry !== undefined && SEPARATOR_ROW.test(entry.line.trim());

function fenceAt(line, index) {
  const match = matchAt(FENCE_RUN, line, index);
  return match === null ? null : { fence: match[0], rest: line.slice(index + match[0].length) };
}

// A fence line, with list markers allowed before the fence when a caller asks.
// List markers count as indentation, because markdown draws the block's lines
// without their width. A tab advances to the next multiple of four columns,
// and five or more columns of spaces or tabs after a list marker make the text
// indented code, so no fence opens.
function fenceParts(line, allowListMarkers) {
  let { end: i, column } = readSpaces(line, 0);
  if (allowListMarkers) {
    for (;;) {
      const marker = readListMarker(line, i, column);
      if (marker === null) break;
      if (marker.spaceColumns > CODE_INDENT) return null;
      i = marker.end;
      column = marker.column;
    }
  }
  const parts = fenceAt(line, i);
  return parts === null ? null : { ...parts, columns: column };
}

// A backtick fence with another backtick later on its line opens no block. The
// indentation has no limit here, because a fence inside a list item sits as
// deep as the item's text.
function openingFence(line) {
  const parts = fenceParts(line, true);
  return parts === null || (parts.fence[0] === '`' && parts.rest.includes('`')) ? null : parts;
}

// A fence line that fails this test is a line of the block, and so is a fence
// after a list marker.
function isClosingFence(line, opening) {
  const parts = fenceParts(line, false);
  return parts !== null && parts.fence[0] === opening.fence[0]
    && parts.fence.length >= opening.fence.length && parts.rest.trim() === ''
    && parts.columns - opening.columns < CODE_INDENT;
}

// A backslash makes the character after it literal, so an escaped exclamation
// mark starts no image.
function isEscaped(text, index) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) backslashes++;
  return backslashes % 2 === 1;
}

// A code span closes at the next backtick run of the same length, so a run with
// no such partner is literal. A backslash inside a code span is literal, so it
// shortens no partner. Each call to the reader takes a later position than the
// last one: a call drops the starts the walk has passed, which keeps the walk
// linear.
function backtickRunReader(text) {
  // Each list holds its last run's start first, so the passed starts drop off
  // its end.
  const startsByLength = new Map();
  for (const { 0: { length }, index } of [...text.matchAll(BACKTICK_RUN)].reverse()) {
    if (!startsByLength.has(length)) startsByLength.set(length, []);
    startsByLength.get(length).push(index);
  }
  return (start) => {
    let end = start;
    while (text[end] === '`') end++;
    const length = end - start;
    const starts = startsByLength.get(length) ?? [];
    while (starts.at(-1) <= start) starts.pop();
    const partnerStart = starts.at(-1);
    return partnerStart === undefined
      ? { end, opensCodeSpan: false }
      : { end: partnerStart + length, opensCodeSpan: true };
  };
}

// The position of the parenthesis that closes a link's target, or -1. A target
// holds a destination in angle brackets or one with no space or ASCII control
// character, an optional title in double quotes, single quotes, or
// parentheses, and spaces or tabs around each.
function linkTargetEnd(text, open) {
  return targetEnd(text, open + 1, ')');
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
  const hasImageMark = text[open - 1] === '!' && !isEscaped(text, open - 1);
  const start = hasImageMark ? open - 1 : open;
  const afterText = close + 1;
  if (text[afterText] === '(') {
    const targetEnd = linkTargetEnd(text, afterText);
    if (targetEnd !== -1) return { start, end: targetEnd + 1 };
  }
  const textLabel = text.slice(open + 1, close);
  const end = text[afterText] === '[' ? labelEnd(text, afterText) : -1;
  if (end !== -1) {
    const label = text.slice(afterText + 1, end) || textLabel;
    if (labels.has(labelKey(label))) return { start, end: end + 1 };
  }
  return labels.has(labelKey(textLabel)) ? { start, end: afterText } : null;
}

// The cell's markup ranges: its links, images, and code spans, as markdown
// draws them. One walk reads the cell from left to right, which keeps the time
// linear in the cell's length. The walk pairs a backtick run only when it
// reaches the run. A code span that opens inside a link's text therefore hides
// the brackets it holds, and a backtick inside a link's target belongs to the
// target and pairs with no later backtick. Outside a code span, a backslash
// makes the character after it literal, so a run starts after an escaped
// backtick.
function markupRanges(text, labels) {
  const readBacktickRun = backtickRunReader(text);
  const ranges = [];
  const open = [];
  for (let i = 0; i < text.length;) {
    const character = text[i];
    if (character === '\\') {
      i += 2;
      continue;
    }
    if (character === '`') {
      const run = readBacktickRun(i);
      if (run.opensCodeSpan) ranges.push({ start: i, end: run.end });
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
// line break, and the position of each replaced tag, where one text piece ends
// and the next starts. Spaces fill the line break to the tag's length, so every
// position still counts in the whole text.
function presentLineBreaks(text, ranges) {
  const pieceBreaks = [];
  const presented = text.replace(BR_TAG, (tag, index) => {
    if (inRanges(index, ranges)) return tag;
    pieceBreaks.push(index);
    return '\n'.padEnd(tag.length, ' ');
  });
  return { text: presented, pieceBreaks };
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
  const isBlank = (segment) => segment.text.trim() === '';
  return segments
    .slice(isBlank(segments[0]) ? 1 : 0, isBlank(segments.at(-1)) ? -1 : undefined)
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
// its opening fence, list markers included, up to the spaces or tabs the line
// has.
function withoutFenceIndent({ line, start }, columns) {
  const { end: removed } = readSpaces(line, 0, 0, columns);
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
  // The position in the whole text of each character the reader read.
  const positions = drawn.flatMap(({ line, start }) => Array.from({ length: line.length + 1 }, (_, i) => start + i));
  return read.rows.flatMap((fields, rowIndex) => fields.map((field, columnIndex) => {
    const start = positions[field.start];
    return {
      text: text.slice(start, positions[field.end]),
      start,
      rowIndex,
      columnIndex,
      markupRanges: [],
      pieceBreaks: [],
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
    const line = lines[i].line;
    const opening = openingFence(line);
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
    const label = definitionLabel(line);
    if (label !== null) labels.add(label);
    if (label !== null || !line.includes('|') || !isSeparatorRow(lines[i + 1])) continue;

    const rows = [lines[i]];
    let j = i + 2;
    for (; j < lines.length; j++) {
      const rowLine = lines[j].line;
      if (!rowLine.includes('|') || openingFence(rowLine) !== null
        || definitionLabel(rowLine) !== null) break;
      rows.push(lines[j]);
    }
    tables.push(() => rows.flatMap((row, rowIndex) => rowCells(row, rowIndex, labels)));
    i = j - 1;
  }
  return tables.map((cellsOf) => cellsOf()).filter((cells) => cells.length > 0);
}
