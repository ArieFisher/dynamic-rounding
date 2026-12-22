// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * Delimited text: rows of fields, one row to a line, with one delimiter, a
 * comma or a tab, between fields. This file divides a text into fields and
 * reads nothing inside one: the caller lists the fields as cells for the
 * classification ladder.
 *
 * Every read runs in time linear in the text's length and stops at the first
 * uneven row, so a caller can try any text.
 */

/**
 * Returns { delimiter, rows }, where each row lists its fields as
 * { start, end, isQuoted }: positions in the text, with a quoted field's outer
 * quotes left out. Returns null unless every row holds the same count of
 * fields, two or more. With no delimiter, a text that tabs divide into even
 * rows reads as tab-separated, and any other text as comma-separated.
 */
function readDelimitedText(text, delimiter) {
  if (delimiter === undefined) {
    return readDelimitedText(text, '\t') || readDelimitedText(text, ',');
  }
  const span = rowSpan(text, delimiter);
  const rows = [];
  let row = [];
  let position = span.start;
  for (;;) {
    const field = readField(text, position, delimiter);
    row.push(field);
    position = field.isQuoted ? field.end + 1 : field.end;
    if (text[position] === delimiter) {
      position++;
      continue;
    }
    if (row.length < 2 || (rows.length > 0 && row.length !== rows[0].length)) return null;
    rows.push(row);
    if (position >= span.end) return { delimiter, rows };
    position += text[position] === '\r' ? 2 : 1;
    row = [];
  }
}

// Blank lines before the first row and after the last hold no row. A line of
// tabs alone is blank in comma-separated text; in tab-separated text it is a
// row of empty fields.
function rowSpan(text, delimiter) {
  const blank = delimiter === '\t' ? ' \r\n' : ' \t\r\n';
  let start = 0;
  let end = text.length;
  for (let i = 0; i < text.length && blank.includes(text[i]); i++) {
    if (text[i] === '\n') start = i + 1;
  }
  for (let i = text.length - 1; i >= 0 && blank.includes(text[i]); i--) {
    if (text[i] === '\n') end = text[i - 1] === '\r' ? i - 1 : i;
  }
  return { start, end };
}

function readField(text, start, delimiter) {
  if (text[start] === '"') {
    const close = closingQuote(text, start, delimiter);
    if (close !== -1) return { start: start + 1, end: close, isQuoted: true };
  }
  let end = start;
  while (!isFieldEnd(text, end, delimiter)) end++;
  return { start, end, isQuoted: false };
}

// The first quote after `open` that is not one of a doubled pair closes the
// field, when the field ends there. Otherwise -1: the opening quote is a plain
// character.
function closingQuote(text, open, delimiter) {
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] !== '"') continue;
    if (text[i + 1] !== '"') return isFieldEnd(text, i + 1, delimiter) ? i : -1;
    i++;
  }
  return -1;
}

function isFieldEnd(text, position, delimiter) {
  return position >= text.length || text[position] === delimiter || text[position] === '\n'
    || (text[position] === '\r' && text[position + 1] === '\n');
}
