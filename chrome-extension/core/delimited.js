// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The reader of delimited text, and the fit of the table step's patches to the
 * delimiter. The reader reads nothing inside a field: the caller lists the
 * fields as cells for the classification ladder.
 *
 * A read takes time linear in the text's length and stops at the first uneven
 * row, so a caller can try any text.
 */

const DR_DELIMITED = (() => {
  'use strict';

  /**
   * Returns { delimiter, rows }, where each row lists its fields as
   * { start, end, isQuoted }: positions in the text, with a quoted field's outer
   * quotes, and any spaces before or after them in comma-separated text, left
   * out. Returns null unless every row holds the same count of fields, two or
   * more. With no delimiter, a text that tabs divide into even rows reads as
   * tab-separated, and any other text as comma-separated.
   */
  function readDelimitedText(text, delimiter) {
    if (delimiter === undefined) {
      return readDelimitedText(text, '\t') || readDelimitedText(text, ',');
    }
    const span = spanWithoutBlankLines(text, delimiter);
    const rows = [];
    let row = [];
    let position = span.start;
    for (;;) {
      const { field, next } = readField(text, position, delimiter);
      row.push(field);
      position = next;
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
  function spanWithoutBlankLines(text, delimiter) {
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

  // Spaces before an opening quote and after a closing quote are left out in
  // comma-separated text alone: fitTsvField counts a field's columns from its
  // text and outer quotes, so a space left out would move the next column.
  function skipSpaces(text, position, delimiter) {
    while (delimiter === ',' && text[position] === ' ') position++;
    return position;
  }

  function readField(text, start, delimiter) {
    const open = skipSpaces(text, start, delimiter);
    if (text[open] === '"') {
      const close = closingQuote(text, open, delimiter);
      if (close !== -1) {
        return {
          field: { start: open + 1, end: close, isQuoted: true },
          next: skipSpaces(text, close + 1, delimiter),
        };
      }
    }
    let end = start;
    while (!isFieldEnd(text, end, delimiter)) end++;
    return { field: { start, end, isQuoted: false }, next: end };
  }

  // The first quote after `open` that is not part of a doubled quote closes the
  // field, when the field ends there. Otherwise -1: the opening quote is a plain
  // character.
  function closingQuote(text, open, delimiter) {
    for (let i = open + 1; i < text.length; i++) {
      if (text[i] !== '"') continue;
      if (text[i + 1] !== '"') {
        return isFieldEnd(text, skipSpaces(text, i + 1, delimiter), delimiter) ? i : -1;
      }
      i++;
    }
    return -1;
  }

  function isFieldEnd(text, position, delimiter) {
    return position >= text.length || text[position] === delimiter || text[position] === '\n'
      || (text[position] === '\r' && text[position + 1] === '\n');
  }

  /**
   * The table step's patched cells, with each patch fitted to its text's
   * delimiter. A cell that is not from delimited text passes through unchanged.
   * The header of table.js holds the order a delimited text's cells arrive in.
   */
  function fitDelimitedPatches(patchedCells, settings) {
    const tabWidth = settings.tabWidth || 8;
    let column = 0;
    return patchedCells.map((patchedCell, i) => {
      const { delimited, rowIndex } = patchedCell.classifiedCell;
      if (!delimited) return patchedCell;
      // In CSV the group mark is the delimiter, so it would split an unquoted field.
      if (delimited.delimiter === ',') return delimited.isQuoted ? patchedCell : withoutNumberGroupMarks(patchedCell);
      const next = patchedCells[i + 1];
      if (!next || next.classifiedCell.rowIndex !== rowIndex) {
        // No column follows a row's last field, so its patches need no fitting.
        column = 0;
        return patchedCell;
      }
      const fitted = fitTsvField(patchedCell, column, tabWidth);
      column = fitted.nextFieldColumn;
      return fitted.patchedCell;
    });
  }

  function withoutNumberGroupMarks({ classifiedCell, patches }) {
    const numberStarts = new Set(classifiedCell.classification.stretches
      .filter((stretch) => stretch.kind === 'number')
      .map((stretch) => stretch.start));
    return { classifiedCell, patches: patches.flatMap((patch) => {
      if (!numberStarts.has(patch.index)) return [patch];
      const newNum = DR_READER.withoutGroupMarks(patch.newNum);
      return newNum === patch.numStr ? [] : [{ ...patch, newNum }];
    }) };
  }

  // A field drops its numbers' group marks when they would move the next column.
  // A shorter field gains spaces to keep its original length, unless that length
  // would move the next column, and then any more spaces the next column needs to
  // start where it did.
  function fitTsvField(patchedCell, column, tabWidth) {
    const { classifiedCell, patches } = patchedCell;
    const { text, delimited } = classifiedCell;
    const quote = delimited.isQuoted ? '"' : '';
    const endColumn = (fieldText) => advanceColumns(column, quote + fieldText + quote, tabWidth);
    const nextFieldColumn = (fieldText) => nextTabStop(endColumn(fieldText), tabWidth);
    const originalNextFieldColumn = nextFieldColumn(text);
    if (patches.length === 0) return { patchedCell, nextFieldColumn: originalNextFieldColumn };

    let fitted = patches;
    let written = DR_TABLE_STEP.applyPatches(text, fitted);
    if (nextFieldColumn(written) > originalNextFieldColumn) {
      fitted = withoutNumberGroupMarks(patchedCell).patches;
      written = DR_TABLE_STEP.applyPatches(text, fitted);
    }
    let spaces = ' '.repeat(Math.max(0, text.length - written.length));
    if (nextFieldColumn(written + spaces) > originalNextFieldColumn) spaces = '';
    // The tab after the field reaches originalNextFieldColumn once the field ends
    // within one tab width of it.
    spaces += ' '.repeat(Math.max(0, originalNextFieldColumn - tabWidth - endColumn(written + spaces)));
    if (spaces) fitted = fitted.concat({ index: text.length, numStr: '', newNum: spaces });
    return { patchedCell: { classifiedCell, patches: fitted }, nextFieldColumn: nextFieldColumn(written + spaces) };
  }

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

  return {
    readDelimitedText,
    fitDelimitedPatches,
  };
})();
