// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * Delimited text: rows of fields, one row to a line, with one delimiter, a
 * comma or a tab, between fields. readDelimitedText divides a text into fields
 * and reads nothing inside one: the caller lists the fields as cells for the
 * classification ladder. fitDelimitedPatches then fits the table step's patches
 * to the delimiter.
 *
 * Every read of a text into fields runs in time linear in the text's length and
 * stops at the first uneven row, so a caller can try any text.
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

/**
 * The table step's patched cells with the delimited-text rules applied. A cell
 * with no delimited field passes through unchanged. The cells of a delimited
 * text arrive row by row, each row left to right with no field left out.
 * The tab width is settings.tabWidth, or 8 when the settings hold none.
 */
function fitDelimitedPatches(patchedCells, settings) {
  const tabWidth = settings.tabWidth || 8;
  let column = 0;
  return patchedCells.map((patchedCell, i) => {
    const { delimited, rowIndex } = patchedCell.classifiedCell;
    if (!delimited) return patchedCell;
    // CSV: an unquoted field's numbers take no group marks; a quoted field keeps them.
    if (delimited.delimiter === ',') return delimited.isQuoted ? patchedCell : withoutNumberGroupMarks(patchedCell);
    const next = patchedCells[i + 1];
    if (!next || next.classifiedCell.rowIndex !== rowIndex) {
      // No column follows a row's last field, so it takes no spaces.
      column = 0;
      return patchedCell;
    }
    const fitted = fitTsvField(patchedCell, column, tabWidth);
    column = fitted.nextColumn;
    return fitted.patchedCell;
  });
}

function withoutNumberGroupMarks({ classifiedCell, patches }) {
  const numberStarts = new Set(classifiedCell.classification.stretches
    .filter((stretch) => stretch.kind === 'number')
    .map((stretch) => stretch.start));
  return { classifiedCell, patches: patches.flatMap((patch) => {
    if (!numberStarts.has(patch.index)) return [patch];
    const newNum = withoutGroupMarks(patch.newNum);
    return newNum === patch.numStr ? [] : [{ ...patch, newNum }];
  }) };
}

// TSV: a longer field drops its numbers' group marks when they would move the
// next column. A shorter field gains spaces to keep its original length, unless
// that length would move the next column, and then any more spaces the next
// column needs to start where it did. Returns the fitted cell and the column
// the next field starts at.
function fitTsvField(patchedCell, column, tabWidth) {
  const { classifiedCell, patches } = patchedCell;
  const { text, delimited } = classifiedCell;
  const quote = delimited.isQuoted ? '"' : '';
  const endColumn = (fieldText) => advanceColumns(column, quote + fieldText + quote, tabWidth);
  const nextColumn = (fieldText) => nextTabStop(endColumn(fieldText), tabWidth);
  const originalNext = nextColumn(text);
  if (patches.length === 0) return { patchedCell, nextColumn: originalNext };

  let fitted = patches;
  let written = applyPatches(text, fitted);
  if (nextColumn(written) > originalNext) {
    fitted = withoutNumberGroupMarks(patchedCell).patches;
    written = applyPatches(text, fitted);
  }
  let spaces = ' '.repeat(Math.max(0, text.length - written.length));
  if (nextColumn(written + spaces) > originalNext) spaces = '';
  // The tab after the field reaches originalNext once the field ends within
  // one tab width of it.
  spaces += ' '.repeat(Math.max(0, originalNext - tabWidth - endColumn(written + spaces)));
  if (spaces) fitted = fitted.concat({ index: text.length, numStr: '', newNum: spaces });
  return { patchedCell: { classifiedCell, patches: fitted }, nextColumn: nextColumn(written + spaces) };
}

// One column per character, except a tab advances to the next tab stop and a
// line break starts again at column 0.
function advanceColumns(column, text, tabWidth) {
  let at = column;
  for (const character of text) {
    if (character === '\t') at = nextTabStop(at, tabWidth);
    else if (character === '\n') at = 0;
    else at++;
  }
  return at;
}

function nextTabStop(column, tabWidth) {
  return (Math.floor(column / tabWidth) + 1) * tabWidth;
}
