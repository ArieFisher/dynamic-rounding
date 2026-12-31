// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The Node suite for the two parts of the Claude Code plugin that hold no
// engine code: the markdown adapter and the text table step.
// Run: node claude-code-plugin/tests.js

import fs from 'node:fs';

import { DR_DEFAULTS } from './hooks/library.js';
import { listTables } from './hooks/markdown-adapter.js';
import { simplifyTables } from './hooks/text-table.js';

let passed = 0;
const failures = [];

function eq(name, actual, expected) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    passed++;
    return;
  }
  failures.push({ name, actual, expected });
}

const lines = (...rows) => rows.join('\n');
const crlfLines = (...rows) => rows.join('\r\n');
const FENCE_TABLE = ['| Item | Units |', '| --- | --- |', '| A | 4,236,000 |'];
const SIMPLIFIED_FENCE_TABLE = ['| Item | Units |', '| --- | --- |', '| A | 4,000,000 |'];
// The other band rounds finer than the top band, so a value's band shows in
// its result: 8,120 rounds to 8,100 beside 4,236,000 and to 8,000 alone.
const TWO_BANDS = { ...DR_DEFAULTS, offsetOther: -1 };
const simplify = (text, settings = DR_DEFAULTS) =>
  simplifyTables(text, listTables(text), settings);
const startsMatchTexts = (text, cells) =>
  cells.every((cell) => text.slice(cell.start, cell.start + cell.text.length) === cell.text);
const rangesOf = (cellText) => listTables(lines('| a | b |', '| --- | --- |', `| x |${cellText}|`))[0][3].markupRanges;

// --- The markdown adapter presents each markdown table and each delimited block in a text as one list of cells. ---

(function adapter_presentsEachCellWithItsPosition() {
  const text = lines(
    'Revenue by item:',
    '',
    '| Item | Revenue |',
    '| --- | ---: |',
    '| Item 12 | 4,236,000 |',
    '| Item 7 | 8,120 |',
    '',
    'Both rows are estimates.',
  );
  const tables = listTables(text);
  eq('adapter: a text with one markdown table presents one table', tables.length, 1);
  const cells = tables[0];
  eq('adapter: the header row is row 0, and the separator row presents no cells',
    cells.map((cell) => [cell.rowIndex, cell.columnIndex, cell.text.trim()]),
    [[0, 0, 'Item'], [0, 1, 'Revenue'], [1, 0, 'Item 12'], [1, 1, '4,236,000'], [2, 0, 'Item 7'], [2, 1, '8,120']]);
  eq('adapter: each cell\'s start is the position of its text in the whole text',
    startsMatchTexts(text, cells), true);
  eq('adapter: a markdown table\'s cell carries its text, row, column, start, markup ranges, and pieceBreaks, and nothing else',
    Object.keys(cells[0]).sort(), ['columnIndex', 'markupRanges', 'pieceBreaks', 'rowIndex', 'start', 'text']);
})();

(function adapter_marksLinksImagesAndCodeSpans() {
  const spans = (cellText) => rangesOf(cellText).map((r) => cellText.slice(r.start, r.end));
  for (const [name, cellText, expected] of [
    ['a link is a markup range, its target included',
      ' see [9,876,543](https://x.test/2024) and 4,236,000 ', ['[9,876,543](https://x.test/2024)']],
    ['a link whose text holds brackets is a markup range',
      ' [[12,345]](https://x.test) and [see [1,234]](x) ', ['[[12,345]](https://x.test)', '[see [1,234]](x)']],
    ['an image is a markup range', ' ![chart 12](c.png) ', ['![chart 12](c.png)']],
    ['a code span is a markup range', ' set `9,876,543` here ', ['`9,876,543`']],
    ['a code span closes only at a backtick run of its own length', ' ``a ` 12`` and 34 ', ['``a ` 12``']],
    ['a backtick with no partner opens no code span', ' 1,234` and 5,678 ', []],
    ['brackets with no target and no defined label are no link', ' [12] and 34 ', []],
    ['a cell with no link and no code span holds no markup range', ' 4,236,000 ', []],
  ]) {
    eq(`adapter: ${name}`, spans(cellText), expected);
  }
})();

(function adapter_readsACellOfManyLinksOrBacktickRunsQuickly() {
  const runLengths = Array.from({ length: 600 }, (_, i) => (i % 300) + 1);
  for (const [name, cellText, rangeCount] of [
    ['40,000 link openings', '[]('.repeat(40000), 0],
    ['5,000 links whose targets hold a backtick, each before a code span', '[a](b`c) `1` '.repeat(5000), 10000],
    ['600 backtick runs of 1 to 300 backticks', runLengths.map((length) => '`'.repeat(length)).join(' '), 1],
  ]) {
    const started = Date.now();
    eq(`adapter: a cell of ${name} holds ${rangeCount} markup range(s)`, rangesOf(cellText).length, rangeCount);
    eq(`adapter: a cell of ${name} is read in under one second`, Date.now() - started < 1000, true);
  }
})();

(function adapter_presentsBrTagsAsLineBreaks() {
  const cellOf = (cellText) => listTables(lines('| a | b |', '| --- | --- |', `| x |${cellText}|`))[0][3];
  for (const [name, cellText, expectedText] of [
    ['<br>', ' 2024<br>2025 ', ' 2024\n   2025 '],
    ['<br/>', ' 2024<br/>2025 ', ' 2024\n    2025 '],
    ['<BR /> in capitals', ' 2024<BR />2025 ', ' 2024\n     2025 '],
    ['a tag with digits on one side only', ' Units<br>2020 ', ' Units\n   2020 '],
    ['a tag inside a code span stays as written', ' `2024<br>2025` ', ' `2024<br>2025` '],
    ['a tag inside a link stays as written', ' [2024<br>2025](x) ', ' [2024<br>2025](x) '],
  ]) {
    eq(`adapter: a cell with ${name} presents its text`, cellOf(cellText).text, expectedText);
  }
})();

(function textTable_brTagsSeparateTextPieces() {
  for (const [name, cellText, expected] of [
    ['<br> between years stays as written', '2024<br>2025', '2024<br>2025'],
    ['a date written across the tag stays as written', 'June 21,<br>2020', 'June 21,<br>2020'],
    ['a phone number on three lines stays as written', '416<br>555<br>1234', '416<br>555<br>1234'],
    ['a number on each side of the tag rounds', '125<br>126', '150<br>150'],
    ['a year under a label line is no bare year', 'Units<br>2020', 'Units<br>2,000'],
    ['a year outside the bare-year span rounds', '2024<br>2100', '2,000<br>2,000'],
    ['a currency amount and a date on separate lines both change', '$1,234<br>Jun 2020', '$1,000<br>2020'],
    ['a postal address across the tag stays as written', '742 maple road<br>60614 Springfield', '742 maple road<br>60614 Springfield'],
    ['a percent sign and a final period stay', '45%.', '45%.'],
    ['a currency code and a final period stay', '1,234 kr.', '1,000 kr.'],
    ['a code span holding the tag stays as written', '`2024<br>2025`', '`2024<br>2025`'],
  ]) {
    const text = lines('| a | b |', '| --- | --- |', `| x | ${cellText} |`, '| y | 5 |');
    eq(`text table step: ${name}`, simplify(text).split('\n')[2], `| x | ${expected} |`);
  }
  const many = lines('| a | b |', '| --- | --- |', `| x | ${'2024<br>'.repeat(5000)}2025 |`);
  const started = Date.now();
  eq('text table step: a cell of 5,000 stacked years stays as written', simplify(many), many);
  eq('text table step: a cell of 5,000 stacked years runs in under one second', Date.now() - started < 1000, true);
})();

(function textTable_postalAddressStaysAndOtherNumbersRound() {
  eq('text table step: a markdown table cell with a postal address across <br> stays as written, and the amount beside it rounds',
    simplify(lines('| Item | Address | Amount |', '| --- | --- | --- |', '| A | 742 maple road<br>60614 Springfield | 4,236,000 |')),
    lines('| Item | Address | Amount |', '| --- | --- | --- |', '| A | 742 maple road<br>60614 Springfield | 4,000,000 |'));
})();

(function textTable_numberBesideAnUnderscore() {
  for (const [cellText, expected] of [
    ['5,678 and 12345_east', '5,500 and 12345_east'],
    ['order_1 234 567 and 98,765', 'order_1 234 567 and 100,000'],
  ]) {
    eq(`text table step: "${cellText}" becomes "${expected}"`,
      simplify(lines('| a | b |', '| --- | --- |', `| x | ${cellText} |`)),
      lines('| a | b |', '| --- | --- |', `| x | ${expected} |`));
  }
})();

(function adapter_tableEndsAtTheFirstLineWithNoPipe() {
  const text = lines(
    '| Item | Revenue |',
    '| --- | --- |',
    '| Item 12 | 4,236,000 |',
    'A line of prose holding 983,321.',
    '| Item 7 | 8,120 |',
  );
  eq('adapter: a table ends at the first line holding no pipe',
    listTables(text).map((cells) => cells.length), [4]);
})();

(function adapter_needsASeparatorRow() {
  eq('adapter: a line holding a pipe with no separator row under it is not a table',
    listTables('Write a | b for either one. The total is 4,236,000.'), []);
  eq('adapter: a text with no pipe presents no table',
    listTables('The total is 4,236,000.'), []);
  eq('adapter: an empty text presents no table', listTables(''), []);
})();

(function adapter_readsOptionalOuterPipes() {
  const text = lines(
    'Item | Revenue',
    '--- | ---',
    'Item 12 | 4,236,000',
  );
  eq('adapter: a table with no outer pipes presents the same cells',
    listTables(text)[0].map((cell) => [cell.rowIndex, cell.columnIndex, cell.text.trim()]),
    [[0, 0, 'Item'], [0, 1, 'Revenue'], [1, 0, 'Item 12'], [1, 1, '4,236,000']]);
})();

(function adapter_escapedPipeDoesNotSplitACell() {
  const text = lines(
    '| Item | Revenue |',
    '| --- | --- |',
    '| A \\| B | 4,236,000 |',
  );
  eq('adapter: an escaped pipe stays inside its cell',
    listTables(text)[0].filter((cell) => cell.rowIndex === 1).map((cell) => cell.text),
    [' A \\| B ', ' 4,236,000 ']);
})();

(function adapter_rowEndingInABackslashKeepsItsLastCell() {
  const text = lines(
    'Item | Revenue',
    '--- | ---',
    'Item 12 | 4,236,000\\',
  );
  eq('adapter: a row ending in a backslash keeps its last cell',
    listTables(text)[0].filter((cell) => cell.rowIndex === 1).map((cell) => cell.text),
    ['Item 12 ', ' 4,236,000\\']);
})();

(function adapter_skipsFencedCodeBlocks() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  eq('adapter: a table inside a backtick fence is not a markdown table',
    listTables(lines('```', ...table, '```')), []);
  eq('adapter: a table inside a tilde fence is not a markdown table',
    listTables(lines('~~~text', ...table, '~~~')), []);
  eq('adapter: an unclosed fence covers the rest of the text',
    listTables(lines('Before.', '```', ...table)), []);
  eq('adapter: a table after a closed fence is a markdown table',
    listTables(lines('```', ...table, '```', '', ...table)).length, 1);
  eq('adapter: a fence line right under a table ends the table and opens the fenced code block',
    listTables(lines(...table, '```', ...table, '```')).map((cells) => cells.length), [4]);
  eq('adapter: a line that starts with a code span of three backticks opens nothing',
    listTables(lines('```a``` is a code span.', '', ...table)).length, 1);
})();

(function adapter_closesAFencedCodeBlockOnlyAtItsOwnFence() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  eq('adapter: a backtick fence line inside a tilde fence closes nothing',
    listTables(lines('~~~', '```', ...table, '~~~')), []);
  eq('adapter: a shorter fence inside a longer fence closes nothing',
    listTables(lines('````', '```text', ...table, '```', '````')), []);
  // Each text passed to firstCellStarts ends with the table, so the one table
  // to present is the last one. Its first cell starts one character into its
  // header row, after the outer pipe.
  const firstCellStarts = (text) => listTables(text).map((cells) => cells[0].start);
  const lastHeaderCell = (text) => text.lastIndexOf(table[0]) + 1;
  for (const [name, text] of [
    ['a fence line with text after the fence closes nothing, and the table after the block is a markdown table',
      lines('```text', 'Prose.', '```python', ...table, '```', '', ...table)],
    ['a longer fence of the same character closes the block',
      lines('```', ...table, '`````', '', ...table)],
    ['a fence line that ends in a carriage return closes the block',
      crlfLines('```', ...table, '```', '', ...table)],
    ['a fence line indented four spaces deeper than the opening fence closes nothing',
      lines('```yaml', 'note: |', '    ```', ...table, '```', '', ...table)],
    ['a fence line indented one tab deeper than the opening fence closes nothing',
      lines('```yaml', 'note: |', '\t```', ...table, '```', '', ...table)],
    ['a fence line indented as deep as the opening fence closes the block',
      lines('- Item:', '', '    ```', ...table, '    ```', '', ...table)],
  ]) {
    eq(`adapter: ${name}`, firstCellStarts(text), [lastHeaderCell(text)]);
  }
})();

(function adapter_readsAnIndentedTable() {
  const text = lines('- Revenue:', '', '  | Item | Revenue |', '  | --- | --- |', '  | Item 12 | 4,236,000 |');
  eq('adapter: a table indented under a list item is a markdown table',
    listTables(text).map((cells) => cells.map((cell) => cell.text.trim())),
    [['Item', 'Revenue', 'Item 12', '4,236,000']]);
})();

(function adapter_presentsEachTableOnItsOwn() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  eq('adapter: two tables in one text are two lists of cells',
    listTables(lines(...table, '', 'Then:', '', ...table)).map((cells) => cells.length), [4, 4]);
})();

(function adapter_presentsADelimitedBlockAsFields() {
  const text = lines('Revenue:', '', '  ```csv', '  Item,Revenue', '  "Smith, J","4,236,000"', '  ```');
  const cells = listTables(text)[0];
  eq('adapter: a labeled block presents each field with its row and column, without its quotes and its fence\'s indentation',
    cells.map((cell) => [cell.rowIndex, cell.columnIndex, cell.text]),
    [[0, 0, 'Item'], [0, 1, 'Revenue'], [1, 0, 'Smith, J'], [1, 1, '4,236,000']]);
  eq('adapter: each field\'s start is the position of its text in the whole text',
    startsMatchTexts(text, cells), true);
  eq('adapter: a field states its delimiter and whether it is quoted',
    cells.map((cell) => cell.delimited),
    [false, false, true, true].map((isQuoted) => ({ delimiter: ',', isQuoted })));
})();

// --- The text table step simplifies each table as one dataset and leaves the rest of the text as written. ---

(function step_roundsEachValueAndKeepsTheHeaderRowAndFirstColumn() {
  const written = simplify(lines(
    '| Item | Revenue 2024 | Units |',
    '| --- | ---: | ---: |',
    '| Item 12 | 4,236,000 | 8,120 |',
    '| Item 7 | 983,321 | 412 |',
  )).split('\n');
  eq('text table step: the header row stays as written', written[0], '| Item | Revenue 2024 | Units |');
  eq('text table step: the separator row stays as written', written[1], '| --- | ---: | ---: |');
  eq('text table step: values in several orders of magnitude round, and the first column stays as written',
    written.slice(2), ['| Item 12 | 4,000,000 | 8,000 |', '| Item 7 | 1,000,000 | 400 |']);
})();

(function step_roundsEachKindOfCell() {
  const written = simplify(lines(
    '| Item | Value |',
    '| --- | --- |',
    '| Assets | 4.91tn |',
    '| Loss | (1,234) |',
    '| Start | 2096-12-13 |',
    '| Note | pending |',
  )).split('\n').slice(2);
  eq('text table step: a unit number rounds its digits and keeps its magnitude suffix', written[0], '| Assets | 5tn |');
  eq('text table step: a bracketed number rounds its digits and keeps its brackets', written[1], '| Loss | (1,000) |');
  eq('text table step: a date simplifies to the year', written[2], '| Start | 2096 |');
  eq('text table step: a named-month date written with hyphens simplifies to the year',
    simplify(lines('| Item | Sent |', '| --- | --- |', '| Mail | 8-Dec-2026 9:00:00 AM |')).split('\n')[2],
    '| Mail | 2026 9:00:00 AM |');
  eq('text table step: a cell with no number stays as written', written[3], '| Note | pending |');
  eq('text table step: a month-day stays as written',
    simplify(lines('| Item | Due |', '| --- | --- |', '| Tax | Nov 29 |')).split('\n')[2],
    '| Tax | Nov 29 |');
})();

(function step_leavesFencedTablesAsWritten() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  for (const [name, text] of [
    ['a table under an unclosed fence stays as written', lines('Before.', '~~~', ...table)],
    ['a table between indented fence lines in a fenced code block stays as written',
      lines('```python', 'def report():', '    """', '    ```',
        ...table.map((row) => '    ' + row), '    ```', '    """', '```')],
  ]) {
    eq(`text table step: ${name}`, simplify(text), text);
  }
})();

(function step_escapedPipeKeepsTheFirstColumnWhole() {
  eq('text table step: a number after an escaped pipe in the first column stays as written',
    simplify(lines(
      '| Item | Revenue |',
      '| --- | --- |',
      '| A \\| 1,234 | 5,678 |',
    )).split('\n')[2],
    '| A \\| 1,234 | 5,500 |');
})();

(function step_roundsATableWithNoOuterPipes() {
  eq('text table step: a table with no outer pipes rounds',
    simplify(lines('Item | Revenue', '--- | ---', 'Item 12 | 4,236,000')),
    lines('Item | Revenue', '--- | ---', 'Item 12 | 4,000,000'));
})();

(function step_twoTablesAreTwoDatasets() {
  const written = simplify(lines(
    '| Item | Revenue |',
    '| --- | --- |',
    '| Item 12 | 4,236,000 |',
    '| Item 7 | 8,120 |',
    '',
    '| Item | Revenue |',
    '| --- | --- |',
    '| Item 7 | 8,120 |',
  ), TWO_BANDS).split('\n');
  eq('text table step: beside 4,236,000, the value 8,120 rounds in the other band', written[3], '| Item 7 | 8,100 |');
  eq('text table step: alone in a second table, 8,120 rounds in the top band', written[7], '| Item 7 | 8,000 |');
})();

(function step_holdsNumbersInLinksAndCode() {
  const text = lines(
    '| Item | Value |',
    '| --- | ---: |',
    '| Whole link | [1,234,567](https://x.test) |',
    '| Link in words | see [9,876,543](https://x.test) and 4,236,000 |',
    '| Code | `9,876,543` |',
    '| Plain | 2,345,678 |',
  );
  eq('text table step: a number inside a link or a code span stays as written, and the others round', simplify(text), lines(
    '| Item | Value |',
    '| --- | ---: |',
    '| Whole link | [1,234,567](https://x.test) |',
    '| Link in words | see [9,876,543](https://x.test) and 4,000,000 |',
    '| Code | `9,876,543` |',
    '| Plain | 2,500,000 |',
  ));
})();

(function step_holdsDatesAndTimesInLinksAndCode() {
  const text = lines(
    '| Item | When |',
    '| --- | --- |',
    '| Code | released `2024-01-15` |',
    '| Link | [2024-03-15](notes.md) |',
    '| Time | `14:30` |',
    '| Plain | 2024-03-15 |',
  );
  eq('text table step: a date or a time inside a link or a code span stays as written, and a plain date simplifies', simplify(text), lines(
    '| Item | When |',
    '| --- | --- |',
    '| Code | released `2024-01-15` |',
    '| Link | [2024-03-15](notes.md) |',
    '| Time | `14:30` |',
    '| Plain | 2024 |',
  ));
})();

(function step_readsEscapedAndReferenceMarkdownAsDrawn() {
  for (const [name, cellText, definition, expected] of [
    ['an escaped backtick opens no code span', '\\`12,345\\` 67,890', '', '\\`10,000\\` 70,000'],
    ['an escaped bracket stays inside its link', '[a\\]12,345](x) 67,890', '', '[a\\]12,345](x) 70,000'],
    ['a code span holding a bracket stays inside its link',
      '[a `]` 12,345](x) 67,890', '', '[a `]` 12,345](x) 70,000'],
    ['a reference link whose label the reply block defines',
      '[12,345][ref] 67,890', '[ref]: x', '[12,345][ref] 70,000'],
    ['a collapsed reference link whose label the reply block defines',
      '[12,345][] 67,890', '[12,345]: x', '[12,345][] 70,000'],
    ['a shortcut reference link whose label the reply block defines',
      '[12,345] 67,890', '[12,345]: x', '[12,345] 70,000'],
    ['a reference link whose label the reply block does not define',
      '[12,345][ref]', '', '[10,000][ref]'],
    ['a reference link whose definition has no target',
      '[12,345][ref]', '[ref]:', '[10,000][ref]'],
    ['a reference link whose definition title holds an escaped quote',
      '[12,345][ref] 67,890', '[ref]: /u "a \\" b"', '[12,345][ref] 70,000'],
    ['a reference link whose definition target holds a space',
      '[12,345][ref]', '[ref]: a\\ b', '[10,000][ref]'],
    ['a link reference definition line is no table row',
      '12,345', '[ref]: https://x.test/a "b|1234567"', '10,000'],
  ]) {
    const text = lines(
      '| a | b |',
      '| --- | --- |',
      `| x | ${cellText} |`,
      '| y | 5 |',
      ...(definition === '' ? [] : [definition]),
    );
    const written = simplify(text).split('\n');
    eq(`text table step: ${name}`, written[2], `| x | ${expected} |`);
    if (definition !== '') {
      eq(`text table step: ${name}, and the definition line stays as written`, written[4], definition);
    }
  }
  const crlf = crlfLines('| a | b |', '| --- | --- |', '| x | [12,345][ref] |', '[ref]: x', 'After.');
  eq('text table step: a definition line that ends in a carriage return defines its label',
    simplify(crlf).split('\r\n')[2], '| x | [12,345][ref] |');
})();

(function step_readsDefinitionLinesAfterListMarkersAndBlockQuotes() {
  for (const [name, definition, expected] of [
    ['a definition after a dash and a space defines its label',
      '- [ref]: x', '[12,345][ref]'],
    ['a definition after a dash and a tab defines its label',
      '-\t[ref]: x', '[12,345][ref]'],
    ['a definition after a block quote mark defines its label',
      '> [ref]: x', '[12,345][ref]'],
    ['a definition after a block quote mark and a dash defines its label',
      '> - [ref]: x', '[12,345][ref]'],
    ['a definition indented four spaces under a list item defines its label',
      '- item\n    [ref]: x', '[12,345][ref]'],
    ['a definition indented five spaces under "10. a" defines its label',
      '10. a\n     [ref]: x', '[12,345][ref]'],
    ['a definition indented six spaces under a nested item defines its label',
      '- - item\n      [ref]: x', '[12,345][ref]'],
    ['a definition indented four spaces outside a list defines its label',
      '    [ref]: x', '[12,345][ref]'],
    ['a definition after a dash and a space whose destination holds a space is no definition',
      '- [ref]: a b', '[10,000][ref]'],
    ['a line with a dash and no space before the definition defines nothing',
      '-[ref]: x', '[10,000][ref]'],
    ['a definition whose angle-bracket destination is unclosed defines nothing',
      '[ref]: <a', '[10,000][ref]'],
    ['a definition followed by a no-break space defines nothing',
      '[ref]: x "t"\u00a0', '[10,000][ref]'],
    ['a definition line inside a fenced code block defines nothing',
      '```\n- [ref]: x\n```', '[10,000][ref]'],
  ]) {
    const text = lines(
      '| a | b |',
      '| --- | --- |',
      '| x | [12,345][ref] |',
      '| y | 5 |',
      ...definition.split('\n'),
    );
    eq(`text table step: ${name}`, simplify(text).split('\n')[2], `| x | ${expected} |`);
  }
})();

(function step_readsLinkTargetsAsMarkdownDrawsThem() {
  for (const [name, cellText, expected] of [
    ['a link target with nested parentheses keeps the link\'s digits',
      '[12,345](a(b(c(d))))', '[12,345](a(b(c(d))))'],
    ['a link target with a backslash-escaped parenthesis keeps the link\'s digits',
      '[12,345](a\\(b)', '[12,345](a\\(b)'],
    ['a link with balanced parentheses in its target keeps its digits, and the other number rounds',
      '[12,345](a(b)c) 67,890', '[12,345](a(b)c) 70,000'],
    ['a link whose target has unbalanced parentheses is no link, so its number rounds',
      '[12,345](a(b)', '[10,000](a(b)'],
    ['a link target in angle brackets holding a space keeps the link\'s digits',
      '[12,345](<a b>)', '[12,345](<a b>)'],
    ['a link target with a double-quoted title holding a space and a number keeps the link\'s digits',
      '[12,345](a "t 98,765")', '[12,345](a "t 98,765")'],
    ['a link target with a single-quoted title keeps the link\'s digits',
      '[12,345](a \'t\')', '[12,345](a \'t\')'],
    ['a link target with a parenthesized title keeps the link\'s digits',
      '[12,345](a (t))', '[12,345](a (t))'],
    ['a link target with an escaped quote in its title keeps the link\'s digits',
      '[12,345](a "x \\" y")', '[12,345](a "x \\" y")'],
    ['a link target with spaces around its destination keeps the link\'s digits',
      '[12,345]( a )', '[12,345]( a )'],
    ['an empty link target keeps the link\'s digits',
      '[12,345]()', '[12,345]()'],
    ['a link target with an escaped closing parenthesis keeps the link\'s digits',
      '[12,345](a\\)b)', '[12,345](a\\)b)'],
    ['a link target holding a <br> tag keeps the link\'s digits',
      '[12,345](a<br>b)', '[12,345](a<br>b)'],
    ['a link target holding a no-break space keeps the link\'s digits',
      '[12,345](a\u00a0b)', '[12,345](a\u00a0b)'],
    ['a link target with an unquoted space is no link, so its number rounds',
      '[12,345](a b)', '[10,000](a b)'],
    ['an image whose target holds an unquoted space is no image, so its number rounds',
      '![12,345](a b)', '![10,000](a b)'],
    ['a link target whose angle brackets do not close is no link, so its number rounds',
      '[12,345](<a b)', '[10,000](<a b)'],
    ['a link target with text after its angle-bracket destination is no link, so its number rounds',
      '[12,345](<a>b)', '[10,000](<a>b)'],
    ['a link target with an escaped space is no link, so its number rounds',
      '[12,345](a\\ b)', '[10,000](a\\ b)'],
    ['a link target with text after its title is no link, so its number rounds',
      '[12,345](a "t" x)', '[10,000](a "t" x)'],
    ['a link target whose title does not close is no link, so its number rounds',
      '[12,345](a "t)', '[10,000](a "t)'],
    ['a link target that is a quoted phrase holding a space is no link, so its number rounds',
      '[12,345]("two words")', '[10,000]("two words")'],
    ['a link target whose parentheses hold a space is no link, so its number rounds',
      '[12,345](a(b c))', '[10,000](a(b c))'],
    ['a code span after a target that holds a space keeps its digits',
      '[a](b `c) d` 7 `12,345`', '[a](b `c) d` 7 `12,345`'],
    ['a code span after a title that holds a backtick keeps its digits, and the plain number rounds',
      '[a](b "c`d") `12,345` 98,765', '[a](b "c`d") `12,345` 100,000'],
  ]) {
    const text = lines('| a | b |', '| --- | --- |', `| x | ${cellText} |`);
    eq(`text table step: ${name}`, simplify(text).split('\n')[2], `| x | ${expected} |`);
  }
})();

(function step_readsBacktickRunsAsMarkdownDrawsThem() {
  for (const [name, cellText, expected] of [
    ['a backslash before two backticks starts the run at the next backtick, so its code span keeps its digits',
      '\\``12,345` 67,890', '\\``12,345` 70,000'],
    ['a backslash before three backticks starts a two-backtick run at the next backtick, so its code span keeps its digits',
      '\\```12,345`` 67,890', '\\```12,345`` 70,000'],
    ['a backslash before a closing backtick inside a code span is literal, and the code span keeps its digits',
      '`12,345\\` 67,890', '`12,345\\` 70,000'],
    ['a code span ends at a backtick after a backslash, so the text after it rounds',
      '`foo\\`12,345` 67,890', '`foo\\`10,000` 70,000'],
    ['a code span after a link whose target holds a backtick keeps its digits',
      '[a](b`c) 7 `12,345`', '[a](b`c) 7 `12,345`'],
    ['a code span after an image whose target holds a backtick keeps its digits, and the plain number rounds',
      '![a](b`c) `12,345` 98,765', '![a](b`c) `12,345` 100,000'],
    ['a code span after two links whose targets each hold a backtick keeps its digits, and the plain number rounds',
      '[a](b`c) [d](e`f) `12,345` 98,765', '[a](b`c) [d](e`f) `12,345` 100,000'],
    ['code spans of one and two backticks after a link whose target holds two backticks keep their digits',
      '[a](b``c) `12,345` ``9,876``', '[a](b``c) `12,345` ``9,876``'],
    ['a code span in the text of a link whose target holds a backtick, and one after the link, keep their digits',
      '[`1,234`](u`v) `5,678`', '[`1,234`](u`v) `5,678`'],
    ['a number after a link target that holds a backtick, an escaped backtick, and a code span rounds',
      '[a](`x) \\`` ` 12,345', '[a](`x) \\`` ` 10,000'],
    ['a code span that opens before a link ends at the backtick in the target, so the number after it rounds',
      '`x [a](b`c) 12,345`', '`x [a](b`c) 10,000`'],
    ['a code span that opens in the label of a reference link with no definition ends at the next backtick, so the number after it rounds',
      '[a][r`x] `12,345`', '[a][r`x] `10,000`'],
  ]) {
    const text = lines('| a | b |', '| --- | --- |', `| x | ${cellText} |`, '| y | 67,890 |');
    const written = simplify(text).split('\n');
    eq(`text table step: ${name}`, written[2], `| x | ${expected} |`);
    eq(`text table step: ${name}, and the other cells round`, written[3], '| y | 70,000 |');
  }
})();

(function step_boundsALinkLabelAt999Characters() {
  for (const [name, length, kept] of [
    ['a 999-character reference label keeps the link\'s digits', 999, true],
    ['a 1,000-character reference label is no link, so its number rounds', 1000, false],
  ]) {
    const label = 'a'.repeat(length);
    const text = lines('| a | b |', '| --- | --- |', `| x | [12,345][${label}] |`, `[${label}]: x`);
    const expected = kept ? `[12,345][${label}]` : `[10,000][${label}]`;
    eq(`text table step: ${name}`, simplify(text).split('\n')[2], `| x | ${expected} |`);
  }
  const label = 'a'.repeat(1000);
  const definition = `[${label}]: https://x.test/a "b|1234567"`;
  const text = lines('| a | b |', '| --- | --- |', `| x | [12,345][${label}] |`, definition);
  eq('text table step: a 1,000-character definition label is no definition, so its line is a table row',
    simplify(text).split('\n')[3], `[${label}]: https://x.test/a "b|1,000,000"`);
})();

(function step_simplifiesLabeledBlocks() {
  for (const [name, text, expected, settings] of [
    ['a csv block simplifies its numbers and dates, with no group marks',
      lines('```csv', 'Item,Units,Sent', 'A 12,4236000,2024-05-17', '```'),
      lines('```csv', 'Item,Units,Sent', 'A 12,4000000,2024', '```')],
    ['a tsv block keeps the start of each column, and its last field takes no spaces',
      lines('```tsv', 'Item\tSent\tUnits', 'A\t2024-05-17\t4236000', '```'),
      lines('```tsv', 'Item\tSent\tUnits', 'A\t2024      \t4,000,000', '```')],
    ['at a tab width of 8, group marks that pass column 16 drop from a tsv field',
      lines('```tsv', 'Item\tUnits\tNote', 'A\t4236000\tx', '```'),
      lines('```tsv', 'Item\tUnits\tNote', 'A\t4000000\tx', '```')],
    ['a CSV label in capitals simplifies',
      lines('```CSV', 'Item,Units', 'A,4236000', '```'), lines('```CSV', 'Item,Units', 'A,4000000', '```')],
    ['a label with words after csv simplifies',
      lines('``` csv title="q1 2,345"', 'Item,Units', 'A,4236000', '```'),
      lines('``` csv title="q1 2,345"', 'Item,Units', 'A,4000000', '```')],
    ['a fence of tildes simplifies',
      lines('~~~csv', 'Item,Units', 'A,4236000', '~~~'), lines('~~~csv', 'Item,Units', 'A,4000000', '~~~')],
    ['a quoted field takes group marks, and each number in one that holds a line break rounds',
      lines('```csv', 'Item,Units', 'A,"4,236,000', '8120"', '```'),
      lines('```csv', 'Item,Units', 'A,"4,000,000', '8,000"', '```')],
    ['each whole number on its own line of a quoted csv field rounds',
      lines('```csv', 'Item,Units', 'A,"12345', '98765"', '```'),
      lines('```csv', 'Item,Units', 'A,"10,000', '100,000"', '```')],
    ['a quoted csv field holding a postal address across lines stays, and the amount beside it rounds',
      lines('```csv', 'Item,Address,Amount', 'A,"742 maple road', '60614 Springfield",4236000', '```'),
      lines('```csv', 'Item,Address,Amount', 'A,"742 maple road', '60614 Springfield",4000000', '```')],
    ['each whole number on its own line of a quoted tsv field rounds, and the next field keeps its column',
      lines('```tsv', 'Item\tUnits\tNote', 'A\t"12345', '98765"\tx', '```'),
      lines('```tsv', 'Item\tUnits\tNote', 'A\t"10000', '100000"\tx', '```')],
    ['a number in a quoted field after a space rounds whole, with the first row on',
      lines('```csv', 'A, "4,236,000"', 'B, "5,236,111"', '```'),
      lines('```csv', 'A, "4,000,000"', 'B, "5,000,000"', '```'), { ...DR_DEFAULTS, simplifyFirstRow: true }],
    ['a number in a quoted field after a space rounds whole under a header row',
      lines('```csv', 'Name, Units', 'B, "5,236,111"', '```'),
      lines('```csv', 'Name, Units', 'B, "5,000,000"', '```')],
    ['a number in a quoted field before a space rounds whole, keeping the first row',
      lines('```csv', 'A,"4,236,000" ,5', 'B,"5,236,111" ,6', '```'),
      lines('```csv', 'A,"4,236,000" ,5', 'B,"5,000,000" ,6', '```')],
    ['a number in a quoted field before a space rounds whole under a header row',
      lines('```csv', 'Name,Units,N', 'A,"4,236,000" ,5', '```'),
      lines('```csv', 'Name,Units,N', 'A,"4,000,000" ,5', '```')],
    ['a tab inside quotes after a space divides fields in a tsv block',
      lines('```tsv', 'Item\tUnits\tSold', 'A\t "4,236,000\t5,236,111"', '```'),
      lines('```tsv', 'Item\tUnits\tSold', 'A\t "4,000,000\t5,000,000"', '```')],
    ['a date with a line break inside a quoted field simplifies',
      lines('```csv', 'Item,Sent', 'A,"June 21,', '2020"', '```'), lines('```csv', 'Item,Sent', 'A,"2020"', '```')],
    ['a markdown table above a csv block, each with its own max magnitude',
      lines('| Item | Units |', '| --- | --- |', '| A | 4,236,000 |', '| B | 8,120 |', '',
        '```csv', 'Item,Units', 'B,8120', '```'),
      lines('| Item | Units |', '| --- | --- |', '| A | 4,000,000 |', '| B | 8,100 |', '',
        '```csv', 'Item,Units', 'B,8000', '```'), TWO_BANDS],
    ['a link and a backtick are plain text, so their numbers round',
      lines('```csv', 'Item,Link,Code', 'A,[4236000](x),`4236000`', '```'),
      lines('```csv', 'Item,Link,Code', 'A,[4000000](x),`4000000`', '```')],
    ['an indented csv block with quoted fields in its first column',
      lines('- Units:', '', '  ```csv', '  Item,Units', '  "Smith, J",4236000', '  ```'),
      lines('- Units:', '', '  ```csv', '  Item,Units', '  "Smith, J",4000000', '  ```')],
    ['a tsv block indented by one tab',
      lines('\t```tsv', '\tItem\tUnits', '\tA 12\t4236000', '\t```'),
      lines('\t```tsv', '\tItem\tUnits', '\tA 12\t4,000,000', '\t```')],
    ['a tsv block whose lines end in a carriage return',
      crlfLines('```tsv', 'Item\tSent\tUnits', 'A\t2024-05-17\t4236000', '```'),
      crlfLines('```tsv', 'Item\tSent\tUnits', 'A\t2024      \t4,000,000', '```')],
    ['a csv block whose lines end in a carriage return',
      crlfLines('```csv', 'Item,Units', 'A,4236000', '```'),
      crlfLines('```csv', 'Item,Units', 'A,4000000', '```')],
  ]) {
    eq(`text table step: ${name}`, simplify(text, settings), expected);
  }
})();

(function step_simplifiesAFirstRowThatHoldsAFirstRowValue() {
  const receipt = [['Subtotal:', '$14.00'], ['Shipping:', '$0.00 USD'], ['Total:', '$86.35'], ['Paid:', '$31.20']];
  const receiptWritten = [['Subtotal:', '$15'], ['Shipping:', '$0 USD'], ['Total:', '$85'], ['Paid:', '$30']];
  const trials = [['Try 1:', '16%', '17%'], ['Try 2:', '12', '13'], ['2026 Results:', '81', '82'], ['Results', '14', '74']];
  const trialsWritten = [['Try 1:', '15%', '15%'], ['Try 2:', '10', '15'], ['2026 Results:', '80', '80'], ['Results', '15', '75']];
  const titled = [['Item', 'Revenue ($)'], ['North', '4,236']];
  const titledWritten = [['Item', 'Revenue ($)'], ['North', '4,000']];
  const markdown = ([first, ...rest]) => lines(
    ...[first, first.map(() => '---'), ...rest].map((row) => `| ${row.join(' | ')} |`));
  const csv = (rows) => lines('```csv', ...rows.map((row) => row.join(',')), '```');
  for (const [name, text, expected] of [
    ['a receipt simplifies its first row as a markdown table', markdown(receipt), markdown(receiptWritten)],
    ['a receipt simplifies its first row as a csv block', csv(receipt), csv(receiptWritten)],
    ['a table of trials simplifies its first row as a markdown table', markdown(trials), markdown(trialsWritten)],
    ['a table of trials simplifies its first row as a csv block', csv(trials), csv(trialsWritten)],
    ['a markdown table with the titles "Item" and "Revenue ($)" keeps its header row', markdown(titled), markdown(titledWritten)],
  ]) {
    eq(`text table step: ${name}`, simplify(text), expected);
  }
})();

(function step_leavesOtherFencedCodeBlocksAsWritten() {
  const rows = ['Item,Units', 'A,4236000'];
  for (const [name, text] of [
    ['a block with no label', lines('```', ...rows, '```')],
    ['a json label over comma-separated numbers', lines('```json', '1234, 5678', '2345, 6789', '```')],
    ['a label that only starts with csv', lines('```csvtk', ...rows, '```')],
    ['a csv block with uneven rows', lines('```csv', ...rows, 'B,1234,5678', '```')],
    ['a csv block with one field per row', lines('```csv', 'Units', '4236000', '```')],
    ['a csv block with no lines', lines('```csv', '```')],
    ['a csv block with no closing fence', lines('```csv', ...rows)],
    ['a csv block inside a longer fence', lines('````markdown', '```csv', ...rows, '```', '````')],
    ['a csv block of tab-separated rows', lines('```csv', 'Item\tUnits', 'A\t4236000', '```')],
    ['a tsv block of comma-separated rows', lines('```tsv', ...rows, '```')],
    ['a tsv number in quotes after a space', lines('```tsv', 'Item\tUnits', 'A\t "4,236,000"', '```')],
  ]) {
    eq(`text table step: ${name} stays as written`, simplify(text), text);
  }
})();

(function step_readsAFenceAfterListMarkers() {
  for (const [name, block, expectedTable, expectedBlock = block] of [
    ['a js block after "1. " stays as written, and the table after it simplifies',
      ['1. ```js', '   f(4236000, 1);', '   ```'], SIMPLIFIED_FENCE_TABLE],
    ['a csv block after "- " and the table after it simplify',
      ['- ```csv', '  Item,Units', '  "Smith, J",4236000', '  ```'], SIMPLIFIED_FENCE_TABLE,
      ['- ```csv', '  Item,Units', '  "Smith, J",4000000', '  ```']],
    ['a csv block of tildes after "10) " and the table after it simplify',
      ['10) ~~~csv', '    Item,Units', '    A,4236000', '    ~~~'], SIMPLIFIED_FENCE_TABLE,
      ['10) ~~~csv', '    Item,Units', '    A,4000000', '    ~~~']],
    ['a csv block after "- 1. " and the table after it simplify',
      ['- 1. ```csv', '     Item,Units', '     A,4236000', '     ```'], SIMPLIFIED_FENCE_TABLE,
      ['- 1. ```csv', '     Item,Units', '     A,4000000', '     ```']],
    ['a csv block after an indented "+" and four spaces, and the table after it, simplify',
      ['  +    ```csv', '       Item,Units', '       A,4236000', '       ```'], SIMPLIFIED_FENCE_TABLE,
      ['  +    ```csv', '       Item,Units', '       A,4000000', '       ```']],
    ['"- " and a fence inside an open fenced code block close nothing, and the table after the block simplifies',
      ['```text', '- ```', ...FENCE_TABLE, '```'], SIMPLIFIED_FENCE_TABLE],
    ['a fence after a list marker and five spaces opens nothing, so its closing fence covers the table after it',
      ['-     ```csv', '      Item,Units', '      A,4236000', '      ```'], FENCE_TABLE],
    ['a fence after a number of 10 digits opens nothing, so its closing fence covers the table after it',
      ['1234567890. ```csv', 'Item,Units', 'A,4236000', '```'], FENCE_TABLE],
    ['a fence after a dash and two tabs opens nothing, so the table inside simplifies and the table after stays as written',
      ['-\t\t```text', ...FENCE_TABLE, '```'], FENCE_TABLE,
      ['-\t\t```text', ...SIMPLIFIED_FENCE_TABLE, '```']],
    ['a fence after a dash, three spaces, and a tab opens nothing, so the table inside simplifies and the table after stays as written',
      ['-   \t```text', ...FENCE_TABLE, '```'], FENCE_TABLE,
      ['-   \t```text', ...SIMPLIFIED_FENCE_TABLE, '```']],
    ['a csv block in a block quote stays as written, and the table after it simplifies',
      ['> ```csv', '> Item,Units', '> A,4236000', '> ```'], SIMPLIFIED_FENCE_TABLE],
    ['a csv block after "- " with no closing fence stays as written, and so does the table after it',
      ['- ```csv', '  Item,Units', '  A,4236000'], FENCE_TABLE],
  ]) {
    eq(`text table step: ${name}`,
      simplify(lines(...block, '', ...FENCE_TABLE)), lines(...expectedBlock, '', ...expectedTable));
  }
})();

(function step_readsFencesAfterListMarkersWithTabStops() {
  for (const [name, start, columns] of [
    ['a dash and a tab', '-\t', 4],
    ['a dash, a space, and a tab', '- \t', 4],
    ['a dash, a tab, and a space', '-\t ', 5],
    ['"1." and a tab', '1.\t', 4],
    ['"10." and a tab', '10.\t', 4],
    ['"100." and a tab', '100.\t', 8],
    ['two spaces, a dash, and a tab', '  -\t', 4],
    ['two dashes each with a tab', '-\t-\t', 8],
    ['"- -" and a tab', '- -\t', 4],
  ]) {
    const block = [`${start}\`\`\`text`, ...FENCE_TABLE, '```'];
    eq(`text table step: ${name} opens a fenced code block, so the table inside stays as written and the table after it simplifies`,
      simplify(lines(...block, '', ...FENCE_TABLE)), lines(...block, '', ...SIMPLIFIED_FENCE_TABLE));
    const indent = ' '.repeat(columns);
    const tsv = lines(
      `${start}\`\`\`tsv`,
      `${indent}A\tUnits\tSold`,
      `${indent}\t4236000\t8120`,
      '```',
    );
    eq(`text table step: ${name} opens a tsv block whose empty first field keeps its tab and whose numbers simplify`,
      simplify(tsv),
      lines(
        `${start}\`\`\`tsv`,
        `${indent}A\tUnits\tSold`,
        `${indent}\t4000000\t8,000`,
        '```',
      ));
  }
})();

(function adapter_boundsALineOfListMarkers() {
  const started = Date.now();
  const tables = listTables(lines('- '.repeat(50000) + '```csv', 'Item,Units', 'A,4236000', '```'));
  eq('adapter: a csv block after 50,000 list markers is read in under one second',
    [tables.length, Date.now() - started < 1000], [1, true]);
})();

(function step_returnsATextWithNoTableUnchanged() {
  for (const [name, text] of [
    ['a text with no table returns unchanged', 'Revenue was 4,236,000 in 2024, up from 983,321.'],
    ['an empty text returns unchanged', ''],
  ]) {
    eq(`text table step: ${name}`, simplify(text), text);
  }
})();

(function step_leavesTheTextAroundATableAsWritten() {
  eq('text table step: numbers in the prose around a table stay as written',
    simplify(lines(
      'Revenue was 4,236,000 in 2024.',
      '',
      '| Item | Revenue |',
      '| --- | --- |',
      '| Item 12 | 4,236,000 |',
      '',
      'The 983,321 figure is an estimate.',
    )),
    lines(
      'Revenue was 4,236,000 in 2024.',
      '',
      '| Item | Revenue |',
      '| --- | --- |',
      '| Item 12 | 4,000,000 |',
      '',
      'The 983,321 figure is an estimate.',
    ));
})();

// --- The written text under the plugin test prompt in the README is what the text table step writes for its tables. ---

// The README states the tables to send and the written text to expect. This
// case runs the first through the step and compares, so the README cannot
// state a result the plugin does not write. A README with no such section,
// or with another count of text blocks in it, fails the case.
(function readme_pluginTestPromptStatesWhatTheStepWrites() {
  const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');
  const section = readme.split(/^## /m).find((part) => part.startsWith('Plugin test prompt')) || '';
  const blocks = [...section.matchAll(/^````text\n([\s\S]*?)^````$/gm)].map((match) => match[1]);
  eq('README: the plugin test prompt section holds two text blocks, the prompt and the written text',
    blocks.length, 2);
  if (blocks.length !== 2) return;
  const [prompt, written] = blocks;
  const reply = prompt.slice(prompt.indexOf('|'));
  eq('README: the prompt holds one markdown table, one csv block, and one tsv block',
    listTables(reply).map((cells) => cells[0].delimited?.delimiter), [undefined, ',', '\t']);
  eq('README: the written text to expect is what the text table step writes for the prompt\'s tables',
    simplify(reply), written);
})();

process.stdout.write('Passed: ' + passed + '\nFailed: ' + failures.length + '\n');
for (const { name, actual, expected } of failures) {
  process.stdout.write('\n  ' + name + '\n    expected: ' + JSON.stringify(expected)
    + '\n    actual:   ' + JSON.stringify(actual) + '\n');
}
process.exit(failures.length === 0 ? 0 : 1);
