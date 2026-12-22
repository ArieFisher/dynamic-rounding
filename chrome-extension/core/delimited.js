// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * Delimited text: rows of fields, one row to a line, with one delimiter, a
 * comma or a tab, between fields. This file divides a text into fields, reads
 * nothing inside one: the caller lists the fields as cells for the
 * classification ladder, and fitDelimitedPatches fits the table step's patches
 * to the delimiter.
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

/**
 * The table step's patches with the delimited-text rules applied. A cell
 * without a delimited field keeps its patches unchanged. A cell from delimited
 * text carries { delimiter, isQuoted } and its rowIndex; tabWidth comes from
 * the settings, or 8 when settings holds none.
 */
function fitDelimitedPatches(patchedCells, settings) {
  const tabWidth = settings && Number.isFinite(settings.tabWidth) && settings.tabWidth > 0
    ? settings.tabWidth : 8;
  const marks = numberFormat();
  let fittedCells = null;
  const tsvRows = new Map();
  patchedCells.forEach((cell, index) => {
    const delimited = cell.classifiedCell.delimited;
    if (!delimited) return;
    if (!fittedCells) fittedCells = patchedCells.slice();
    if (delimited.delimiter === ',') {
      fittedCells[index] = fitCsvCell(cell, marks);
    } else if (delimited.delimiter === '\t') {
      const rowIndex = cell.classifiedCell.rowIndex;
      if (!tsvRows.has(rowIndex)) tsvRows.set(rowIndex, []);
      tsvRows.get(rowIndex).push(index);
    }
  });
  if (!fittedCells) return patchedCells;
  for (const indices of tsvRows.values()) {
    indices.sort((a, b) => patchedCells[a].classifiedCell.columnIndex
      - patchedCells[b].classifiedCell.columnIndex);
    fitTsvRow(indices, patchedCells, fittedCells, tabWidth, marks);
  }
  return fittedCells;
}

// CSV: an unquoted field's numbers take no group marks; a quoted field keeps them.
function fitCsvCell({ classifiedCell, patches }, marks) {
  if (classifiedCell.delimited.isQuoted) return { classifiedCell, patches };
  return { classifiedCell, patches: withoutNumberGroupMarks(classifiedCell, patches, marks) };
}

function withoutNumberGroupMarks(classifiedCell, patches, marks) {
  const numberStarts = new Set(classifiedCell.classification.stretches
    .filter((stretch) => stretch.kind === 'number')
    .map((stretch) => stretch.start));
  return patches.flatMap((patch) => {
    if (!numberStarts.has(patch.index)) return [patch];
    const newNum = withoutGroupMarks(patch.newNum, marks);
    return newNum === patch.numStr ? [] : [{ ...patch, newNum }];
  });
}

// TSV: a shorter field gains spaces to keep its original length, and a longer
// field drops group marks when they would move the next column. The last
// field of a row takes no spaces because no column follows it.
function fitTsvRow(indices, patchedCells, fittedCells, tabWidth, marks) {
  let column = 0;
  indices.forEach((index, position) => {
    if (position === indices.length - 1) return;
    const { classifiedCell, patches } = patchedCells[index];
    const { text } = classifiedCell;
    const quoted = classifiedCell.delimited.isQuoted;
    const originalNext = advanceAfterField(column, text, quoted, false, tabWidth);
    if (patches.length === 0) {
      column = originalNext;
      return;
    }
    let fitted = patches;
    let written = applyPatches(text, patches);
    let nextColumn = advanceAfterField(column, written, quoted, false, tabWidth);
    if (nextColumn > originalNext) {
      fitted = withoutNumberGroupMarks(classifiedCell, patches, marks);
      written = applyPatches(text, fitted);
      nextColumn = advanceAfterField(column, written, quoted, false, tabWidth);
    }
    let padding = 0;
    const basePadding = Math.max(0, text.length - written.length);
    if (basePadding > 0) {
      const withBase = written + ' '.repeat(basePadding);
      const baseNext = advanceAfterField(column, withBase, quoted, false, tabWidth);
      if (baseNext === originalNext) padding = basePadding;
      else if (baseNext < originalNext) {
        padding = basePadding
          + spacesToReachNext(column, withBase, quoted, originalNext, tabWidth);
      } else if (nextColumn < originalNext) {
        padding = spacesToReachNext(column, written, quoted, originalNext, tabWidth);
      }
    } else if (nextColumn < originalNext) {
      padding = spacesToReachNext(column, written, quoted, originalNext, tabWidth);
    }
    if (padding > 0) {
      written += ' '.repeat(padding);
      fitted = fitted.concat({ index: text.length, numStr: '', newNum: ' '.repeat(padding) });
      nextColumn = advanceAfterField(column, written, quoted, false, tabWidth);
    }
    fittedCells[index] = { classifiedCell, patches: fitted };
    column = nextColumn;
  });
}

// The spaces after a field that bring its next column to targetNext. A tab
// after the field reaches targetNext once the field ends between targetNext
// minus tabWidth and targetNext.
function spacesToReachNext(column, text, quoted, targetNext, tabWidth) {
  const endColumn = advanceColumns(column, quoted ? '"' + text + '"' : text, tabWidth);
  return Math.max(0, targetNext - tabWidth - endColumn);
}

// The column after a field, with its quotes, its own tabs, and the delimiter
// tab that follows it when a column follows.
function advanceAfterField(column, text, quoted, isLast, tabWidth) {
  const at = advanceColumns(column, quoted ? '"' + text + '"' : text, tabWidth);
  return isLast ? at : nextTabStop(at, tabWidth);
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
