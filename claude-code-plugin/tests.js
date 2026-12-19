// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The Node suite for the two parts of the Claude Code plugin that hold no
// engine code: the markdown adapter and the text table step.
// Run: node claude-code-plugin/tests.js

import fs from 'node:fs';

import { DR_DEFAULTS } from './hooks/library.js';
import { markdownTables } from './hooks/markdown-adapter.js';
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
const simplify = (text, settings = DR_DEFAULTS) =>
  simplifyTables(text, markdownTables(text), settings);

// --- The markdown adapter presents each markdown table in a text as one list of cells. ---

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
  const tables = markdownTables(text);
  eq('adapter: a text with one markdown table presents one table', tables.length, 1);
  const cells = tables[0];
  eq('adapter: the header row is row 0, and the separator row presents no cells',
    cells.map((cell) => [cell.rowIndex, cell.columnIndex, cell.text.trim()]),
    [[0, 0, 'Item'], [0, 1, 'Revenue'], [1, 0, 'Item 12'], [1, 1, '4,236,000'], [2, 0, 'Item 7'], [2, 1, '8,120']]);
  eq('adapter: each cell\'s start is the position of its text in the whole text',
    cells.every((cell) => text.slice(cell.start, cell.start + cell.text.length) === cell.text), true);
  eq('adapter: a cell carries its text, row, column, start, markup ranges, and digitsSpanPieces, and nothing else',
    Object.keys(cells[0]).sort(), ['columnIndex', 'digitsSpanPieces', 'markupRanges', 'rowIndex', 'start', 'text']);
})();

(function adapter_marksLinksImagesAndCodeSpans() {
  const rangesOf = (cellText) => markdownTables(lines('| a | b |', '| --- | --- |', `| x |${cellText}|`))[0][3].markupRanges;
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
    ['brackets with no target are no link', ' [12] and 34 ', []],
    ['a cell with no link and no code holds no markup range', ' 4,236,000 ', []],
  ]) {
    eq(`adapter: ${name}`, spans(cellText), expected);
  }
})();

(function adapter_presentsBrTagsAsLineBreaks() {
  const cellOf = (cellText) => markdownTables(lines('| a | b |', '| --- | --- |', `| x |${cellText}|`))[0][3];
  for (const [name, cellText, expectedText, expectedPieces] of [
    ['<br>', ' 2024<br>2025 ', ' 2024\n   2025 ', true],
    ['<br/>', ' 2024<br/>2025 ', ' 2024\n    2025 ', true],
    ['<BR /> in capitals', ' 2024<BR />2025 ', ' 2024\n     2025 ', true],
    ['a tag with digits on one side only', ' Units<br>2020 ', ' Units\n   2020 ', false],
    ['a tag inside a code span stays as written', ' `2024<br>2025` ', ' `2024<br>2025` ', false],
    ['a tag inside a link stays as written', ' [2024<br>2025](x) ', ' [2024<br>2025](x) ', false],
  ]) {
    const cell = cellOf(cellText);
    eq(`adapter: a cell with ${name} presents its text`, cell.text, expectedText);
    eq(`adapter: a cell with ${name} keeps its length`, cell.text.length, cellText.length);
    eq(`adapter: a cell with ${name} states whether its digits sit in more than one text piece`,
      cell.digitsSpanPieces, expectedPieces);
  }
})();

(function textTable_brTagsSeparateTextPieces() {
  for (const [name, cellText, expected] of [
    ['<br> between years stays as written', '2024<br>2025', '2024<br>2025'],
    ['<br/> between years stays as written', '2024<br/>2025', '2024<br/>2025'],
    ['<BR /> between years stays as written', '2024<BR />2025', '2024<BR />2025'],
    ['a date written across the tag stays as written', 'June 21,<br>2020', 'June 21,<br>2020'],
    ['a number on each side of the tag rounds', '125<br>126', '150<br>150'],
    ['a year under a label line is no bare year', 'Units<br>2020', 'Units<br>2,000'],
    ['a year outside the bare-year span rounds', '2024<br>2100', '2,000<br>2,000'],
    ['a currency amount and a date on separate lines both change', '$1,234<br>Jun 2020', '$1,000<br>2020'],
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

(function adapter_tableEndsAtTheFirstLineWithNoPipe() {
  const text = lines(
    '| Item | Revenue |',
    '| --- | --- |',
    '| Item 12 | 4,236,000 |',
    'A line of prose holding 983,321.',
    '| Item 7 | 8,120 |',
  );
  eq('adapter: a table ends at the first line holding no pipe',
    markdownTables(text).map((cells) => cells.length), [4]);
})();

(function adapter_needsASeparatorRow() {
  eq('adapter: a line holding a pipe with no separator row under it is not a table',
    markdownTables('Write a | b for either one. The total is 4,236,000.'), []);
  eq('adapter: a text with no pipe presents no table',
    markdownTables('The total is 4,236,000.'), []);
  eq('adapter: an empty text presents no table', markdownTables(''), []);
})();

(function adapter_readsOptionalOuterPipes() {
  const text = lines(
    'Item | Revenue',
    '--- | ---',
    'Item 12 | 4,236,000',
  );
  eq('adapter: a table with no outer pipes presents the same cells',
    markdownTables(text)[0].map((cell) => [cell.rowIndex, cell.columnIndex, cell.text.trim()]),
    [[0, 0, 'Item'], [0, 1, 'Revenue'], [1, 0, 'Item 12'], [1, 1, '4,236,000']]);
})();

(function adapter_escapedPipeDoesNotSplitACell() {
  const text = lines(
    '| Item | Revenue |',
    '| --- | --- |',
    '| A \\| B | 4,236,000 |',
  );
  eq('adapter: an escaped pipe stays inside its cell',
    markdownTables(text)[0].filter((cell) => cell.rowIndex === 1).map((cell) => cell.text),
    [' A \\| B ', ' 4,236,000 ']);
})();

(function adapter_rowEndingInABackslashKeepsItsLastCell() {
  const text = lines(
    'Item | Revenue',
    '--- | ---',
    'Item 12 | 4,236,000\\',
  );
  eq('adapter: a row ending in a backslash keeps its last cell',
    markdownTables(text)[0].filter((cell) => cell.rowIndex === 1).map((cell) => cell.text),
    ['Item 12 ', ' 4,236,000\\']);
})();

(function adapter_skipsFencedCodeBlocks() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  eq('adapter: a table inside a backtick fence is not a markdown table',
    markdownTables(lines('```', ...table, '```')), []);
  eq('adapter: a table inside a tilde fence is not a markdown table',
    markdownTables(lines('~~~text', ...table, '~~~')), []);
  eq('adapter: an unclosed fence covers the rest of the text',
    markdownTables(lines('Before.', '```', ...table)), []);
  eq('adapter: a table after a closed fence is a markdown table',
    markdownTables(lines('```', ...table, '```', '', ...table)).length, 1);
  eq('adapter: a fence line right under a table ends the table and opens the fenced code block',
    markdownTables(lines(...table, '```', ...table, '```')).map((cells) => cells.length), [4]);
  eq('adapter: a line that starts with a code span of three backticks opens nothing',
    markdownTables(lines('```a``` is a code span.', '', ...table)).length, 1);
})();

(function adapter_closesAFencedCodeBlockOnlyAtItsOwnFence() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  eq('adapter: a backtick fence line inside a tilde fence closes nothing',
    markdownTables(lines('~~~', '```', ...table, '~~~')), []);
  eq('adapter: a shorter fence inside a longer fence closes nothing',
    markdownTables(lines('````', '```text', ...table, '```', '````')), []);
  // Each text passed to firstCellStarts ends with the table, so the one table
  // to present is the last one. Its first cell starts one character into its
  // header row, after the outer pipe.
  const firstCellStarts = (text) => markdownTables(text).map((cells) => cells[0].start);
  const lastHeaderCell = (text) => text.lastIndexOf(table[0]) + 1;
  for (const [name, text] of [
    ['a fence line with text after the fence closes nothing, and the table after the block is a markdown table',
      lines('```text', 'Prose.', '```python', ...table, '```', '', ...table)],
    ['a longer fence of the same character closes the block',
      lines('```', ...table, '`````', '', ...table)],
    ['a fence line that ends in a carriage return closes the block',
      lines('```', ...table, '```', '', ...table).replaceAll('\n', '\r\n')],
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
    markdownTables(text).map((cells) => cells.map((cell) => cell.text.trim())),
    [['Item', 'Revenue', 'Item 12', '4,236,000']]);
})();

(function adapter_presentsEachTableOnItsOwn() {
  const table = ['| Item | Revenue |', '| --- | --- |', '| Item 12 | 4,236,000 |'];
  eq('adapter: two tables in one text are two lists of cells',
    markdownTables(lines(...table, '', 'Then:', '', ...table)).map((cells) => cells.length), [4, 4]);
})();

// --- The text table step simplifies each markdown table as one dataset and leaves the rest of the text as written. ---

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
  eq('text table step: a unit number rounds its digits and keeps its suffix', written[0], '| Assets | 5tn |');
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
    ['a table in a fenced code block stays as written', lines('```', ...table, '```')],
    ['a table under an unclosed fence stays as written', lines('Before.', '~~~', ...table)],
    ['a table in a fenced code block inside a longer fence stays as written',
      lines('````markdown', '```text', ...table, '```', '````')],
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
  // The offsets differ, so a value's band shows in its result: 8,120 rounds
  // to 8,100 in the other band and to 8,000 in the top band.
  const settings = { ...DR_DEFAULTS, offsetOther: -1 };
  const written = simplify(lines(
    '| Item | Revenue |',
    '| --- | --- |',
    '| Item 12 | 4,236,000 |',
    '| Item 7 | 8,120 |',
    '',
    '| Item | Revenue |',
    '| --- | --- |',
    '| Item 7 | 8,120 |',
  ), settings).split('\n');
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
    ['a link reference definition line is no table cell',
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
  const crlf = lines('| a | b |', '| --- | --- |', '| x | [12,345][ref] |', '[ref]: x', 'After.')
    .replaceAll('\n', '\r\n');
  eq('text table step: a definition line that ends in a carriage return defines its label',
    simplify(crlf).split('\r\n')[2], '| x | [12,345][ref] |');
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

// --- The written text under the plugin test prompt in the README is what the text table step writes for its table. ---

// The README states the table to send and the written text to expect. This
// case runs the first through the step and compares, so the README cannot
// state a result the plugin does not write. A README with no such section,
// or with another count of text blocks in it, fails the case.
(function readme_pluginTestPromptStatesWhatTheStepWrites() {
  const readme = fs.readFileSync(new URL('./README.md', import.meta.url), 'utf8');
  const section = readme.split(/^## /m).find((part) => part.startsWith('Plugin test prompt')) || '';
  const blocks = [...section.matchAll(/^```text\n([\s\S]*?)^```$/gm)].map((match) => match[1]);
  eq('README: the plugin test prompt section holds two text blocks, the prompt and the written text',
    blocks.length, 2);
  if (blocks.length !== 2) return;
  const [prompt, written] = blocks;
  const table = prompt.slice(prompt.indexOf('|'));
  eq('README: the prompt holds one markdown table', markdownTables(table).length, 1);
  eq('README: the written text to expect is what the text table step writes for the prompt\'s table',
    simplify(table), written);
})();

process.stdout.write('Passed: ' + passed + '\nFailed: ' + failures.length + '\n');
for (const { name, actual, expected } of failures) {
  process.stdout.write('\n  ' + name + '\n    expected: ' + JSON.stringify(expected)
    + '\n    actual:   ' + JSON.stringify(actual) + '\n');
}
process.exit(failures.length === 0 ? 0 : 1);
