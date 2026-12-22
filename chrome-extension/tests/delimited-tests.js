// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Delimited text (core/delimited.js): the rows and fields of a CSV or TSV text,
// and the table step's patches fitted to the delimiter.

// --- A delimited text reads as rows of fields, and any other text as null. ---
(function delimitedText_rowsAndFields() {
  const Q = (text) => ({ quoted: text });
  const cases = [
    ['commas divide even rows', 'a,1234\nb,5678', undefined, ',', [['a', '1234'], ['b', '5678']]],
    ['tabs divide even rows', 'a\t1234\nb\t5678', undefined, '\t', [['a', '1234'], ['b', '5678']]],
    ['tabs divide even rows whose fields hold commas', 'a\t1,234\nb\t5,678', undefined, '\t',
      [['a', '1,234'], ['b', '5,678']]],
    ['commas divide even rows and tabs do not', 'a,1\t2\nb,3', undefined, ',', [['a', '1\t2'], ['b', '3']]],
    ['one row', 'a,1', undefined, ',', [['a', '1']]],
    ['a carriage return before each line feed', 'a,1\r\nb,2\r\n', undefined, ',', [['a', '1'], ['b', '2']]],
    ['a line break at the end', 'a,1\nb,2\n', undefined, ',', [['a', '1'], ['b', '2']]],
    ['blank lines at the end, one of spaces', 'a,1\nb,2\n\n  ', undefined, ',', [['a', '1'], ['b', '2']]],
    ['blank lines at the end of comma-separated text, one of a tab', 'a,1\nb,2\n\t', undefined, ',',
      [['a', '1'], ['b', '2']]],
    ['a last line of one tab in tab-separated text', 'a\t1\n\t', undefined, '\t', [['a', '1'], ['', '']]],
    ['blank lines before the first row', '\r\n  \n a,1\nb,2', undefined, ',', [[' a', '1'], ['b', '2']]],
    ['a carriage return with no line feed', 'a,1\rb,2', undefined, ',', [['a', '1\rb', '2']]],
    ['a last row that ends in spaces', 'a,1\nb,2  ', undefined, ',', [['a', '1'], ['b', '2  ']]],
    ['an empty last field in the last row', 'a\t1\t\nb\t2\t\n', undefined, '\t', [['a', '1', ''], ['b', '2', '']]],
    ['empty fields', ',,\n1,,2', undefined, ',', [['', '', ''], ['1', '', '2']]],
    ['a comma inside a quoted field', 'a,"1,234"\nb,5', undefined, ',', [['a', Q('1,234')], ['b', '5']]],
    ['a doubled quote inside a quoted field', 'a,"say ""9"""\nb,5', undefined, ',',
      [['a', Q('say ""9""')], ['b', '5']]],
    ['a line break inside a quoted field', '"a\nb",1\r\n"c",2', undefined, ',', [[Q('a\nb'), '1'], [Q('c'), '2']]],
    ['an empty quoted field', 'a,""\n"",b', undefined, ',', [['a', Q('')], [Q(''), 'b']]],
    ['a quoted field in tab-separated text', '"a\tb"\t1\nc\t2', undefined, '\t', [[Q('a\tb'), '1'], ['c', '2']]],
    ['a quote inside a field', '5" pipe,1200\n6" pipe,900', undefined, ',', [['5" pipe', '1200'], ['6" pipe', '900']]],
    ['an opening quote with no closing quote', '"a,1\nb,2', undefined, ',', [['"a', '1'], ['b', '2']]],
    ['text after a closing quote', '"a"b,1\nc,2', undefined, ',', [['"a"b', '1'], ['c', '2']]],
    ['a comma asked for, over text that tabs also divide', 'a\t1,2\nb\t3,4', ',', ',', [['a\t1', '2'], ['b\t3', '4']]],
  ];
  for (const [name, text, delimiter, expectedDelimiter, expectedRows] of cases) {
    const read = readDelimitedText(text, delimiter);
    eq(`delimited text: ${name}: the delimiter`, read && read.delimiter, expectedDelimiter);
    eq(`delimited text: ${name}: the fields`, JSON.stringify(read && read.rows.map((row) => row.map(
      ({ start, end, isQuoted }) => (isQuoted ? Q(text.slice(start, end)) : text.slice(start, end))))),
    JSON.stringify(expectedRows));
  }

  for (const [name, text, delimiter] of [
    ['rows with different field counts', 'a,1\nb,2,3'],
    ['a blank line between rows', 'a,1\n\nb,2'],
    ['one field per row', '1234\n5678'],
    ['empty text', ''],
    ['line breaks alone', '\n\n'],
    ['a tab asked for, over comma-separated text', 'a,1\nb,2', '\t'],
    ['a comma asked for, over tab-separated text', 'a\t1\nb\t2', ','],
  ]) {
    eq(`delimited text: ${name}: null`, readDelimitedText(text, delimiter), null);
  }
})();

// --- The table step fits patches to the delimiter. ---

const DELIMITED_TSV_CASE = [
  'k\tv\tz',
  'a\t1234\tx',
  'b\t1234567\tx',
  'c\t1,234,567\tx',
  'd\t9999999\tx',
  'e\t12345.67\tx',
  'f\t2024-03-15\tx',
  'h\tx\t12345.67',
  'i\tx\t1234567',
].join('\n');

(function tableStep_csvKeepsFieldsWhole() {
  const csv = [
    'name,value',
    'Revenue,1234',
    'Big,1234567',
    'Dollars,$4321.55',
    'Brackets,(1234)',
    'Percent,41.3%',
    'Date,2024-03-15',
    'Quoted,"1,234,567 units"',
  ].join('\n');
  const expected = [
    'name,value',
    'Revenue,1000',
    'Big,1000000',
    'Dollars,$4500',
    'Brackets,(1000)',
    'Percent,40%',
    'Date,2024',
    'Quoted,"1,000,000 units"',
  ].join('\n');
  const result = simplifyDelimitedText(csv, DR_DEFAULTS);
  eq('table step: CSV rows keep their fields whole and drop group marks in unquoted fields',
    result, expected);
  eq('table step: reading the CSV result again gives the same field count in every row',
    readDelimitedText(result).rows.map((row) => row.length),
    readDelimitedText(csv).rows.map((row) => row.length));
})();

(function tableStep_tsvKeepsColumnsAndPadsShorterValues() {
  const expected = [
    'k\tv\tz',
    'a\t1,000\tx',
    'b\t1000000\tx',
    'c\t1,000,000\tx',
    'd\t10000000\tx',
    'e\t10,000  \tx',
    'f\t2024      \tx',
    'h\tx\t10,000',
    'i\tx\t1,000,000',
  ].join('\n');
  eq('table step: TSV values keep their columns, padding shorter values and dropping marks that would move a column',
    simplifyDelimitedText(DELIMITED_TSV_CASE, DR_DEFAULTS), expected);
})();

(function tableStep_tsvKeepsColumnStartsAtTabWidths4And8() {
  for (const tabWidth of [4, 8]) {
    const settings = Object.assign({}, DR_DEFAULTS, { tabWidth });
    const result = simplifyDelimitedText(DELIMITED_TSV_CASE, settings);
    const before = tsvColumnStarts(DELIMITED_TSV_CASE, tabWidth);
    const after = tsvColumnStarts(result, tabWidth);
    const moved = [];
    before.forEach((starts, rowIndex) => starts.forEach((start, columnIndex) => {
      if (after[rowIndex][columnIndex] !== start) moved.push([rowIndex, columnIndex]);
    }));
    eq(`table step: TSV at tab width ${tabWidth}: only the column after 9999999 moves`,
      moved, [[4, 2]]);
    eq(`table step: TSV at tab width ${tabWidth}: every other column start holds`,
      after.filter((_, rowIndex) => rowIndex !== 4),
      before.filter((_, rowIndex) => rowIndex !== 4));
  }
})();

(function tableStep_tsvDefaultsToTabWidth8() {
  const tsv = ['k\tv\tz', 'a\t999\tx'].join('\n');
  eq('table step: TSV defaults to tab width 8',
    simplifyDelimitedText(tsv, DR_DEFAULTS), ['k\tv\tz', 'a\t1,000\tx'].join('\n'));
  eq('table step: TSV at tab width 4 drops group marks for 999',
    simplifyDelimitedText(tsv, Object.assign({}, DR_DEFAULTS, { tabWidth: 4 })),
    ['k\tv\tz', 'a\t1000\tx'].join('\n'));
})();

(function tableStep_tsvQuotedFieldsWithTabsAndLineBreaksKeepColumns() {
  const tabRow = ['k\tv\tz', 'a\t"12345.67\tx"\tz'].join('\n');
  eq('table step: a TSV quoted field with a tab keeps the next column at tab width 8',
    simplifyDelimitedText(tabRow, DR_DEFAULTS), ['k\tv\tz', 'a\t"10,000\tx      "\tz'].join('\n'));
  const lineBreakRow = ['k\tv\tz', 'a\t"12345.67\nx"\tz'].join('\n');
  eq('table step: a TSV quoted field with a line break keeps the next column at tab width 4',
    simplifyDelimitedText(lineBreakRow, Object.assign({}, DR_DEFAULTS, { tabWidth: 4 })),
    ['k\tv\tz', 'a\t"10,000\nx"\tz'].join('\n'));
})();

(function tableStep_shorterTsvFieldKeepsItsLength() {
  const tsv = ['k\tv\tz', 'a\t1234.5\tx'].join('\n');
  eq('table step: a shorter TSV field keeps its length even when the next column holds',
    simplifyDelimitedText(tsv, DR_DEFAULTS), ['k\tv\tz', 'a\t1,000 \tx'].join('\n'));
})();

(function tableStep_dropsNoOpPatchesAfterFitting() {
  const csv = delimitedTableCells(['k,v', 'a,1000'].join('\n'), DR_DEFAULTS).patchedCells;
  eq('table step: a CSV unquoted number unchanged after dropping group marks takes no patch',
    csv[3].patches, []);
  const tsv = delimitedTableCells(['k\tv\tz', 'a\t1000000\tx'].join('\n'), DR_DEFAULTS).patchedCells;
  eq('table step: a TSV number unchanged after dropping group marks takes no patch',
    tsv[4].patches, []);
})();

(function tableStep_plainCellKeepsItsPatches() {
  const classification = classifyCell({ text: '1234', rowIndex: 1, columnIndex: 1, ranges: null }, DR_DEFAULTS);
  const plain = { text: '1234', rowIndex: 1, columnIndex: 1, classification };
  const csv = {
    text: '1234', rowIndex: 2, columnIndex: 1,
    classification: classifyCell({ text: '1234', rowIndex: 2, columnIndex: 1, ranges: null }, DR_DEFAULTS),
    delimited: { delimiter: ',', isQuoted: false },
  };
  eq('table step: a cell with no delimited field keeps its patches unchanged',
    tablePatches([plain, csv], DR_DEFAULTS).patchedCells.map((cell) => cell.patches),
    [[{ index: 0, numStr: '1234', newNum: '1,000' }],
      [{ index: 0, numStr: '1234', newNum: '1000' }]]);
})();
