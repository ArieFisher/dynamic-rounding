// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The table kind pairs: each table feature on a native table and a grid (docs/table-kind-pairs.md).

// =============================================================================
// #524: A native table and a grid are one product, so each table feature a
// page can use must give the same result in its native form and in its grid
// form. The table kind pairs list is the one list of pairs: each row names
// a feature, its two forms, and its state. Each pair the list
// marks tested has a comparison test here, which draws the same values once
// as a native table and once as a grid, runs detection and the
// simplification on both, and compares what each one shows.
//
// A comparison checks three things: both tables are found or both are
// missed, the same cells change, and each changed cell reads the same text on
// both. Cells line up by row and grid column, so a feature that moves a cell
// on one kind shows as a difference. Each pair runs under the shipped
// defaults, and again with the first-row and first-column switches on and
// the top band rounding finer than the other band. The second run shows a
// difference the two exclusions hide, and a difference in the dataset: under
// the shipped defaults both bands round at the same offset, so the max
// magnitude changes no result.
//
// Invented values. The body values sit at magnitude 3 and the totals at
// magnitude 4, so a total that joins the dataset on one kind and stays out
// of it on the other changes how the body rounds.
// =============================================================================

const TK_STATES = ['same', 'different', 'not yet tested', 'no pair'];
const TK_TESTED_STATES = ['same', 'different'];

// Common rows. A header row, two body rows, and a total row. The header
// pairs draw a header row whose last cell holds a count at magnitude 4, so a
// header row that joins the dataset on one kind and stays out of it on the
// other changes how the body rounds; every other pair draws the plain header
// row, so its own feature is the only thing that differs.
const TK_HEADER = [{ pieces: 'Region', header: 'col' }, { pieces: '2023', header: 'col' }, { pieces: '2024', header: 'col' }];
const TK_COUNTED_HEADER = TK_HEADER.concat([{ pieces: 'Target 25,317', header: 'col' }]);
const TK_COUNTED_BODY = [['North', '4,821', '9,187', '1,234'], ['South', '2,734', '6,051', '5,678']];
const TK_BODY = [['North', '4,821', '9,187'], ['South', '2,734', '6,051']];
const TK_TOTAL = ['Total', '17,555', '15,238'];
const tkLabelled = (rows) => rows.map(([label, ...values]) => [{ pieces: label, header: 'row' }].concat(values));

// One entry per tested pair: the sections both kinds draw, and the drawing
// options. A grid draws a section with grouped set inside a row group, and
// carries the table role with cell-role cells unless the pair names other
// roles.
const TK_PAIRS = {
  'data-cell': {
    sections: [{ part: 'body', rows: TK_BODY, grouped: true }],
  },
  'grid-cell': {
    sections: [{ part: 'body', rows: TK_BODY, grouped: true }],
    opts: { gridRole: 'grid', cellRole: 'gridcell' },
  },
  'ungrouped-rows': {
    sections: [{ part: 'bare', rows: TK_BODY }],
  },
  'column-header': {
    sections: [{ part: 'head', rows: [TK_COUNTED_HEADER] }, { part: 'body', rows: TK_COUNTED_BODY, grouped: true }],
  },
  'head-group': {
    sections: [{ part: 'head', rows: [TK_COUNTED_HEADER], grouped: true }, { part: 'body', rows: TK_COUNTED_BODY, grouped: true }],
  },
  'header-row-in-body': {
    sections: [{ part: 'bare', rows: [TK_COUNTED_HEADER].concat(TK_COUNTED_BODY) }],
  },
  'row-header': {
    sections: [{ part: 'head', rows: [TK_HEADER] }, { part: 'body', rows: tkLabelled(TK_BODY), grouped: true }],
  },
  'corner-cell': {
    sections: [
      { part: 'head', rows: [[''].concat(TK_HEADER.slice(1))] },
      { part: 'body', rows: tkLabelled(TK_BODY), grouped: true },
    ],
  },
  'body-groups': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: TK_BODY.slice(0, 1), grouped: true },
      { part: 'body', rows: TK_BODY.slice(1), grouped: true },
    ],
  },
  'footer-row': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: TK_BODY, grouped: true },
      { part: 'foot', rows: [TK_TOTAL] },
    ],
  },
  'footer-group': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: TK_BODY, grouped: true },
      { part: 'foot', rows: [TK_TOTAL], grouped: true },
    ],
  },
  'merged-across': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: TK_BODY.concat([[{ pieces: 'Both regions', colSpan: 2 }, '15,238']]), grouped: true },
    ],
  },
  'merged-down': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: [[{ pieces: 'North', rowSpan: 2 }, '4,821', '9,187'], ['2,734', '6,051'], ['South', '3,906', '1,478']], grouped: true },
    ],
  },
  'caption': {
    sections: [{ part: 'head', rows: [TK_HEADER] }, { part: 'body', rows: TK_BODY, grouped: true }],
    opts: { caption: 'Units sold, 2023 to 2024: 45,678 in all' },
  },
  'hidden-row': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: TK_BODY.concat([{ cells: ['West', '17,555', '15,238'], hidden: true }]), grouped: true },
    ],
  },
  'hidden-cell': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: [TK_BODY[0], ['South', '2,734', { pieces: '17,555', hidden: true }]], grouped: true },
    ],
  },
  'nested-table': {
    sections: [
      { part: 'head', rows: [TK_HEADER.concat([{ pieces: 'By quarter', header: 'col' }])] },
      { part: 'body', rows: [
        ['North', '4,821', '9,187', { pieces: [], nested: {
          sections: [{ part: 'body', rows: [['Q1', '1,234'], ['Q2', '3,587']], grouped: true }],
        } }],
        ['South', '2,734', '6,051', ''],
      ], grouped: true },
    ],
  },
  'stacked-table': {
    sections: [{ part: 'body', grouped: true, rows: [
      [{ part: 'head', rows: [TK_HEADER] }],
      [{ part: 'body', rows: TK_BODY.slice(0, 1), grouped: true }],
      [{ part: 'body', rows: [TK_BODY[1], { cells: ['Coast', '1,482', '3,906'], hidden: true }], grouped: true }],
      [{ part: 'body', rows: [TK_TOTAL], grouped: true }],
    ].map((sections) => [{ pieces: [], nested: { sections, opts: { gridRole: 'table' } } }]) }],
  },
  'accessibility-artifact': {
    sections: [{ part: 'body', rows: TK_BODY, grouped: true }],
  },
  'hidden-fragment': {
    sections: [
      { part: 'head', rows: [TK_HEADER] },
      { part: 'body', rows: [TK_BODY[0], ['South', [{ tag: 'span', text: '000000002734', hidden: true }, '2,734'], '6,051']], grouped: true },
    ],
  },
};

const TK_SETTINGS = [
  { name: 'the shipped defaults', opts: Object.assign({}, DR_DEFAULTS) },
  { name: 'both switches on and a finer top band',
    opts: Object.assign({}, DR_DEFAULTS, {
      simplifyFirstRow: true, simplifyFirstColumn: true, offsetTop: -1, offsetOther: 0,
    }) },
];

(function tablekinds_thePairListParses() {
  const list = tkReadPairList();
  eq('#524 the table kind pairs list parses', list !== null, true);
  if (!list) return;
  eq('#524 every pair in the list carries a known state',
    list.filter((row) => !TK_STATES.includes(row.state)).map((row) => row.key), []);
  eq('#524 every key in the list is unique',
    list.map((row) => row.key).filter((key, i, keys) => keys.indexOf(key) !== i), []);
  eq('#524 every pair the list marks tested has a comparison test',
    list.filter((row) => TK_TESTED_STATES.includes(row.state) && !TK_PAIRS[row.key]).map((row) => row.key), []);
  eq('#524 every comparison test has a pair the list marks tested',
    Object.keys(TK_PAIRS).filter((key) => !list.some((row) => row.key === key && TK_TESTED_STATES.includes(row.state))), []);
  eq('#524 every pair the list marks different links an issue or states what forces it',
    list.filter((row) => row.state === 'different' && !/#\d+|^Forced: \S/.test(row.note)).map((row) => row.key), []);
  eq('#524 every pair the list marks not yet tested or no pair carries a note',
    list.filter((row) => ['not yet tested', 'no pair'].includes(row.state) && !row.note).map((row) => row.key), []);
})();

// Every row joins the dataset on both kinds, so a header row outside every
// row group and a total row in a row group of its own give the native
// result. The pair list holds both pairs as same, and the test below then
// finds no difference under either settings object.
(function tablekinds_theEveryRowPairsAreSame() {
  const list = tkReadPairList() || [];
  eq('every row: the pair list holds the column-header and footer-group pairs as same',
    ['column-header', 'footer-group'].map((key) => (list.find((row) => row.key === key) || {}).state),
    ['same', 'same']);
})();

(function tablekinds_eachPairMatchesItsRecordedState() {
  const list = tkReadPairList() || [];
  for (const row of list) {
    const pair = TK_PAIRS[row.key];
    if (!pair || !TK_TESTED_STATES.includes(row.state)) continue;
    const differences = [];
    for (const settings of TK_SETTINGS) {
      const native = tkRead('native', pair, settings.opts);
      const grid = tkRead('grid', pair, settings.opts);
      eq(`#524 ${row.key} under ${settings.name}: the native table is a data table, so the comparison is not vacuous`,
        native.found, true);
      differences.push(...tkCompare(native, grid).map((line) => `${settings.name}: ${line}`));
    }
    if (row.state === 'same') {
      eq(`#524 ${row.key}: the native table and the grid give the same result`, differences, []);
    } else {
      eq(`#524 ${row.key}: the recorded difference still shows; a fix updates the list to same`,
        differences.length > 0, true);
    }
  }
})();

// #527: a table inside a cell is a table of its own on both kinds. The
// comparison above passes when both kinds find the same number of tables,
// so this case pins the number: the outer table and the inner table.
(function tablekinds_aTableInsideACellIsTwoTablesOnBothKinds() {
  const row = (tkReadPairList() || []).find((entry) => entry.key === 'nested-table');
  eq('#527 the pair list holds the nested-table pair as same', row && row.state, 'same');
  for (const settings of TK_SETTINGS) {
    const pair = TK_PAIRS['nested-table'];
    eq(`#527 under ${settings.name}: the native page holds two data tables`,
      tkRead('native', pair, settings.opts).tables.length, 2);
    eq(`#527 under ${settings.name}: the grid page holds two data tables`,
      tkRead('grid', pair, settings.opts).tables.length, 2);
  }
})();

// The comparison passes when both kinds find the same number of tables, so
// this case pins the number: the outer table alone.
(function tablekinds_aStackedTableIsOneTableOnBothKinds() {
  for (const kind of RW_KINDS) {
    eq(`a stacked table of four inner tables is one data table: ${kind}`,
      tkRead(kind, TK_PAIRS['stacked-table'], DR_DEFAULTS).tables.length, 1);
  }
})();

// The data test gives the same result on both kinds: a table whose only
// number sits after words is a data table, and a table whose only digits
// form a phone number is not.
(function tablekinds_theDataTestReadsTheSameCellsOnBothKinds() {
  const cases = [
    { name: 'a number after words', value: 'I am 68.5 years old', found: true },
    { name: 'a phone number alone', value: '416-555-1234', found: false },
    { name: 'a date alone', value: 'Nov 3, 2026', found: true },
    { name: 'a month-day alone', value: 'Nov 3', found: false },
    { name: 'a pure number', value: '1,234', found: true },
  ];
  for (const { name, value, found } of cases) {
    const pair = { sections: [{ part: 'body', rows: [['Name', 'Note'], ['Tami', value]], grouped: true }] };
    eq(`data test, ${name}: the native table ${found ? 'passes' : 'fails'}`,
      tkRead('native', pair, DR_DEFAULTS).found, found);
    eq(`data test, ${name}: the grid ${found ? 'passes' : 'fails'}`,
      tkRead('grid', pair, DR_DEFAULTS).found, found);
  }
})();

// The data test reads each cell through the rounding pass's per-cell read,
// so a table passes only when a cell in it rounds. A number inside a link
// inside words, a number split across text pieces, a column of ambiguous
// dates with no day above 12, and a column of ambiguous dates with a day above
// 12 in each position each round nowhere, so each table
// fails. A cell with a number in each piece, a linked number beside a plain number, and an
// ambiguous date whose column holds a day above 12 in one position only each
// round, so each table
// passes. Each case runs on both kinds.
(function tablekinds_theDataTestCountsOnlyACellThatRounds() {
  const cases = [
    { name: 'a number inside a link inside words', rows: [['Tami', ['see ', { tag: 'a', text: 'page 42' }]]], found: false },
    { name: 'a number split as "1" and a bold "23"', rows: [['Tami', ['1', { tag: 'b', text: '23' }]]], found: false },
    { name: 'a number split as "4." and "91"', rows: [['Tami', ['4.', { tag: 'span', text: '91' }]]], found: false },
    { name: 'a column holding only "03/04/2020"', rows: [['Tami', '03/04/2020']], found: false },
    { name: 'a cell with a number in each piece', rows: [['Tami', ['1250', ' ', '1260']]], found: true },
    { name: 'a linked number beside a plain number', rows: [['Tami', [{ tag: 'a', text: 'Order 12' }, ' holds 340 units']]], found: true },
    { name: '"03/04/2020" above "15/03/2024"', rows: [['Tami', '03/04/2020'], ['Oren', '15/03/2024']], found: true },
    { name: '"03/04/2020" above "03/15/2024"', rows: [['Tami', '03/04/2020'], ['Oren', '03/15/2024']], found: true },
    { name: '"03/04/2020", "15/03/2024", and "03/15/2024" in one column',
      rows: [['Tami', '03/04/2020'], ['Oren', '15/03/2024'], ['Lia', '03/15/2024']], found: false },
  ];
  for (const { name, rows, found } of cases) {
    const pair = { sections: [{ part: 'body', rows: [['Name', 'Note']].concat(rows), grouped: true }] };
    eq(`data test, ${name}: the native table ${found ? 'passes' : 'fails'}`,
      tkRead('native', pair, DR_DEFAULTS).found, found);
    eq(`data test, ${name}: the grid ${found ? 'passes' : 'fails'}`,
      tkRead('grid', pair, DR_DEFAULTS).found, found);
  }
})();

// A table hidden from screen readers or drawn off-screen registers on neither
// kind. The pair above draws the table on the page, so its comparison is not
// vacuous; this case draws each artifact form, and each form that stays on
// the page, once as a native table and once as a grid.
(function tablekinds_anAccessibilityArtifactIsSkippedOnBothKinds() {
  const row = (tkReadPairList() || []).find((entry) => entry.key === 'accessibility-artifact');
  eq('the pair list holds the accessibility-artifact pair as same', row && row.state, 'same');
  const base = TK_PAIRS['accessibility-artifact'];
  for (const form of AF_ARTIFACT_FORMS) {
    const pair = Object.assign({}, base, { place: form.place });
    eq(`accessibility artifact, ${form.name}: the native table registers nothing`,
      tkRead('native', pair, DR_DEFAULTS).found, false);
    eq(`accessibility artifact, ${form.name}: the grid registers nothing`,
      tkRead('grid', pair, DR_DEFAULTS).found, false);
  }
  for (const form of AF_VISIBLE_FORMS) {
    const pair = Object.assign({}, base, { place: form.place });
    const native = tkRead('native', pair, DR_DEFAULTS);
    eq(`accessibility artifact, ${form.name}: the native table registers`, native.found, true);
    eq(`accessibility artifact, ${form.name}: the grid gives the native result`,
      tkCompare(native, tkRead('grid', pair, DR_DEFAULTS)), []);
  }
})();

// A named-month date written with hyphens reads as a date on both kinds, so
// its year never rounds as a number: the cell becomes its year.
(function tablekinds_aHyphenatedNamedMonthDateReadsTheSameOnBothKinds() {
  const pair = { sections: [{ part: 'body', rows: [['Name', 'Sent'], ['Tami', '8-Dec-2026 9:00:00 AM'], ['Oren', '1,234']], grouped: true }] };
  const native = tkRead('native', pair, DR_DEFAULTS);
  eq('hyphenated date: the native table is a data table', native.found, true);
  eq('hyphenated date: the native table writes the year and keeps the time',
    native.tables[0].find((cell) => cell.at === '1:1').text, '2026 9:00:00 AM');
  eq('hyphenated date: the grid gives the native result', tkCompare(native, tkRead('grid', pair, DR_DEFAULTS)), []);
})();

// A cell that holds its value twice, once in a text piece the browser does
// not show and once in one it shows, rounds on screen in either order, and
// the hidden piece keeps its text. Each cell's text below joins its pieces in
// page order, the hidden piece included.
(function tablekinds_aHiddenCopyOfAValueKeepsItsTextOnBothKinds() {
  const hidden = (text) => ({ tag: 'span', text, hidden: true });
  const shown = (text) => ({ tag: 'span', text });
  const cases = [
    { name: 'a value alone', pieces: '$109.00', text: '$100' },
    { name: 'a hidden copy before the shown value', pieces: [hidden('$21.93'), shown('$21.93')], text: '$21.93$20' },
    { name: 'a hidden copy after the shown value', pieces: [shown('$21.93'), hidden('$21.93')], text: '$20$21.93' },
    { name: 'a hidden other value before the shown value', pieces: [hidden('$4.56'), shown('$21.93')], text: '$4.56$20' },
  ];
  const pair = { sections: [{ part: 'body', grouped: true,
    rows: [['Item', 'Price']].concat(cases.map((c) => [c.name, c.pieces])) }] };
  const native = tkRead('native', pair, DR_DEFAULTS);
  eq('hidden copy: the native table is a data table', native.found, true);
  for (const [r, c] of cases.entries()) {
    eq(`hidden copy, ${c.name}: the native table shows the rounded value and keeps the hidden text`,
      native.tables[0].find((cell) => cell.at === `${r + 1}:1`).text, c.text);
  }
  eq('hidden copy: the grid gives the native result', tkCompare(native, tkRead('grid', pair, DR_DEFAULTS)), []);
})();

// A cell whose value only a hidden text piece holds takes no patch, so it
// carries no marker class and no hover text. The shown piece holds the value
// in lower case and the cell's rendered text shows it in upper case, as under
// a CSS text transform; the hidden piece holds the upper-case copy.
(function tablekinds_aValueOnlyAHiddenPieceHoldsTakesNoPatchOnBothKinds() {
  for (const kind of ['native', 'grid']) {
    withRewritePage(() => {
      const { table } = rwDrawTable(kind, [{ part: 'body', grouped: true, rows: [
        ['Item', 'Price'], ['Shipping', '$109.00'],
        ['Duty', [{ tag: 'span', text: 'USD 21.93', hidden: true }, { tag: 'span', text: 'usd 21.93' }]],
      ] }], { gridRole: 'table' });
      const handle = scannedHandles(rwEl('div', {}, [table]), { styleProbe: inlineStyleProbe })
        .filter((el) => isDataTable(el))[0];
      const duty = makeAdapter(handle).getRows()[2].getCells()[1].el;
      Object.defineProperty(duty, 'innerText', { get: () => 'USD 21.93' });
      try {
        roundTableUnder(handle, DR_DEFAULTS);
        eq(`hidden only, ${kind}: the cell keeps its text`, duty.textContent, 'USD 21.93usd 21.93');
        eq(`hidden only, ${kind}: the cell carries no marker class and no hover text`,
          [duty.classList.contains('dr-ext-rounded'), duty.title], [false, '']);
      } finally {
        resetTable(handle);
        forgetRegisteredTable(handle);
      }
    });
  }
})();

// A minimized synthetic copy of a checkout summary: the shipping price in one
// text piece, a tax price held twice with its hidden copy first, and a total
// drawn one character per element. The shipping and tax prices round on
// screen, and the total is a split value, so it stays as written.
(function tablekinds_aCheckoutSummaryRoundsItsPricesAndKeepsItsDrawnTotal() {
  const total = '$130.93'.split('').map((ch) => ({ tag: 'span', text: ch }));
  const pair = { sections: [{ part: 'body', grouped: true, rows: [
    ['Item', 'Price'], ['Shipping', '$109.00'],
    ['Tax', [{ tag: 'span', text: '$21.93', hidden: true }, { tag: 'span', text: '$21.93' }]],
    ['Total', total],
  ] }] };
  const native = tkRead('native', pair, DR_DEFAULTS);
  eq('checkout summary: the native table shows each price as expected',
    native.tables[0].filter((cell) => cell.at !== '0:1' && cell.at.endsWith(':1')).map((cell) => cell.text),
    ['$100', '$21.93$20', '$130.93']);
  eq('checkout summary: the grid gives the native result', tkCompare(native, tkRead('grid', pair, DR_DEFAULTS)), []);
})();

// The lens choice: each worked dataset, drawn once as a native table and once
// as a grid, simplifies at its starting lens on a table pillbox press under
// the shipped defaults, and both kinds give the same result.
(function tablekinds_aPressSimplifiesEachWorkedDatasetAtTheStartingLens() {
  for (const { name, lens, values, texts } of LC_WORKED_DATASETS) {
    const native = lcPressRead('native', values);
    const grid = lcPressRead('grid', values);
    eq(`lens choice, ${name}: the native table holds the starting lens ${lens} after a press`, native.lens, [lens, lens]);
    eq(`lens choice, ${name}: the native table shows each value at the starting lens ${lens}`, native.texts, texts);
    eq(`lens choice, ${name}: the grid holds the starting lens ${lens} after a press`, grid.lens, [lens, lens]);
    eq(`lens choice, ${name}: the native table and the grid give the same result`,
      tkCompare(native.reading, grid.reading), []);
  }
})();
