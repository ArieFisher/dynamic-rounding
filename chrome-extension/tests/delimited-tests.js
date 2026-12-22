// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Delimited text (core/delimited.js): the rows and fields of a CSV or TSV text.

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
