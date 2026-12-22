// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The capture state and the log row format (lib/dr-capture, lib/dr-log).

// --- capture: the displayed-text read and the plain-original-text read ---
//
// The capture records what the screen shows AND what each cell held before.
// Two reads serve it. (1) The cell object's getDisplayedText() reads the live
// rendered text, never the originals port. On a rounded cell of either table
// kind, getText() returns the ORIGINAL (see getText in makeCellObj), so a
// capture reading getText() would record the original in place of what the
// screen shows. (2) The registry stores a cell's original as one
// record shape ({ value, pieces, pageTitle }); DR_MODEL.getTableOriginalText()
// returns its value field, or undefined when nothing is stored.

(function captureDisplayedTextRead() {
  // Native cell: the displayed text is the live text, the same read getText()
  // makes on a cell with no record.
  const nativeCellEl = { tagName: 'TD', innerText: '1,234', textContent: '1,234' };
  const nativeStub = {
    rows: [{ parentElement: { tagName: 'TBODY' }, cells: [nativeCellEl] }],
  };
  const nativeCell = new NativeTableAdapter(nativeStub).getRows()[0].getCells()[0];
  eq('capture-reads: a native cell\'s displayed text is its live text',
    typeof nativeCell.getDisplayedText === 'function'
      ? nativeCell.getDisplayedText() : null,
    '1,234');

  const makePort = () => {
    const m = new Map();
    return { has: (k) => m.has(k), get: (k) => m.get(k), set: (k, v) => m.set(k, v) };
  };
  const makeGridCellEl = (text) => ({
    nodeType: 1,
    childNodes: [{ nodeType: 3, nodeValue: text }],
    classList: { add() {}, contains() { return false; } },
    // Like the DOM: textContent derives from the child nodes, so a
    // patch through nodeValue shows up in the whole-cell read.
    get textContent() { return this.childNodes[0].nodeValue; },
  });
  const adapter = new GridAdapter({}, { originalsPort: makePort() });

  // Grid cell, unrounded: the displayed text equals the classified text.
  const fresh = makeCellObj(makeGridCellEl('98,765'), adapter.originalsPort);
  eq('capture-reads: an unrounded grid cell\'s displayed text equals its classified text',
    typeof fresh.getDisplayedText === 'function'
      ? { displayed: fresh.getDisplayedText(), classified: fresh.getText() } : null,
    { displayed: '98,765', classified: '98,765' });

  // Grid cell, rounded: the classified text is the original, read through the
  // port; the displayed text is what the screen shows now.
  const rounded = makeCellObj(makeGridCellEl('98,765'), adapter.originalsPort);
  rounded.applyPatches([{ index: 0, numStr: '98,765', newNum: '99,000' }], { value: rounded.getText() });
  eq('capture-reads: a rounded grid cell keeps classified text = original, displayed text = live',
    typeof rounded.getDisplayedText === 'function'
      ? { classified: rounded.getText(), displayed: rounded.getDisplayedText() } : null,
    { classified: '98,765', displayed: '99,000' });
})();

// A grid cell that builds its text from several pieces — a number and a
// format mark in separate text pieces — displays all of them. The
// displayed-text read returns the cell's whole text, matching the native read:
// "1,234<span>%</span>" must not record the text "%".
(function captureDisplayedTextReadsWholeCell() {
  const makePort = () => {
    const m = new Map();
    return { has: (k) => m.has(k), get: (k) => m.get(k), set: (k, v) => m.set(k, v) };
  };
  const adapter = new GridAdapter({}, { originalsPort: makePort() });
  const textNode = (text) => ({ nodeType: 3, nodeValue: text });
  const span = (text) => ({ nodeType: 1, childNodes: [textNode(text)] });
  const makePiecedCellEl = (children, wholeText) => ({
    nodeType: 1,
    childNodes: children,
    classList: { add() {}, contains() { return false; } },
    textContent: wholeText,
  });

  const numberThenMark = makeCellObj(
    makePiecedCellEl([textNode('1,234'), span('%')], '1,234%'), adapter.originalsPort);
  eq('capture-reads: a grid cell of number-then-format-mark pieces displays the whole text',
    numberThenMark.getDisplayedText(), '1,234%');

  const markThenNumber = makeCellObj(
    makePiecedCellEl([span('$'), textNode('1,234')], '$1,234'), adapter.originalsPort);
  eq('capture-reads: a grid cell of format-mark-then-number pieces displays the whole text',
    markThenNumber.getDisplayedText(), '$1,234');
})();

(function capturePlainOriginalTextRead() {
  const has = typeof DR_MODEL.getTableOriginalText === 'function';
  const table = {};
  const gridCell = {};
  const nativeCell = {};
  DR_MODEL.setTableOriginal(table, gridCell,
    { value: '98,765', pieces: [{ text: '98,765', written: '100,000' }] });
  DR_MODEL.setTableOriginal(table, nativeCell,
    { value: '1,234', pieces: [{ text: '1,234', written: '1,000' }] });
  eq('capture-reads: a grid original (record) reads back as its value field',
    has ? DR_MODEL.getTableOriginalText(table, gridCell) : null, '98,765');
  eq('capture-reads: a native original (record) reads back as its value field',
    has ? DR_MODEL.getTableOriginalText(table, nativeCell) : null, '1,234');
  eq('capture-reads: a cell with no stored original reads back undefined',
    has ? DR_MODEL.getTableOriginalText(table, {}) : null, undefined);
  DR_MODEL.unregisterTable(table);
})();

// --- content.js: the capture state holds the page's address and the subject ---

(function contentScriptCaptureState() {
  const noSubject = readCaptureState(null);
  eq('capture state: with no subject, the content script\'s capture state holds the page, a null subject, the error state, and the log buffer',
    [Object.keys(noSubject).sort(), Object.keys(noSubject.page).sort(), noSubject.subject],
    [['errorState', 'log', 'page', 'subject'], ['url', 'viewport'], null]);

  const table = makeTablePillboxTestTable([
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  DR_MODEL.registerTable(table);
  try {
    const mine = readCaptureState(table).subject;
    eq('capture state: the content script passes its placement read, so the subject holds its placement record',
      mine.placement && mine.placement.tableBox.top, 100);
    eq('capture state: a native table as the subject serializes with its kind and its cells',
      { kind: mine.kind, cellTexts: mine.cells.map((c) => c.text) },
      { kind: 'native', cellTexts: ['8,584,629', '286'] });
  } finally {
    DR_MODEL.unregisterTable(table);
  }
})();

// --- The capture state counts columns by grid column ---

(function theCaptureStateCountsColumnsByGridColumn() {
  // Every row holds a merge, so no row's cell count reaches the table's
  // column count: counting the widest row answers 2 where the table is 3
  // columns. A merged cell alone reaches the third column.
  const table = makeMockTable([
    [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Quarters', colSpan: 2 }],
    [{ tag: 'td', text: 'West', rowSpan: 2 }, { tag: 'td', text: '1,234', colSpan: 2 }],
    [{ tag: 'td', text: '3,210', colSpan: 2 }],
  ]);
  DR_MODEL.registerTable(table);
  try {
    const record = collectCaptureState(table, { adapterFor: registryAdapter }).subject;
    eq('capture-state: a table whose every row holds a merged cell records columnCount 3',
      record.columnCount, 3);
    eq('capture-state: the capture state records each cell at its grid column',
      record.cells.map((cell) => [cell.row, cell.col]), [[0, 0], [0, 1], [1, 0], [1, 1], [2, 1]]);
  } finally {
    DR_MODEL.unregisterTable(table);
  }
})();

// --- The capture state records a patched grid cell's original ---

(function gridPatch_captureCarriesTheRecordValue() {
  const { grid } = makePatchGrid();
  const [a] = grid.cellEls;
  try {
    roundTable(grid.wrapperEl, PATCH_GRID_OPTS);
    const tableRec = collectCaptureState(grid.wrapperEl, { adapterFor: registryAdapter }).subject;
    const cellRec = tableRec.cells.find((cell) => cell.row === 0 && cell.col === 0);
    eq('grid patch capture: a patched grid cell carries its original text',
      cellRec.original, ' 8,584,629 ');
  } finally {
    DR_MODEL.unregisterTable(grid.wrapperEl);
  }
})();

// The grid cell's write: it returns how many patches landed, and records the
// cell on a landed patch. The no-piece case sits in rounding-pass-tests.js,
// under "A grid cell's write returns its landed count".
(function gridPatch_applyPatchesReturnsAndRecords() {
  const makePort = () => {
    const m = new Map();
    return { has: (k) => m.has(k), get: (k) => m.get(k), set: (k, v) => m.set(k, v) };
  };
  const port = makePort();
  const adapter = new GridAdapter({}, { originalsPort: port });
  if (typeof makeCellObj(makeElementNode('', []), adapter.originalsPort).applyPatches !== 'function') {
    eq('grid patch write: the grid cell object exposes applyPatches', false, true);
    return;
  }

  const el = makeGridCellWithTextNode('A 100 B 200');
  const cellObj = makeCellObj(el, adapter.originalsPort);
  eq('grid patch write: the write returns its landed count',
    cellObj.applyPatches([
      { index: 2, numStr: '100', newNum: '90' },
      { index: 8, numStr: '999', newNum: '1,000' },
    ], { value: cellObj.getText() }), 1);
  eq('grid patch write: the landed patch changes its piece',
    el.childNodes[0].nodeValue, 'A 90 B 200');
  eq('grid patch write: the first landed write stores the record',
    port.get(el),
    { value: 'A 100 B 200', pieces: [{ text: 'A 100 B 200', written: 'A 90 B 200' }], pageTitle: '' });

  // A later write counts its patches in the join of the stored originals,
  // keeps each piece's original, and records each piece's new written text.
  // A piece the later write leaves at its original goes back to it.
  const twoEl = makeElementNode('', [makeTextNode('100'), makeTextNode(' 200')]);
  const two = makeCellObj(twoEl, adapter.originalsPort);
  two.applyPatches([{ index: 0, numStr: '100', newNum: '90' }], { value: two.getText() });
  two.applyPatches([{ index: 4, numStr: '200', newNum: '250' }], { value: two.getText() });
  eq('grid patch write: a later write records each piece\'s original and its new written text',
    port.get(twoEl).pieces, [{ text: '100', written: '100' }, { text: ' 200', written: ' 250' }]);
  eq('grid patch write: the later write gives each piece its target text',
    twoEl.childNodes.map((node) => node.nodeValue), ['100', ' 250']);
})();

// --- The capture state holds the subject's kind, settings, counts, and cells ---
//
// These tests drive collectCaptureState() with stand-in dependencies and no
// DOM. A cell carrying the marker class with no stored original serializes
// as original: null; the comment beside the wearsMarker field in
// lib/dr-capture/state.js holds the rule.

(function captureStateSerializer() {
  // Table A: native, simplified: a header row, a data row of two cells, and a
  // row marked outside.
  const a1 = makeCaptureCellEl(true);
  const tableA = {
    _rows: [
      { cells: [{ el: makeCaptureCellEl(false), isHeaderCell: true, text: 'Amount' }] },
      { cells: [
        { el: a1, text: '99,000', original: '98,765' },
        { el: makeCaptureCellEl(false), text: 'n/a' },
      ] },
      { isOutside: true, cells: [{ el: makeCaptureCellEl(false), text: 'Total' }] },
    ],
  };
  // Table B: grid, not simplified.
  const tableB = {
    _isGrid: true,
    _rows: [{ cells: [{ el: makeCaptureCellEl(false), text: '42' }] }],
  };

  const originals = new Map([[a1, '98,765']]);
  const tableSettings = new Map([[tableA, { offsetTop: -1, enabled: true }]]);
  const maxMags = new Map([[tableB, 4]]);
  const deps = { model: makeCaptureModel({ originals, tableSettings, maxMags }), adapterFor: captureAdapterFor };

  const state = collectCaptureState(tableA, deps);
  const recB = collectCaptureState(tableB, deps).subject;

  eq('capture-state: the state holds the subject, the error state, and the log buffer alone',
    Object.keys(state).sort(), ['errorState', 'log', 'subject']);
  eq('capture-state: a subject with no settings of its own carries the shipped defaults',
    recB.settings, Object.assign({}, DR_DEFAULTS));

  const recA = state.subject;
  eq('capture-state: a simplified native table of three rows and two columns serializes as kind native with its own settings and counts 3 and 2',
    {
      kind: recA.kind,
      settings: recA.settings, maxMagnitude: recA.maxMagnitude,
      rowCount: recA.rowCount, columnCount: recA.columnCount,
    },
    {
      kind: 'native',
      settings: { offsetTop: -1, enabled: true }, maxMagnitude: null,
      rowCount: 3, columnCount: 2,
    });
  eq('capture-state: a header cell serializes with role th',
    recA.cells[0],
    { row: 0, col: 0, role: 'th', text: 'Amount', original: null, wearsMarker: false });
  eq('capture-state: a simplified cell carries displayed text and its original',
    recA.cells[1],
    { row: 1, col: 0, role: 'td', text: '99,000', original: '98,765', wearsMarker: true });
  eq('capture-state: a cell with no stored original serializes original: null',
    recA.cells[2].original, null);
  // The fake adapter marks the third row outside, the way the grid adapter
  // marks a row outside every row group. The cell record carries no outside
  // field: every row joins the dataset, so the capture holds nothing to tell.
  eq('capture-state: a cell of a row the adapter marks outside serializes like any other cell',
    recA.cells[3], { row: 2, col: 0, role: 'td', text: 'Total', original: null, wearsMarker: false });
  eq('capture-state: no cell record carries an outside field',
    recA.cells.filter((cell) => Object.prototype.hasOwnProperty.call(cell, 'isOutside')).length, 0);

  eq('capture-state: a grid serializes as kind grid with its frozen max magnitude',
    { kind: recB.kind, maxMagnitude: recB.maxMagnitude }, { kind: 'grid', maxMagnitude: 4 });

  eq('capture-state: with no subject, the state holds a null subject',
    collectCaptureState(null, deps).subject, null);

  let errState = null;
  const errorsBefore = DR_MODEL.getErrorState().count;
  const cellReadRows = logRowsDuring(() => {
    errState = collectCaptureState({}, {
      model: makeCaptureModel(),
      adapterFor: () => ({ getKind: () => 'native', getRows: () => { throw new Error('hostile read'); } }),
    });
  });
  const CELL_READ_ROW = 'Dynamic Rounding: error · step: capture cells · error: Error';
  eq('capture-state: a subject whose cell read throws serializes as a record of kind unknown with no cells and no counts',
    errState.subject,
    { kind: 'unknown', settings: null, maxMagnitude: null, rowCount: null, columnCount: null, cells: [], cellsCut: null, metricsRecord: null, placement: null });
  const lastRow = DR_LOG.copyBuffer().rows.slice(-1)[0];
  eq('capture-state: a subject whose cell read throws writes one quiet warn row holding the step and the error type',
    [cellReadRows, lastRow.level, lastRow.quiet, typeof lastRow.stack],
    [[CELL_READ_ROW], 'warn', true, 'string']);
  eq('capture-state: a subject whose cell read throws leaves the error state\'s count unchanged',
    DR_MODEL.getErrorState().count - errorsBefore, 0);
  eq('capture-state: a subject whose cell read throws has the cell read\'s warn row as the last row of the state\'s log buffer copy',
    errState.log.rows.slice(-1)[0].text, CELL_READ_ROW);
})();

// The comment on CAPTURE_CELL_CAP in lib/dr-capture/state.js holds the reason
// for the cap.
(function captureStateReadsCellTextsUpToTheCap() {
  const subjectOf = (rowWidths) => {
    const reads = { texts: 0, rows: 0 };
    const table = { _rows: rowWidths.map((width) => ({
      get cells() {
        reads.rows++;
        return Array.from({ length: width }, () => ({
          el: makeCaptureCellEl(false),
          get text() { reads.texts++; return '42'; },
        }));
      },
    })) };
    const record = collectCaptureState(table, { model: makeCaptureModel(), adapterFor: captureAdapterFor }).subject;
    return [record.cells.length, record.cellsCut, record.rowCount, record.columnCount, reads.texts, reads.rows];
  };
  const rowsOf = (count, width) => Array(count).fill(width);
  const CAP = CAPTURE_CELL_CAP;
  const CASES = [
    [`${CAP / 4} rows of 4 cells`, rowsOf(CAP / 4, 4), [CAP, null, CAP / 4, 4, CAP, CAP / 4]],
    [`${CAP / 4 + 1} rows of 4 cells`, rowsOf(CAP / 4 + 1, 4), [CAP, 'cell-cap', CAP / 4 + 1, 4, CAP, CAP / 4 + 1]],
    [`one row of ${CAP} cells`, [CAP], [CAP, null, 1, CAP, CAP, 1]],
    [`one row of ${CAP + 3} cells and 99 rows after it`, [CAP + 3].concat(rowsOf(99, 4)), [CAP, 'cell-cap', 100, CAP, CAP, 1]],
    [`3 rows of ${CAP / 2 - 1} cells`, rowsOf(3, CAP / 2 - 1), [CAP, 'cell-cap', 3, CAP / 2 - 1, CAP, 3]],
    [`${CAP / 4} rows of 4 cells and 10 rows of no cells`, rowsOf(CAP / 4, 4).concat(rowsOf(10, 0)), [CAP, null, CAP / 4 + 10, 4, CAP, CAP / 4 + 10]],
    ['no rows', [], [0, null, 0, 0, 0, 0]],
  ];
  for (const [label, rowWidths, expected] of CASES) {
    const [cells, cut, rowCount, columnCount, texts, rows] = expected;
    eq(`capture-state: a subject of ${label} holds ${cells} cells, cellsCut ${cut}, ${rowCount} rows, and ${columnCount} columns, after ${texts} cell texts and ${rows} rows read`,
      subjectOf(rowWidths), expected);
  }
})();

// Each cell record carries its marker class flag. The comment beside the
// wearsMarker field in lib/dr-capture/state.js holds the reason.
(function captureStateCarriesMarkerFlag() {
  const marked = makeCaptureCellEl(true);
  const unmarked = makeCaptureCellEl(false);
  const lost = makeCaptureCellEl(true);
  const table = { _rows: [{ cells: [
    { el: marked, text: '99,000', original: '98,765' },
    { el: unmarked, text: 'Amount' },
    { el: lost, text: '99,000' },
  ] }] };
  const model = makeCaptureModel({ originals: new Map([[marked, '98,765']]) });

  const cells = collectCaptureState(table, { model, adapterFor: captureAdapterFor }).subject.cells;
  const CASES = [
    ['a marked cell record carries wearsMarker true beside its original', 0, { wearsMarker: true, original: '98,765' }],
    ['an unmarked cell record carries wearsMarker false', 1, { wearsMarker: false, original: null }],
    ['a marked cell with no stored original carries wearsMarker true and original null', 2, { wearsMarker: true, original: null }],
  ];
  for (const [label, index, expected] of CASES) {
    eq(`capture-state: ${label}`,
      { wearsMarker: cells[index].wearsMarker, original: cells[index].original }, expected);
  }
})();

// --- lib/dr-capture: the capture state holds the error state ---

(function captureCarriesErrorState() {
  const errorState = {
    hasError: true, count: 1,
    rows: [{ at: '2026-09-17T16:00:00.000Z', level: 'warn', text: 'probe', stack: '    at roundTable' }],
  };
  const state = collectCaptureState(null, { model: makeCaptureModel({ errorState }) });
  eq('capture-state: the state carries the model\'s error state', state.errorState, errorState);
  eq('capture-state: the state carries a copy of the log buffer: its rows, its dropped count, and its row limit',
    state.log, DR_LOG.copyBuffer());
})();

// --- lib/dr-log: the row format ---
//
// Every row reads "Dynamic Rounding: <event> · <label>: <value> · …". One
// function in the log module joins the parts, so the prefix and the
// separator sit in one place for the page, the sidebar, and the service
// worker.
(function logRowFormat() {
  if (typeof DR_LOG.formatRow !== 'function' || typeof DR_LOG.errorType !== 'function') {
    eq('log format: the log module exposes formatRow and errorType',
      [typeof DR_LOG.formatRow, typeof DR_LOG.errorType], ['function', 'function']);
    return;
  }
  eq('log format: an event with no labels is the prefix and the event',
    DR_LOG.formatRow('activate'), 'Dynamic Rounding: activate');
  eq('log format: a number value carries thousands separators',
    DR_LOG.formatRow('above cell cap', { cells: 10010 }),
    'Dynamic Rounding: above cell cap · cells: 10,010');
  eq('log format: a label with nothing to report is left out',
    DR_LOG.formatRow('settings change', { 'on/off': 'off', 'left as written': null }),
    'Dynamic Rounding: settings change · on/off: off');
  eq('log format: errorType holds the type name of an Error and null for any other thrown value',
    [DR_LOG.errorType(new TypeError('x')), DR_LOG.errorType('boom'), DR_LOG.errorType(undefined)],
    ['TypeError', null, null]);
})();

// --- The capture state holds the subject's placement record ---

(function captureState_subjectPlacementRecord() {
  const makeTable = (isGrid) => ({ _isGrid: isGrid, _rows: [{ cells: [{ el: makeCaptureCellEl(false), text: '42' }] }] });
  const deps = { model: makeCaptureModel(), adapterFor: captureAdapterFor };

  // A subject of each table kind, each with a box inside the page body, so
  // the view's own placement read runs on it.
  const body = { parentElement: null };
  const boxOf = (top) => () => ({ top, left: 10, right: 410, bottom: top + 100, width: 400, height: 100 });
  const origBody = global.document.body;
  global.document.body = body;
  try {
    for (const [kind, isGrid, top] of [['native table', false, 50], ['grid', true, 300]]) {
      const table = Object.assign(makeTable(isGrid), { parentElement: body, getBoundingClientRect: boxOf(top) });
      const placement = collectCaptureState(table, Object.assign({ placementFor: readTablePillboxPlacement }, deps)).subject.placement;
      eq(`capture-state: a ${kind} as the subject holds a placement record with every field, and its own box`,
        [placement && Object.keys(placement), placement && placement.tableBox.top],
        [['shown', 'hiddenReason', 'spot', 'lastSpot', 'drawnBox', 'tableBox', 'chain', 'chainCut'], top]);
    }
  } finally {
    global.document.body = origBody;
  }
  eq('capture-state: with no placement read passed in, the subject records no placement',
    collectCaptureState(makeTable(false), deps).subject.placement, null);

  let thrown;
  const errorsBeforePlacement = DR_MODEL.getErrorState().count;
  const rows = logRowsDuring(() => {
    thrown = collectCaptureState(makeTable(false),
      Object.assign({ placementFor: () => { throw new TypeError('no box'); } }, deps)).subject;
  });
  eq('capture-state: a subject whose placement read throws holds a null placement record and keeps its cells',
    [thrown.placement, thrown.cells.length, thrown.kind], [null, 1, 'native']);
  const placementRow = DR_LOG.copyBuffer().rows.slice(-1)[0];
  eq('capture-state: a subject whose placement read throws writes one quiet warn row holding the step and the error type',
    [rows, placementRow.level, placementRow.quiet],
    [['Dynamic Rounding: error · step: placement record · error: TypeError'], 'warn', true]);
  eq('capture-state: a subject whose placement read throws leaves the error state\'s count unchanged',
    DR_MODEL.getErrorState().count - errorsBeforePlacement, 0);

  const broken = collectCaptureState({}, {
    model: makeCaptureModel(),
    adapterFor: () => { throw new Error('cell read failed'); },
    placementFor: () => ({ shown: true }),
  }).subject;
  eq('capture-state: a subject whose cell read throws keeps its placement record',
    [broken.kind, broken.placement], ['unknown', { shown: true }]);
})();

// --- The capture state holds the subject's metrics record ---

(function captureState_subjectMetricsRecord() {
  const table = { _rows: [{ cells: [{ el: makeCaptureCellEl(false), text: '42' }] }] };
  const deps = { model: makeCaptureModel(), adapterFor: captureAdapterFor };
  const metrics = {
    roundingError: 0.1,
    distinctValues: { original: 2, simplified: 2 },
    significantDigits: { original: 1, simplified: 1 },
  };
  eq('capture-state: with no metrics read passed in, the subject records no metrics record',
    collectCaptureState(table, deps).subject.metricsRecord, null);
  eq('capture-state: the subject carries the metrics read\'s record',
    collectCaptureState(table, Object.assign({ metricsFor: () => metrics }, deps)).subject.metricsRecord, metrics);

  const errorsBefore = DR_MODEL.getErrorState().count;
  let thrown;
  const rows = logRowsDuring(() => {
    thrown = collectCaptureState(table,
      Object.assign({ metricsFor: () => { throw new TypeError('no dataset'); } }, deps)).subject;
  });
  eq('capture-state: a subject whose metrics read throws holds a null metrics record and keeps its cells',
    [thrown.metricsRecord, thrown.cells.length, thrown.kind], [null, 1, 'native']);
  eq('capture-state: a subject whose metrics read throws writes one quiet warn row holding the step and the error type',
    rows, ['Dynamic Rounding: error · step: capture metrics record · error: TypeError']);
  eq('capture-state: a subject whose metrics read throws leaves the error state\'s count unchanged',
    DR_MODEL.getErrorState().count - errorsBefore, 0);
})();

// --- The page entry holds the window's size and scroll offset ---

(function captureState_pageHoldsTheWindow() {
  const saved = ['innerWidth', 'innerHeight', 'scrollX', 'scrollY'].map((k) => global.window[k]);
  Object.assign(global.window, { innerWidth: 1280, innerHeight: 720, scrollX: 15, scrollY: 2400 });
  try {
    eq('capture state: the page entry holds the window\'s size and scroll offset',
      readCaptureState(null).page.viewport,
      { width: 1280, height: 720, scrollX: 15, scrollY: 2400 });
  } finally {
    ['innerWidth', 'innerHeight', 'scrollX', 'scrollY'].forEach((k, i) => { global.window[k] = saved[i]; });
  }
})();
