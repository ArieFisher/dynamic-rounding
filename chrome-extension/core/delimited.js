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
  const textEnd = endOfLastRow(text);
  const rows = [];
  let row = [];
  let position = 0;
  for (;;) {
    const field = readField(text, position, textEnd, delimiter);
    row.push(field);
    position = field.isQuoted ? field.end + 1 : field.end;
    if (position < textEnd && text[position] === delimiter) {
      position++;
      continue;
    }
    if (row.length < 2 || (rows.length > 0 && row.length !== rows[0].length)) return null;
    rows.push(row);
    if (position >= textEnd) return { delimiter, rows };
    position += text[position] === '\r' ? 2 : 1;
    row = [];
  }
}

// Blank lines at the end of the text, empty or of spaces alone, hold no row. A
// tab there is a delimiter, so it stays in its row.
function endOfLastRow(text) {
  let textEnd = text.length;
  for (let i = text.length - 1; i >= 0 && ' \r\n'.includes(text[i]); i--) {
    if (text[i] === '\n') textEnd = text[i - 1] === '\r' ? i - 1 : i;
  }
  return textEnd;
}

function readField(text, start, textEnd, delimiter) {
  if (text[start] === '"') {
    const close = closingQuote(text, start, textEnd, delimiter);
    if (close !== -1) return { start: start + 1, end: close, isQuoted: true };
  }
  let end = start;
  while (!isFieldEnd(text, end, textEnd, delimiter)) end++;
  return { start, end, isQuoted: false };
}

// The first quote after `open` that is not one of a doubled pair closes the
// field, when the field ends there. Otherwise -1: the opening quote is a plain
// character.
function closingQuote(text, open, textEnd, delimiter) {
  for (let i = open + 1; i < textEnd; i++) {
    if (text[i] !== '"') continue;
    if (text[i + 1] !== '"') return isFieldEnd(text, i + 1, textEnd, delimiter) ? i : -1;
    i++;
  }
  return -1;
}

function isFieldEnd(text, position, textEnd, delimiter) {
  return position >= textEnd || text[position] === delimiter || text[position] === '\n'
    || (text[position] === '\r' && text[position + 1] === '\n');
}
