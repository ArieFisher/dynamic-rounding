// The capture state, the log buffer, and the toast (lib/dr-capture, lib/dr-log, toast-view.js).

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

// --- content.js: the capture state holds the page's address and the registry ---

// The shared DR_MODEL holds stand-in tables from earlier sections that draw
// no box, so their placement read throws and writes a warn row. The tests
// that count rows over the whole registry pass this placement read instead.
const NO_PLACEMENT = { placementFor: () => null };

(function contentScriptCaptureState() {
  // The shared DR_MODEL still holds stub tables registered by earlier test
  // sections (the suite never unregisters them), so these assertions hold no
  // absolute table count.
  const state = readCaptureState(NO_PLACEMENT);
  eq('capture state: the content script\'s capture state holds the page, the tables, and the error state',
    [Object.keys(state).sort(), Object.keys(state.page).sort(), Array.isArray(state.tables)],
    [['errorState', 'page', 'tables'], ['url', 'viewport'], true]);

  const table = makeTablePillboxTestTable([
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  DR_MODEL.registerTable(table);
  try {
    // The content script's own placement read runs here; the stand-in
    // tables from earlier sections leave warn rows, which this test reads
    // past.
    const mine = readCaptureState().tables[DR_MODEL.getRegisteredTables().indexOf(table)];
    eq('capture state: the content script passes its placement read, so a registered table holds its placement record',
      mine.placement && mine.placement.tableBox.top, 100);
    eq('capture state: a registered native table serializes with its kind and its cells',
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
  // columns.
  const table = makeMockTable([
    [{ tag: 'th', text: 'Quarters', colSpan: 2 }, { tag: 'th', text: 'Year' }],
    [{ tag: 'td', text: 'West', rowSpan: 2 }, { tag: 'td', text: '1,234', colSpan: 2 }],
    [{ tag: 'td', text: '3,210', colSpan: 2 }],
  ]);
  DR_MODEL.registerTable(table);
  try {
    const state = collectCaptureState({ model: DR_MODEL, adapterFor: (t) => makeAdapter(t) });
    const record = state.tables[DR_MODEL.getRegisteredTables().indexOf(table)];
    eq('#330: a table whose every row holds a merged cell records columnCount 3',
      record.columnCount, 3);
    eq('#330: the capture state records each cell at its grid column',
      record.cells.filter((cell) => cell.row === 0).map((cell) => cell.col), [0, 2]);
  } finally {
    DR_MODEL.unregisterTable(table);
  }
})();

(function gridPatch_captureCarriesTheRecordValue() {
  const { grid } = makePatchGrid();
  const [a] = grid.cellEls;
  try {
    roundTable(grid.wrapperEl, PATCH_GRID_OPTS);
    const state = collectCaptureState({ model: DR_MODEL, adapterFor: (t) => makeAdapter(t) });
    const tableRec = state.tables[DR_MODEL.getRegisteredTables().indexOf(grid.wrapperEl)];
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

// --- lib/dr-capture: the capture state serializer ---
//
// These tests drive collectCaptureState() with stand-in dependencies and no
// DOM. A cell carrying the marker class with no stored original serializes
// as original: null; the header of lib/dr-capture/state.js holds the rule.

(function captureStateSerializer() {
  // Table A: native, simplified: a header row, a data row of two cells, and a
  // row marked outside.
  const a1 = makeCaptureCellEl(true);
  const tableA = {
    _rows: [
      { cells: [{ el: makeCaptureCellEl(false), isHeaderCell: true, text: 'Amount' }] },
      { cells: [
        { el: a1, text: '99,000' },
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
  const model = makeCaptureModel([tableA, tableB],
    { active: tableA, originals, tableSettings, maxMags });

  const state = collectCaptureState({ model, adapterFor: captureAdapterFor });

  eq('capture-state: the state holds the tables and the error state alone',
    Object.keys(state).sort(), ['errorState', 'tables']);
  eq('capture-state: a table with no settings of its own carries the shipped defaults',
    state.tables[1].settings, Object.assign({}, DR_DEFAULTS));
  eq('capture-state: every registered table is serialized', state.tables.length, 2);

  const recA = state.tables[0];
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
  eq('capture-state: a simplified cell carries displayed text AND its original',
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

  const recB = state.tables[1];
  eq('capture-state: a grid serializes as kind grid with its frozen max magnitude',
    { kind: recB.kind, maxMagnitude: recB.maxMagnitude }, { kind: 'grid', maxMagnitude: 4 });

  // Empty registry: the state holds no table.
  const emptyState = collectCaptureState({
    model: makeCaptureModel([]),
    adapterFor: captureAdapterFor,
  });
  eq('capture-state: an empty registry serializes as no tables', emptyState.tables, []);

  const throwingAdapterFor = () => ({
    isGrid: () => false,
    getRows: () => { throw new Error('hostile walk'); },
  });
  let errState = null;
  const walkRows = logRowsDuring(() => {
    errState = collectCaptureState({
      model: makeCaptureModel([{}, tableB]),
      adapterFor: (t) => (t === tableB ? captureAdapterFor(t) : throwingAdapterFor()),
    });
  });
  eq('capture-state: a table whose walk throws serializes as a record of kind unknown with no cells and no counts',
    errState.tables[0],
    { kind: 'unknown', settings: null, maxMagnitude: null, rowCount: null, columnCount: null, cells: [], placement: null });
  eq('capture-state: a table whose walk throws writes one debug row holding the step and the error type',
    [walkRows, DR_LOG.copyBuffer().rows.slice(-1)[0].level],
    [['Dynamic Rounding: error · step: capture cells · error: Error'], 'debug']);
  eq('capture-state: the tables after a throwing one still serialize in full',
    errState.tables[1].cells.length, 1);
})();

// Each cell record carries its marker class flag. The comment beside the
// wearsMarker field in lib/dr-capture/state.js holds the reason.
(function captureStateCarriesMarkerFlag() {
  const marked = makeCaptureCellEl(true);
  const unmarked = makeCaptureCellEl(false);
  const lost = makeCaptureCellEl(true);
  const table = { _rows: [{ cells: [
    { el: marked, text: '99,000' },
    { el: unmarked, text: 'Amount' },
    { el: lost, text: '99,000' },
  ] }] };
  const model = makeCaptureModel([table], { originals: new Map([[marked, '98,765']]) });

  const cells = collectCaptureState({ model, adapterFor: captureAdapterFor }).tables[0].cells;
  eq('capture-state: a marked cell record carries wearsMarker true beside its original',
    { wearsMarker: cells[0].wearsMarker, original: cells[0].original },
    { wearsMarker: true, original: '98,765' });
  eq('capture-state: an unmarked cell record carries wearsMarker false',
    { wearsMarker: cells[1].wearsMarker, original: cells[1].original },
    { wearsMarker: false, original: null });
  eq('capture-state: a marked cell with no stored original carries wearsMarker true and original null',
    { wearsMarker: cells[2].wearsMarker, original: cells[2].original },
    { wearsMarker: true, original: null });
})();

// --- lib/dr-capture: the capture state holds the error state ---

(function captureCarriesErrorState() {
  const errorState = {
    hasError: true, count: 1,
    rows: [{ at: '2026-09-17T16:00:00.000Z', level: 'warn', text: 'probe', stack: '    at roundTable' }],
  };
  const state = collectCaptureState({ model: makeCaptureModel([], { errorState }), adapterFor: () => null });
  eq('capture-state: the state carries the model\'s error state', state.errorState, errorState);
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

// --- The capture state holds a placement record for each table ---

(function captureState_placementRecordPerTable() {
  const makeTable = (name, isGrid) => ({ _name: name, _isGrid: isGrid, _rows: [{ cells: [{ el: makeCaptureCellEl(false), text: '42' }] }] });

  // Two tables, each with a box inside the page body: the default placement
  // read runs on both.
  const body = { _name: 'body', parentElement: null };
  const boxOf = (top) => () => ({ top, left: 10, right: 410, bottom: top + 100, width: 400, height: 100 });
  const native = Object.assign(makeTable('native', false), { parentElement: body, getBoundingClientRect: boxOf(50) });
  const grid = Object.assign(makeTable('grid', true), { parentElement: body, getBoundingClientRect: boxOf(300) });
  const origBody = global.document.body;
  global.document.body = body;
  let state;
  try {
    state = collectCaptureState({ model: makeCaptureModel([native, grid]), adapterFor: captureAdapterFor, placementFor: readTablePillboxPlacement });
  } finally {
    global.document.body = origBody;
  }
  eq('capture-state: a capture of two registered tables holds a placement record for each, with every field',
    state.tables.map((t) => t.placement && Object.keys(t.placement)),
    [['shown', 'hiddenReason', 'spot', 'lastSpot', 'drawnBox', 'tableBox', 'chain', 'chainCut'],
     ['shown', 'hiddenReason', 'spot', 'lastSpot', 'drawnBox', 'tableBox', 'chain', 'chainCut']]);
  eq('capture-state: each placement record holds its own table\'s box',
    state.tables.map((t) => t.placement.tableBox.top), [50, 300]);
  eq('capture-state: with no placement read passed in, every table records no placement',
    collectCaptureState({ model: makeCaptureModel([native]), adapterFor: captureAdapterFor }).tables[0].placement, null);

  // A placement read that throws for the first table: that table holds a
  // null record and a warn row; its cells and the second table still
  // serialize.
  let thrownState;
  const rows = logRowsDuring(() => {
    thrownState = collectCaptureState({
      model: makeCaptureModel([native, grid]),
      adapterFor: captureAdapterFor,
      placementFor: (table) => {
        if (table === native) throw new TypeError('no box');
        return { shown: false };
      },
    });
  });
  eq('capture-state: a table whose placement read throws holds a null placement record and keeps its cells',
    [thrownState.tables[0].placement, thrownState.tables[0].cells.length, thrownState.tables[0].kind],
    [null, 1, 'native']);
  eq('capture-state: the other table still serializes with its placement record',
    [thrownState.tables[1].kind, thrownState.tables[1].placement], ['grid', { shown: false }]);
  eq('capture-state: the thrown placement read writes one warn row naming the step and the error type',
    rows, ['Dynamic Rounding: error · step: placement record · error: TypeError']);

  // A table whose cell walk throws still carries its placement record.
  const broken = { _name: 'broken' };
  const brokenState = collectCaptureState({
    model: makeCaptureModel([broken]),
    adapterFor: () => { throw new Error('walk failed'); },
    placementFor: () => ({ shown: true }),
  });
  eq('capture-state: a table whose cell walk throws keeps its placement record beside the error',
    [brokenState.tables[0].kind, brokenState.tables[0].placement], ['unknown', { shown: true }]);
})();

// --- The page entry holds the window's size and scroll offset ---

(function captureState_pageHoldsTheWindow() {
  const saved = ['innerWidth', 'innerHeight', 'scrollX', 'scrollY'].map((k) => global.window[k]);
  Object.assign(global.window, { innerWidth: 1280, innerHeight: 720, scrollX: 15, scrollY: 2400 });
  try {
    eq('capture state: the page entry holds the window\'s size and scroll offset',
      readCaptureState(NO_PLACEMENT).page.viewport,
      { width: 1280, height: 720, scrollX: 15, scrollY: 2400 });
  } finally {
    ['innerWidth', 'innerHeight', 'scrollX', 'scrollY'].forEach((k, i) => { global.window[k] = saved[i]; });
  }
})();
