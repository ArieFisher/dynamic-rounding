// The capture, the log buffer, and the toast (lib/dr-capture, lib/dr-log, toast-view.js).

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

// --- content.js: the request:captureState topic ---
//
// The sidebar asks for the whole page-side half of a capture in one request.
// The answer is composed by buildCaptureStateResponse() — a named function
// the suite drives directly, because the bus's own listener is a no-op stub
// here (the established equivalent-path pattern). A source assertion pins
// that the responder exists and routes through it.

// The shared DR_MODEL holds stand-in tables from earlier sections that draw
// no box, so their placement read throws and writes a warn row. The tests
// that count rows over the whole registry pass this placement read instead.
const NO_PLACEMENT = { placementFor: () => null };

(function captureStatePull() {
  eq('capture-wire: buildCaptureStateResponse loads in the content-script bundle',
    typeof globalThis.buildCaptureStateResponse, 'function');
  eq('capture-wire: the responder answers request:captureState through buildCaptureStateResponse',
    /respond\('request:captureState'[\s\S]{0,200}buildCaptureStateResponse\(\)/.test(sourceByName('content.js') || ''),
    true);
  if (typeof globalThis.buildCaptureStateResponse !== 'function') return;

  // The shared DR_MODEL still holds stub tables registered by earlier test
  // sections (the suite never unregisters them), so these assertions are
  // relative: no absolute table counts, and the focus assertions pin MY
  // table through activeTableIndex.
  const prevActive = DR_MODEL.getActiveTable();

  // With no table bound: no lens preview, no seed, no focus — and the page
  // field and log buffer copy still present.
  DR_MODEL.setActiveTable(null);
  let unboundResponse = null;
  const collectRows = logRowsDuring(() => { unboundResponse = buildCaptureStateResponse(NO_PLACEMENT); });
  eq('capture-wire: no table bound still answers with an unbound state',
    {
      captureFormat: unboundResponse.captureFormat,
      activeTableIndex: unboundResponse.activeTableIndex,
      fixtureSeed: unboundResponse.fixtureSeed,
      lensPreview: unboundResponse.lensPreview,
      tablesIsArray: Array.isArray(unboundResponse.tables),
    },
    { captureFormat: CAPTURE_FORMAT, activeTableIndex: null, fixtureSeed: null, lensPreview: null, tablesIsArray: true });
  eq('capture-wire: the response carries this context\'s log buffer copy',
    Array.isArray(unboundResponse.log.rows) && unboundResponse.log.limit, 50);
  eq('capture-wire: collecting the capture state writes no row', collectRows, []);
  eq('capture-wire: the page field exists even where location does not',
    'url' in unboundResponse.page && 'title' in unboundResponse.page, true);

  // With a real stub table registered and active.
  const table = makeTablePillboxTestTable([
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  table.outerHTML = '<table><tr><td>8,584,629</td><td>286</td></tr></table>';
  DR_MODEL.registerTable(table);
  DR_MODEL.setActiveTable(table);
  try {
    // The content script's own placement read runs here; the stand-in
    // tables from earlier sections leave warn rows, which this test reads
    // past.
    const response = buildCaptureStateResponse();
    const mine = response.tables[response.activeTableIndex];
    eq('capture-wire: the content script passes its placement read, so the bound table holds its placement record',
      mine.placement && mine.placement.tableBox.top, 100);
    eq('capture-wire: the bound table serializes in full and is the focus',
      {
        bound: response.activeTableIndex !== null,
        kind: mine.kind,
        cellTexts: mine.cells.map((c) => c.text),
      },
      { bound: true, kind: 'native', cellTexts: ['8,584,629', '286'] });
    eq('capture-wire: the fixture seed is the bound table\'s markup',
      response.fixtureSeed, '<table><tr><td>8,584,629</td><td>286</td></tr></table>');
    eq('capture-wire: the capture carries the lens preview',
      !!response.lensPreview && Array.isArray(response.lensPreview.samples.top), true);
  } finally {
    DR_MODEL.setActiveTable(prevActive);
    DR_MODEL.unregisterTable(table);
  }
})();

// --- capture follow-ups: the pull guard, the glyph pin, the header line ---

// The serializer guards per table; the response composer's
// lens-preview step is the one step after it that walks the bound table.
// Unguarded, a throw there discards the whole page-side half — the
// serialized registry, the fixture seed, and the log rows.
(function capturePullSurvivesThrowingPreview() {
  if (typeof globalThis.buildCaptureStateResponse !== 'function') return;
  const prevActive = DR_MODEL.getActiveTable();
  const throwing = {
    get rows() { throw new TypeError('hostile preview walk'); },
  };
  DR_MODEL.registerTable(throwing);
  DR_MODEL.setActiveTable(throwing);
  let response = null;
  let threw = false;
  let rows = [];
  try {
    rows = logRowsDuring(() => { response = buildCaptureStateResponse(NO_PLACEMENT); });
  } catch (e) {
    threw = true;
  } finally {
    DR_MODEL.setActiveTable(prevActive);
    DR_MODEL.unregisterTable(throwing);
  }
  eq('capture-wire: a throwing lens preview keeps the page-side half',
    {
      threw,
      tablesIsArray: !!response && Array.isArray(response.tables),
      lensPreview: response ? response.lensPreview : 'response lost',
      hasLog: !!(response && response.log),
    },
    { threw: false, tablesIsArray: true, lensPreview: null, hasLog: true });
  const lensRow = 'Dynamic Rounding: error · step: lens preview · error: TypeError';
  eq('capture-wire: the discarded lens preview writes one row naming the step and the error type',
    rows, [lensRow]);
  eq('capture-wire: the lens preview row is a warn row, the error state\'s newest, which the toast shows',
    [DR_LOG.copyBuffer().rows.slice(-1)[0].level, DR_MODEL.getErrorState().rows.slice(-1)[0].text],
    ['warn', lensRow]);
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
    const html = DR_CAPTURE.buildCaptureDocument({
      state: {
        captureFormat: CAPTURE_FORMAT,
        meta: { url: 'https://www.example.com/grid', title: 'G', version: '2.1.70',
          platform: 'test', at: '2026-09-22T16:00:00.000Z' },
        mark: 'looks-right', remarks: '', detectionSettings: null,
        activeTableIndex: 0, tables: [tableRec], lensPreview: null, fixtureSeed: null,
        sidebarSnapshot: null, errorState: { hasError: false, count: 0, rows: [] },
        log: { content: { rows: [], dropped: 0, limit: 50 }, sidebar: { rows: [], dropped: 0, limit: 50 } },
      },
    });
    const originalsTable = (html.split('with the originals')[1] || '').split('</table>')[0];
    eq('grid patch capture: the originals rendering shows the cell\'s original',
      /<td[^>]*>\s*8,584,629\s*<\/td>/.test(originalsTable), true);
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
  eq('capture-state: collectCaptureState loads in the content-script bundle',
    typeof globalThis.collectCaptureState, 'function');
  if (typeof globalThis.collectCaptureState !== 'function') return;

  const markerClassList = (marked) => ({ contains: (c) => marked && c === 'dr-ext-rounded' });
  const makeCellEl = (marked) => ({ classList: markerClassList(marked) });

  // A fake model: tables and per-cell originals handed in as Maps.
  const makeFakeModel = (tables, opts) => ({
    getRegisteredTables: () => tables,
    getActiveTable: () => (opts && opts.active) || null,
    getErrorState: () => (opts && opts.errorState) || { hasError: false, count: 0, rows: [] },
    getTableSettings: (t) => (opts && opts.tableSettings && opts.tableSettings.get(t)) ||
      Object.assign({}, DR_DEFAULTS),
    getTableMaxMagnitude: (t) => {
      const m = opts && opts.maxMags && opts.maxMags.get(t);
      return m === undefined ? null : m;
    },
    getTableOriginalText: (t, cellEl) =>
      opts && opts.originals ? opts.originals.get(cellEl) : undefined,
  });

  // A fake adapter factory: each table object carries its own row spec.
  const fakeAdapterFor = (table) => ({
    isGrid: () => !!table._isGrid,
    getRows: () => table._rows.map((row) => ({
      isOutside: !!row.isOutside,
      // columnIndex and columnSpan are part of the adapter's cell contract
      // (see assignGridColumns); this spec declares no merge, so each cell
      // sits at its read position and covers one column.
      getCells: () => row.cells.map((cell, c) => ({
        el: cell.el,
        isHeaderCell: cell.isHeaderCell === true,
        columnIndex: c,
        columnSpan: 1,
        getDisplayedText: () => cell.text,
      })),
    })),
  });

  // Table A: native, simplified: a header row, a data row of two cells, and a
  // row marked outside.
  const a1 = makeCellEl(true);
  const tableA = {
    outerHTML: '<table><tr><td>99,000</td></tr></table>',
    _rows: [
      { cells: [{ el: makeCellEl(false), isHeaderCell: true, text: 'Amount' }] },
      { cells: [
        { el: a1, text: '99,000' },
        { el: makeCellEl(false), text: 'n/a' },
      ] },
      { isOutside: true, cells: [{ el: makeCellEl(false), text: 'Total' }] },
    ],
  };
  // Table B: grid, not simplified.
  const tableB = {
    _isGrid: true,
    _rows: [{ cells: [{ el: makeCellEl(false), text: '42' }] }],
  };

  const originals = new Map([[a1, '98,765']]);
  const tableSettings = new Map([[tableA, { offsetTop: -1, enabled: true }]]);
  const maxMags = new Map([[tableB, 4]]);
  const model = makeFakeModel([tableA, tableB],
    { active: tableA, originals, tableSettings, maxMags });

  const state = collectCaptureState({ model, adapterFor: fakeAdapterFor });

  eq('capture-state: the state carries its format version', state.captureFormat, 13);
  eq('capture-state: the state holds no page-wide settings; each table carries its own',
    Object.prototype.hasOwnProperty.call(state, 'settings'), false);
  eq('capture-state: a table with no settings of its own carries the shipped defaults',
    state.tables[1].settings, Object.assign({}, DR_DEFAULTS));
  eq('capture-state: every registered table is serialized', state.tables.length, 2);
  eq('capture-state: with the first table active, activeTableIndex is 0', state.activeTableIndex, 0);
  eq('capture-state: the fixture seed is the bound table\'s markup at capture time, verbatim',
    state.fixtureSeed, '<table><tr><td>99,000</td></tr></table>');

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
  eq('capture-state: a table record holds no appliedFlag field; its cells record the markers',
    Object.prototype.hasOwnProperty.call(recA, 'appliedFlag'), false);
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
    model: makeFakeModel([], {}),
    adapterFor: fakeAdapterFor,
  });
  eq('capture-state: an empty registry serializes as no tables, no active table index, no seed',
    { tables: emptyState.tables, activeTableIndex: emptyState.activeTableIndex, fixtureSeed: emptyState.fixtureSeed },
    { tables: [], activeTableIndex: null, fixtureSeed: null });

  const throwingAdapterFor = () => ({
    isGrid: () => false,
    getRows: () => { throw new Error('hostile walk'); },
  });
  const errState = collectCaptureState({
    model: makeFakeModel([{}, tableB], {}),
    adapterFor: (t) => (t === tableB ? fakeAdapterFor(t) : throwingAdapterFor()),
  });
  eq('capture-state: a table whose walk throws serializes as an error record',
    {
      kind: errState.tables[0].kind,
      cells: errState.tables[0].cells,
      hasError: /hostile walk/.test(errState.tables[0].error),
    },
    { kind: 'unknown', cells: [], hasError: true });
  eq('capture-state: the tables after a throwing one still serialize in full',
    errState.tables[1].cells.length, 1);
})();

// Each cell record carries its marker class flag. The comment beside the
// wearsMarker field in lib/dr-capture/state.js holds the reason.
(function captureStateCarriesMarkerFlag() {
  if (typeof globalThis.collectCaptureState !== 'function') return;

  const markerClassList = (marked) => ({ contains: (c) => marked && c === 'dr-ext-rounded' });
  const makeCellEl = (marked) => ({ classList: markerClassList(marked) });

  const marked = makeCellEl(true);
  const unmarked = makeCellEl(false);
  const lost = makeCellEl(true);
  const table = { _rows: [{ cells: [
    { el: marked, text: '99,000' },
    { el: unmarked, text: 'Amount' },
    { el: lost, text: '99,000' },
  ] }] };
  const model = {
    getRegisteredTables: () => [table],
    getActiveTable: () => null,
    getErrorState: () => ({ hasError: false, count: 0, rows: [] }),
    getTableSettings: () => null,
    getTableMaxMagnitude: () => null,
    getTableOriginalText: (t, cellEl) => (cellEl === marked ? '98,765' : undefined),
  };
  const adapterFor = () => ({
    isGrid: () => false,
    getRows: () => table._rows.map((row) => ({
      getCells: () => row.cells.map((cell) => ({
        el: cell.el,
        isHeaderCell: false,
        getDisplayedText: () => cell.text,
      })),
    })),
  });

  const cells = collectCaptureState({ model, adapterFor }).tables[0].cells;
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

// --- lib/dr-capture: the capture package loads in the content-script bundle and the sidebar ---
//
// buildCaptureDocument() is a pure string renderer: the whole capture state
// in, one self-contained HTML document out. The safety doctrine sits in the
// header of lib/dr-capture/render.js. Every group from here through the
// capture file name group shares this block's state builder and island
// reader.

(function captureRenderer() {
  eq('capture-render: the DR_CAPTURE object loads in the content-script bundle',
    typeof globalThis.DR_CAPTURE, 'object');
  const sidebarHtmlForCapture = fs.readFileSync(path.join(__dirname, 'sidebar.html'), 'utf8');
  eq('capture-render: sidebar.html loads the dr-capture package before sidebar.js',
    ['lib/dr-capture/state.js', 'lib/dr-capture/render.js', 'lib/dr-capture/index.js']
      .every((f) => sidebarHtmlForCapture.indexOf(f) !== -1 &&
        sidebarHtmlForCapture.indexOf(f) < sidebarHtmlForCapture.indexOf('"sidebar.js"')),
    true);
  if (typeof globalThis.DR_CAPTURE !== 'object') return;

  const buildCaptureDocument = DR_CAPTURE.buildCaptureDocument;
  const filenameFor = DR_CAPTURE.filenameFor;

  const makeState = (over) => Object.assign({
    captureFormat: CAPTURE_FORMAT,
    meta: {
      url: 'https://www.example.com/prices', title: 'Prices',
      version: '2.1.50', platform: 'test-platform', at: '2026-09-09T18:00:00.000Z',
    },
    mark: 'looks-right',
    remarks: 'rounded to 99,000\nbut the page stayed 98,765',
    activeTableIndex: 0,
    tables: [{
      kind: 'native', settings: { offsetTop: -0.5 },
      maxMagnitude: null, rowCount: 2, columnCount: 1,
      cells: [
        { row: 0, col: 0, role: 'th', text: 'Amount', original: null },
        { row: 1, col: 0, role: 'td', text: '99,000', original: '98,765', wearsMarker: true },
      ],
    }],
    lensPreview: { samples: { top: [{ original: '98,765', num: 98765 }], other: [] }, maxMag: 4 },
    sidebarSnapshot: {
      enabled: true,
      switches: { simplifyDates: false },
      dateGranularity: 'year', timeGranularity: 'hour', rangeExpr: '',
      stops: [-2, -1.5, -1, -0.5, -0.25, 0, 0.25, 0.5, 1],
      topVal: -0.5, otherVal: -0.5, coupled: true,
      status: '', bound: true,
      lensPreview: { top: ['98,765'], other: [] },
    },
    log: {
      content: {
        rows: [{ at: '2026-09-09T18:00:00.000Z', level: 'debug', text: 'apply ran' }],
        dropped: 0, limit: 50,
      },
      sidebar: { rows: [], dropped: 0, limit: 50 },
    },
    page: { url: 'https://www.example.com/prices', title: 'Prices' },
    fixtureSeed: '<table><tr><td>98,765</td></tr></table>',
  }, over || {});

  // Extract and parse the hidden JSON island the way a consuming tool does:
  // take the pre's text, undo the HTML escaping (ampersand last), JSON.parse.
  const islandJson = (docHtml) => {
    const m = docHtml.match(/<pre id="capture-state" hidden>([\s\S]*?)<\/pre>/);
    if (!m) return null;
    return JSON.parse(m[1]
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&'));
  };

  const html = buildCaptureDocument({ state: makeState() });

// --- lib/dr-capture: a table's caption and registry line read showing simplified values only when a cell carries the marker class ---

  const countOf = (text, part) => text.split(part).length - 1;
  eq('capture-render: a table with a marked cell shows simplified values in its caption and its registry line',
    countOf(html, 'showing simplified values'), 2);
  const unmarkedHtml = buildCaptureDocument({
    state: makeState({
      tables: [{
        kind: 'native', settings: {}, maxMagnitude: null, rowCount: 1, columnCount: 1,
        cells: [{ row: 0, col: 0, role: 'td', text: '98,765', original: null, wearsMarker: false }],
      }],
    }),
  });
  eq('capture-render: a table with no marked cell shows original values in its caption and its registry line',
    countOf(unmarkedHtml, 'showing original values'), 2);

// --- lib/dr-capture: each cell renders under its own grid column, and every row renders to the table's full width ---

(function theCaptureRenderingPlacesACellAtItsColumn() {
  // A total row merged across the first two columns: one header row of three
  // cells, then a row holding a label at column 0 and the total at column 2.
  const merged = buildCaptureDocument({
    state: makeState({
      tables: [{
        kind: 'native', settings: {},
        maxMagnitude: null, rowCount: 2, columnCount: 3,
        cells: [
          { row: 0, col: 0, role: 'th', text: 'Product', original: null },
          { row: 0, col: 1, role: 'th', text: 'Units', original: null },
          { row: 0, col: 2, role: 'th', text: 'Revenue', original: null },
          { row: 1, col: 0, role: 'th', text: 'Total', original: null },
          { row: 1, col: 2, role: 'td', text: '1,000,000', original: '1,140,043' },
        ],
      }],
    }),
  });
  const rows = merged.match(/<tr>[\s\S]*?<\/tr>/g) || [];
  eq('#330: a cell the state records at a later column renders under that column',
    rows[1], '<tr><th>Total</th><td></td><td class="cap-simplified" ' +
      'title="Original: 1,140,043">1,000,000</td></tr>');
  eq('#330: a row whose cells fill every column renders unchanged',
    rows[0], '<tr><th>Product</th><th>Units</th><th>Revenue</th></tr>');
})();

(function theCaptureRenderingPadsEveryRowToTheTableWidth() {
  // A total row merged across all three columns, and a row the state holds
  // no cell for at all.
  const padded = buildCaptureDocument({
    state: makeState({
      tables: [{
        kind: 'native', settings: {},
        maxMagnitude: null, rowCount: 3, columnCount: 3,
        cells: [
          { row: 0, col: 0, role: 'th', text: 'Product', original: null },
          { row: 0, col: 1, role: 'th', text: 'Units', original: null },
          { row: 0, col: 2, role: 'th', text: 'Revenue', original: null },
          { row: 2, col: 0, role: 'th', text: 'Total', original: null },
        ],
      }],
    }),
  });
  const rows = padded.match(/<tr>[\s\S]*?<\/tr>/g) || [];
  eq('#330: the columns a merge covers render blank even at the table\'s right edge',
    rows[2], '<tr><th>Total</th><td></td><td></td></tr>');
  eq('#330: a row the state holds no cell for still renders',
    rows[1], '<tr><td></td><td></td><td></td></tr>');
})();

// --- lib/dr-capture: in the capture file the browser runs no script and fetches nothing remote, and the document element carries the capture marker ---

  eq('capture-render: the CSP forbids scripts and remote fetches',
    /http-equiv="Content-Security-Policy"[^>]*script-src 'none'/.test(html) &&
      /img-src data:/.test(html), true);
  // The reason for the capture marker sits under "The content script does
  // nothing on a capture" in docs/design.md.
  eq('capture-render: the document element carries the capture marker',
    /<html lang="en" data-dr-capture="1">/.test(html), true);
  eq('capture-render: the file carries no script element at all',
    html.toLowerCase().includes('<script'), false);

// --- lib/dr-capture: the file shows the mark, the remarks, and the header facts ---

  eq('capture-render: the mark shows as its glyph and is stored as its token',
    html.includes('\u{1F44D}') && islandJson(html).mark, 'looks-right');
  // The reason the word comes from the token sits beside captureMarkLabel in
  // lib/dr-capture/render.js.
  eq('capture-render: the mark renders its word beside the glyph',
    html.includes('<span>Looks right</span>'), true);
  eq('capture-render: the island carries the remarks under the remarks key and no note key',
    islandJson(html).remarks === 'rounded to 99,000\nbut the page stayed 98,765' &&
      !('note' in islandJson(html)), true);
  eq('capture-render: header facts are present',
    ['https://www.example.com/prices', '2.1.50', 'test-platform', '2026-09-09T18:00:00.000Z']
      .every((s) => html.includes(s)), true);
  eq('capture-render: the remarks render under their label',
    html.includes('Remarks:') && html.includes('rounded to 99,000'), true);

// --- lib/dr-capture: the bound table renders as displayed, with each original as hover text, then with the originals, and a note holds the span limit ---

  eq('capture-render: a simplified cell shows its value with the original on hover',
    /<td[^>]*title="Original: 98,765"[^>]*>99,000<\/td>/.test(html), true);
  eq('capture-render: the bound table renders a second time with the originals',
    /with the originals/.test(html) &&
      /<td[^>]*>98,765<\/td>/.test(html), true);
  eq('capture-render: the table renderings state the span limit',
    html.includes('Cell spans are not recorded') &&
      html.includes('the columns it covers render blank'), true);

// --- lib/dr-capture: the sidebar likeness shows a coupled lens control as two thumbs at one value ---

  eq('capture-render: the likeness shows both thumbs when the lens control is coupled',
    (html.match(/class="cap-thumb/g) || []).length, 2);
  eq('capture-render: the coupled heading holds the shared value',
    html.includes('Lens control (coupled, both at -0.5)'), true);

// --- lib/dr-capture: the registry section lists every table and marks the bound one as bound ---

  eq('capture-render: the registry section lists every table with the bound one marked',
    /<h2>Registry<\/h2>/.test(html) &&
      /native[\s\S]{0,120}bound/.test(html), true);
  eq('capture-render: the bound table renders as bound, never as focused',
    /<b>focused<\/b>/.test(html) || /focused table/.test(html), false);

// --- lib/dr-capture: the seed note and the footer hold the facts about the seed and the JSON island, and the island round-trips the whole state ---

  eq('capture-render: the seed note describes the seed as the bound table\'s markup at capture time',
    html.includes('bound table’s markup as it stood at capture time'), true);
  eq('capture-render: the footer describes the JSON island and holds no how-to sentence',
    html.includes('holds the full capture state') &&
      !html.includes('To extract the state'), true);
  eq('capture-render: the island round-trips the whole state',
    islandJson(html).tables[0].cells[1],
    { row: 1, col: 0, role: 'td', text: '99,000', original: '98,765', wearsMarker: true });

// --- lib/dr-capture: hostile text renders only escaped and never breaks out of the file ---

  // Hostile payloads: cell text and title attribute.
  const hostile = buildCaptureDocument({
    state: makeState({
      tables: [{
        kind: 'native', settings: null,
        maxMagnitude: null, rowCount: 1, columnCount: 1,
        cells: [{
          row: 0, col: 0, role: 'td',
          text: '"><img src=x onerror=alert(1)>',
          original: 'a"b<c>&d\'e',
        }],
      }],
    }),
  });
  eq('capture-render: hostile cell text appears only escaped',
    hostile.includes('<img'), false);
  eq('capture-render: hostile cell text is still readable in its escaped form',
    hostile.includes('&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'), true);
  eq('capture-render: a hostile original cannot break out of the title attribute',
    /title="Original: a&quot;b&lt;c&gt;&amp;d&#39;e"/.test(hostile), true);

  // Hostile fixture seed: an end-tag for the island's own pre plus a script
  // element, with a carriage return JSON must carry byte-exact.
  const hostileSeed = '</pre><script>alert(1)</script>\r\n<table><tr><td>1</td></tr></table>';
  const seeded = buildCaptureDocument({
    state: makeState({ fixtureSeed: hostileSeed }),
  });
  eq('capture-render: a hostile seed cannot break out of the island or add a script',
    seeded.toLowerCase().includes('<script'), false);
  eq('capture-render: the island returns the hostile seed byte-exact',
    islandJson(seeded).fixtureSeed, hostileSeed);

// --- lib/dr-capture: both log sections render, an empty one as a sentence ---

  // Extension logs section: both contexts labeled, an empty buffer as a sentence.
  eq('capture-render: both log sections render, and an empty one says so',
    html.includes('Content script') && html.includes('Sidebar') &&
      html.includes('Nothing was logged.'), true);

// --- lib/dr-capture: an unbound capture holds an absence sentence for the table and for the seed ---

  // No table bound: the capture still saves, with an absence sentence for the table.
  const unbound = buildCaptureDocument({
    state: makeState({ activeTableIndex: null, tables: [], fixtureSeed: null }),
  });
  eq('capture-render: an unbound capture says no table was bound',
    unbound.includes('No table was bound'), true);
  eq('capture-render: an unbound capture says it carries no fixture seed',
    unbound.includes('No fixture seed'), true);

// --- lib/dr-capture: the capture file name holds the date, the source, the time, and the mark token ---

  // The reasons for the order sit beside captureFilenameFor in
  // lib/dr-capture/render.js.
  const at = new Date(2026, 8, 9, 14, 5, 6);
  eq('capture-render: the capture file name holds the date, the source, the time, then the mark',
    filenameFor({ at, url: 'https://www.example.com/prices', mark: 'looks-right' }),
    'dr-capture-20260909-example-com-140506-looks-right.html');
  // A page opened from disk has no host; its file name stands in for it.
  eq('capture-render: a file URL gives the capture file name the page file\'s name without its extension',
    filenameFor({ at, url: 'file:///Users/me/Projects/tables.html', mark: 'not-sure' }),
    'dr-capture-20260909-tables-140506-not-sure.html');
  eq('capture-render: a percent-encoded file name decodes, then follows the slug rule (My%20Table gives my-table)',
    filenameFor({ at, url: 'file:///Users/me/My%20Table.html', mark: 'looks-wrong' }),
    'dr-capture-20260909-my-table-140506-looks-wrong.html');
  eq('capture-render: a file URL with no file name gets the no-source slug',
    filenameFor({ at, url: 'file:///', mark: 'looks-wrong' }),
    'dr-capture-20260909-no-source-140506-looks-wrong.html');
  eq('capture-render: a capture with no page url gets the no-source slug',
    filenameFor({ at, url: null, mark: 'looks-wrong' }),
    'dr-capture-20260909-no-source-140506-looks-wrong.html');
  eq('capture-render: an unparsable url gets the no-source slug',
    filenameFor({ at, url: 'not a url', mark: 'looks-wrong' }),
    'dr-capture-20260909-no-source-140506-looks-wrong.html');
  eq('capture-render: each mark token ends the name before .html',
    ['looks-right', 'not-sure', 'looks-wrong'].map((mark) =>
      filenameFor({ at, url: 'https://example.com/', mark }).replace(/^.*-140506-/, '')),
    ['looks-right.html', 'not-sure.html', 'looks-wrong.html']);
  // The mark reaches the name through the same reducer as the source, so a
  // value outside the three tokens cannot carry a path separator into it.
  eq('capture-render: a mark outside the three tokens is reduced like the source',
    filenameFor({ at, url: 'https://example.com/', mark: '../x' }),
    'dr-capture-20260909-example-com-140506-x.html');
})();

// --- lib/dr-capture: the file reads top to bottom ---
//
// The header holds the title and a small muted list of facts. The mark and
// the remarks share the first section under it. The sidebar likeness comes
// before the bound table; the reason sits in the header of
// lib/dr-capture/render.js. A thin line separates every top-level section. A
// reader hint renders as a note (see renderNote in lib/dr-capture/render.js);
// the lens preview lines are content.
(function captureLayout() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const buildCaptureDocument = DR_CAPTURE.buildCaptureDocument;
  const makeState = (over) => Object.assign({
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/prices', title: 'Prices',
      version: '2.1.50', platform: 'test-platform', at: '2026-09-09T18:00:00.000Z' },
    mark: 'looks-wrong',
    remarks: 'the total rounded away',
    activeTableIndex: 0,
    tables: [{
      kind: 'native', settings: { offsetTop: -0.5 },
      maxMagnitude: null, rowCount: 2, columnCount: 1,
      cells: [
        { row: 0, col: 0, role: 'th', text: 'Amount', original: null },
        { row: 1, col: 0, role: 'td', text: '99,000', original: '98,765' },
      ],
    }],
    lensPreview: null,
    sidebarSnapshot: {
      enabled: true, switches: {}, dateGranularity: 'year', timeGranularity: 'hour',
      rangeExpr: '', stops: [-1, 0, 1], topVal: 0, otherVal: 0, coupled: true,
      status: '', bound: true,
      lensPreview: { top: ['98,765'], other: [] },
    },
    log: {
      content: { rows: [], dropped: 0, limit: 50 },
      sidebar: { rows: [], dropped: 0, limit: 50 },
    },
    page: { url: 'https://www.example.com/prices', title: 'Prices' },
    fixtureSeed: '<table><tr><td>98,765</td></tr></table>',
  }, over || {});
  const html = buildCaptureDocument({ state: makeState() });
  const header = html.slice(html.indexOf('<header>'), html.indexOf('</header>'));

  // The whole header shape is pinned, so no sentence re-enters it unseen.
  eq('capture-render: the header holds the title and the meta list, and nothing else',
    /^<header><h1>[^<]*<\/h1><dl class="cap-meta">(?:<dt>[^<]*<\/dt><dd>[^<]*<\/dd>)+<\/dl>$/
      .test(header) && html.includes('.cap-meta { font-size: 12px'), true);
  eq('capture-render: the header carries neither the mark nor the remarks',
    header.includes('cap-mark') || header.includes('Remarks:'), false);
  eq('capture-render: the mark and the remarks share one section directly under the header',
    /<\/header><main><section class="cap-remarks"><p class="cap-mark">[\s\S]{0,120}<b>Remarks:<\/b> the total rounded away/
      .test(html), true);
  eq('capture-render: the mark renders its glyph and word in the remarks section',
    /<section class="cap-remarks"><p class="cap-mark">\u{1F44E} <span>Looks wrong<\/span>/u.test(html), true);
  const order = ['<h2>Sidebar</h2>', '<h2>Bound table</h2>', '<h2>Registry</h2>',
    '<h2>Table pillbox placement</h2>', '<h2>Detection settings</h2>',
    '<h2>Extension logs</h2>', '<h2>Fixture seed</h2>']
    .map((h) => html.indexOf(h));
  eq('capture-render: the file reads sidebar, bound table, registry, table pillbox placement, detection settings, logs, seed',
    order.every((i, n) => i !== -1 && (n === 0 || i > order[n - 1])), true);
  eq('capture-render: a thin line separates each top-level section',
    html.includes('main > section { border-top: 1px solid #ddd'), true);
  eq('capture-render: a note is one size below the table text, italic, and prefixed',
    html.includes('.cap-note { font-size: 13px; font-style: italic') &&
      html.includes('<p class="cap-note">Note: Hover a dotted cell to see its original.</p>'), true);
  eq('capture-render: every reader hint renders as a note',
    (html.match(/<p class="cap-note">Note: /g) || []).length, 5);
  const unbound = buildCaptureDocument({
    state: makeState({ activeTableIndex: null, tables: [], fixtureSeed: null }),
  });
  eq('capture-render: an unbound capture carries one note: service worker rows are not captured',
    (unbound.match(/<p class="cap-note">Note: /g) || []).length === 1 &&
      unbound.includes('Note: Service worker rows are not captured.'), true);
  eq('capture-render: lens preview lines are content, not notes',
    /<div class="cap-band">98,765<\/div>/.test(html), true);
  eq('capture-render: an absence is never a note',
    unbound.includes('<p class="cap-empty">No table was bound'), true);
})();

// --- lib/dr-capture: the screenshot section shows the image passed beside the state, or an absence with its reason ---
//
// The sidebar takes a screenshot of the bound tab at finish and hands the
// image to the renderer beside the state, never inside it: the state holds
// a small record (taken, format, chars). The image reaches the file only as
// an image data URL; anything else, a failed take, or no record at all
// renders as an absence with its reason.
(function captureScreenshotSection() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const buildCaptureDocument = DR_CAPTURE.buildCaptureDocument;
  const makeState = (over) => Object.assign({
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/prices', title: 'Prices',
      version: '2.1.50', platform: 'test-platform', at: '2026-09-09T18:00:00.000Z' },
    mark: 'looks-wrong', remarks: '', detectionSettings: null,
    activeTableIndex: null, tables: [], lensPreview: null, fixtureSeed: null,
    sidebarSnapshot: null, errorState: null,
    log: { content: null, sidebar: { rows: [], dropped: 0, limit: 50 } },
    page: { url: 'https://www.example.com/prices', title: 'Prices' },
  }, over || {});
  const islandOf = (docHtml) => {
    const m = docHtml.match(/<pre id="capture-state" hidden>([\s\S]*?)<\/pre>/);
    return m ? m[1] : '';
  };
  const islandJson = (docHtml) => JSON.parse(islandOf(docHtml)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&'));

  const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDA==';
  const taken = { taken: true, format: 'jpeg', chars: jpeg.length };
  const html = buildCaptureDocument({
    state: makeState({ screenshot: taken }), screenshotDataUrl: jpeg,
  });
  eq('capture-render: the screenshot renders as an image from the data URL passed beside the state',
    html.includes('<img class="cap-shot" src="' + jpeg + '"'), true);
  eq('capture-render: the island carries the screenshot record and never the image data',
    islandJson(html).screenshot, taken);
  eq('capture-render: the island holds no image data',
    islandOf(html).includes('data:image'), false);
  const order = ['<h2>Sidebar</h2>', '<h2>Screenshot</h2>', '<h2>Bound table</h2>']
    .map((h) => html.indexOf(h));
  eq('capture-render: the Screenshot section sits between the sidebar likeness and the bound table',
    order.every((i, n) => i !== -1 && (n === 0 || i > order[n - 1])), true);
  eq('capture-render: the screenshot carries a note on what the image shows',
    /<img class="cap-shot"[^>]*>\s*<p class="cap-note">Note: The tab/.test(html), true);

  const failed = buildCaptureDocument({
    state: makeState({ screenshot: { taken: false, reason: 'activeTab was not granted' } }),
    screenshotDataUrl: null,
  });
  eq('capture-render: a failed screenshot renders as an absence with the reason',
    failed.includes('<p class="cap-empty">No screenshot: activeTab was not granted.</p>') &&
      !failed.includes('<img class="cap-shot"'), true);
  const absent = buildCaptureDocument({ state: makeState() });
  eq('capture-render: an absent screenshot record renders as an absence',
    absent.includes('<p class="cap-empty">No screenshot was recorded.</p>') &&
      !absent.includes('<img class="cap-shot"'), true);

  // The image reaches the src attribute only as an image data URL: a
  // scheme, a quote, or an attribute cannot enter through the value.
  const hostile = ['javascript:alert(1)', 'data:text/html;base64,AAAA',
    'data:image/png;base64,AAAA" onerror="alert(1)', ''];
  const hostileOut = hostile.map((value) => buildCaptureDocument({
    state: makeState({ screenshot: taken }), screenshotDataUrl: value,
  }));
  eq('capture-render: a value outside the image data URL shape never reaches the img src',
    hostileOut.every((out) => !out.includes('<img class="cap-shot"') && !out.includes('onerror') &&
      !out.includes('javascript:') &&
      out.includes('No screenshot: the image data was not an image data URL.')), true);
  eq('capture-render: a png data URL renders like a jpeg one',
    buildCaptureDocument({
      state: makeState({ screenshot: { taken: true, format: 'png', chars: 26 } }),
      screenshotDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    }).includes('<img class="cap-shot" src="data:image/png;base64,iVBORw0KGgo="'), true);
})();

// --- lib/dr-capture: the renderer keeps the state's absences and escapes a mark outside the three tokens ---
//
// The state holds three kinds of absence; the page a human reads must
// present each as an absence, never as something it is not: a lost original
// never becomes a substituted value, an error record never becomes an empty
// table, a missing log buffer copy never becomes an empty buffer.
(function captureRendererKeepsAbsences() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const buildCaptureDocument = DR_CAPTURE.buildCaptureDocument;

  const makeState = (over) => Object.assign({
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/prices', title: 'Prices',
      version: '2.1.50', platform: 'test-platform', at: '2026-09-09T18:00:00.000Z' },
    mark: 'looks-wrong',
    remarks: '',
    activeTableIndex: 0,
    tables: [],
    lensPreview: null,
    sidebarSnapshot: null,
    log: {
      content: { rows: [], dropped: 0, limit: 50 },
      sidebar: { rows: [], dropped: 0, limit: 50 },
    },
    page: { url: 'https://www.example.com/prices', title: 'Prices' },
    fixtureSeed: null,
  }, over || {});

  // A lost original: the marker with no original behind it. The originals view
  // renders the absence, never the displayed (rounded) value.
  const lost = buildCaptureDocument({
    state: makeState({
      tables: [{
        kind: 'native', settings: null,
        maxMagnitude: null, rowCount: 1, columnCount: 2,
        cells: [
          { row: 0, col: 0, role: 'td',
            text: '99,000', original: null, wearsMarker: true },
          { row: 0, col: 1, role: 'td',
            text: 'n/a', original: null, wearsMarker: false },
        ],
      }],
    }),
  });
  // The originals table alone: from its heading to its closing tag. The JSON
  // island later in the document carries the displayed value by design.
  const originalsTable = (lost.split('with the originals')[1] || '').split('</table>')[0];
  eq('capture-render: a lost original renders as lost, never as the displayed value',
    /original lost/.test(originalsTable) && !originalsTable.includes('99,000'), true);
  eq('capture-render: a never-simplified cell still shows its text in the originals view',
    originalsTable.includes('n/a'), true);

  // An error record on the bound table: a failure notice, not an empty table.
  const failed = buildCaptureDocument({
    state: makeState({
      tables: [{
        kind: 'unknown', settings: null,
        maxMagnitude: null, rowCount: null, columnCount: null,
        cells: [], error: 'hostile walk',
      }],
    }),
  });
  const boundHalf = failed.split('<h2>Registry')[0];
  eq('capture-render: an error record on the bound table renders as a failure notice with its error text',
    /serialization[\s\S]{0,40}failed/i.test(boundHalf) && boundHalf.includes('hostile walk'),
    true);
  eq('capture-render: an error record on the bound table renders no table and no null counts',
    failed.includes('<table class="cap-table">') || failed.includes('null row(s)'), false);

  // A missing log buffer copy (the state pull failed) is distinct from an empty
  // buffer: the sidebar half here IS an empty buffer and keeps its sentence.
  const pullFailed = buildCaptureDocument({
    state: makeState({
      log: { content: null, sidebar: { rows: [], dropped: 0, limit: 50 } },
    }),
  });
  eq('capture-render: a missing log buffer copy renders as a failed state pull',
    pullFailed.includes('state pull failed'), true);
  eq('capture-render: an empty buffer keeps its own sentence beside a failed pull',
    pullFailed.includes('Nothing was logged.'), true);

  // The glyph lookup resolves only the three mark tokens: a prototype property
  // name must not reach the document as a glyph.
  const hostileMark = buildCaptureDocument({
    state: makeState({ mark: 'constructor' }),
  });
  eq('capture-render: a mark outside the three tokens resolves no glyph',
    hostileMark.includes('[native code]'), false);
  eq('capture-render: the hostile mark token still renders escaped as text',
    hostileMark.includes('<span>constructor</span>'), true);
})();

// --- lib/dr-capture: a state whose estimated file size reaches the threshold gets a size warning ---
//
// The form shows an estimate before the save when the pulled state is
// large. The estimate's reasons sit beside CAPTURE_FILE_CHARS_PER_STATE_CHAR
// and CAPTURE_SIZE_WARN_CHARS in lib/dr-capture/render.js.

(function captureSizeWarningHelper() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const sizeWarning = DR_CAPTURE.sizeWarning;
  const has = typeof sizeWarning === 'function';

  const small = { tables: [{ cells: [{ text: '99,000' }] }] };
  eq('capture-size: an ordinary state gets no warning',
    has ? sizeWarning(small) : 'missing', null);

  // 2,000,000 serialized characters estimate an 8 MB file.
  const big = { filler: 'x'.repeat(2 * 1000 * 1000) };
  eq('capture-size: a large state gets a warning that says the estimated size',
    has ? sizeWarning(big) : 'missing',
    'This capture will be large: about 8 MB.');

  // Just under the threshold (a 4 MB estimate): still no warning.
  const nearlyBig = { filler: 'x'.repeat(999 * 1000) };
  eq('capture-size: a state just under the threshold gets no warning',
    has ? sizeWarning(nearlyBig) : 'missing', null);
})();

// --- lib/dr-capture: the capture state and the capture file carry the detection settings in force at capture time ---
//
// The header of lib/dr-capture/state.js holds the reason the capture state
// carries a copy of the detection settings.

// collectCaptureState carries every key of the detection settings, and the
// copy is plain and detached — a mutation on the returned copy must never
// reach DR_DETECTION_SETTINGS itself.
(function captureStateCarriesDetectionSettings() {
  eq('capture-settings: collectCaptureState loads in the content-script bundle',
    typeof globalThis.collectCaptureState, 'function');
  if (typeof globalThis.collectCaptureState !== 'function') return;

  const makeFakeModel = () => ({
    getRegisteredTables: () => [],
    getActiveTable: () => null,
    getErrorState: () => ({ hasError: false, count: 0, rows: [] }),
    getTableSettings: () => null,
    getTableMaxMagnitude: () => null,
    getTableOriginalText: () => undefined,
  });
  const fakeAdapterFor = () => ({ isGrid: () => false, getRows: () => [] });

  const state = collectCaptureState({ model: makeFakeModel(), adapterFor: fakeAdapterFor });

  eq('capture-settings: the capture state carries every key of the detection settings, with the values in force',
    state.detectionSettings, DR_DETECTION_SETTINGS);
  eq('capture-settings: the state\'s captureFormat equals CAPTURE_FORMAT',
    state.captureFormat, CAPTURE_FORMAT);
  eq('capture-settings: CAPTURE_FORMAT is 13',
    CAPTURE_FORMAT, 13);
  eq('capture-settings: the returned copy is not the same object as DR_DETECTION_SETTINGS',
    state.detectionSettings !== DR_DETECTION_SETTINGS, true);

  // Adversarial: mutate the returned copy and confirm the live block holds.
  const originalDisplayValuesLength = DR_DETECTION_SETTINGS.gridDisplayValues.length;
  const originalMinChildren = DR_DETECTION_SETTINGS.gridMinChildren;
  const originalFirstVendorName = DR_DETECTION_SETTINGS.vendorProfiles[0].name;

  state.detectionSettings.gridDisplayValues.push('mutated-by-test');
  state.detectionSettings.gridMinChildren = 999999;
  state.detectionSettings.vendorProfiles[0].name = 'mutated-by-test';

  eq('capture-settings: pushing onto the returned copy\'s list leaves DR_DETECTION_SETTINGS\'s list unchanged',
    DR_DETECTION_SETTINGS.gridDisplayValues.length, originalDisplayValuesLength);
  eq('capture-settings: changing a scalar on the returned copy leaves DR_DETECTION_SETTINGS\'s scalar unchanged',
    DR_DETECTION_SETTINGS.gridMinChildren, originalMinChildren);
  eq('capture-settings: changing a nested profile field on the returned copy leaves DR_DETECTION_SETTINGS\'s profile unchanged',
    DR_DETECTION_SETTINGS.vendorProfiles[0].name, originalFirstVendorName);
})();

// the rendered file shows the detection settings in its visible
// half — a scalar, every item of a display-value list, and a vendor
// profile's name and selector — and a hostile value in a profile field
// reaches the visible half only in its escaped form.
(function captureDetectionSettingsSectionRendersValues() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const buildCaptureDocument = DR_CAPTURE.buildCaptureDocument;

  const baseState = (detectionSettings) => ({
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/x', title: 'X', version: 'v', platform: 'p', at: 't' },
    mark: 'looks-right', remarks: '', settings: {}, activeTableIndex: null,
    tables: [], lensPreview: null, sidebarSnapshot: null,
    log: { content: null, sidebar: null }, page: null, fixtureSeed: null,
    detectionSettings,
  });
  const visibleHalf = (html) => html.slice(0, html.indexOf('id="capture-state"'));

  const settings = {
    exampleScalarSetting: 4242,
    exampleDisplayValues: ['north-list-value', 'south-list-value'],
    exampleVendorProfiles: [{
      name: 'north-vendor',
      classToken: 'nv--',
      scrollContainerSelectors: ['.nv--scroll-container'],
      pinnedPaneSelectors: ['.nv--pinned-pane'],
    }],
  };
  const visible = visibleHalf(buildCaptureDocument({ state: baseState(settings) }));

  eq('capture-settings: a scalar detection setting renders in the visible half',
    visible.includes('4242'), true);
  eq('capture-settings: every item of a display-value list renders in the visible half',
    visible.includes('north-list-value') && visible.includes('south-list-value'), true);
  eq('capture-settings: a vendor profile\'s name renders in the visible half',
    visible.includes('north-vendor'), true);
  eq('capture-settings: a vendor profile\'s selector renders in the visible half',
    visible.includes('.nv--scroll-container'), true);

  // Hostile half: a profile name and a selector each carrying <script>, a
  // double quote, and an ampersand must reach the visible half escaped only.
  const hostileSettings = {
    exampleScalarSetting: 'one<script>alert(3)</script>"&',
    exampleDisplayValues: ['.list<script>alert(4)</script>"&item'],
    exampleVendorProfiles: [{
      name: 'north<script>alert(1)</script>"&vendor',
      classToken: 'nv--',
      scrollContainerSelectors: ['.nv--<script>alert(2)</script>"&pane'],
      pinnedPaneSelectors: [],
    }],
  };
  const hostileVisible = visibleHalf(
    buildCaptureDocument({ state: baseState(hostileSettings) }));

  eq('capture-settings: a hostile profile field never renders a literal script tag in the visible half',
    hostileVisible.toLowerCase().includes('<script>'), false);
  eq('capture-settings: a hostile profile field renders its angle brackets escaped',
    hostileVisible.includes('&lt;script&gt;') && hostileVisible.includes('&lt;/script&gt;'), true);
  eq('capture-settings: a hostile profile field renders its double quote escaped',
    hostileVisible.includes('&quot;'), true);
  eq('capture-settings: a hostile profile field renders its ampersand escaped',
    hostileVisible.includes('&amp;'), true);
})();

// a state with no detectionSettings field (null, or the key absent) does
// not throw, renders the absence placeholder in the detection settings section, and the
// header still states the format version — the capture still saves. The
// sidebar side: assembleAndSaveCapture's fallback state carries
// detectionSettings: null, so after a failed state pull the renderer draws
// the absence placeholder rather than losing the field.
(function captureDetectionSettingsKeepsAbsences() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const buildCaptureDocument = DR_CAPTURE.buildCaptureDocument;

  const baseState = (over) => Object.assign({
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/x', title: 'X', version: 'v', platform: 'p', at: 't' },
    mark: 'looks-right', remarks: '', settings: {}, activeTableIndex: null,
    tables: [], lensPreview: null, sidebarSnapshot: null,
    log: { content: null, sidebar: null }, page: null, fixtureSeed: null,
  }, over || {});
  const visibleHalf = (html) => html.slice(0, html.indexOf('id="capture-state"'));

  let threwWithNull = false;
  let htmlWithNull = '';
  try {
    htmlWithNull = buildCaptureDocument({ state: baseState({ detectionSettings: null }) });
  } catch (e) {
    threwWithNull = true;
  }
  eq('capture-settings: a null detectionSettings field does not throw while building the document',
    threwWithNull, false);

  const stateWithAbsentSettings = baseState({});
  delete stateWithAbsentSettings.detectionSettings;
  let threwWithAbsent = false;
  let htmlWithAbsent = '';
  try {
    htmlWithAbsent = buildCaptureDocument({ state: stateWithAbsentSettings });
  } catch (e) {
    threwWithAbsent = true;
  }
  eq('capture-settings: a state with the detectionSettings field absent does not throw while building the document',
    threwWithAbsent, false);

  eq('capture-settings: a null detectionSettings field renders the absence placeholder in the detection settings section',
    /<h2>Detection settings<\/h2>[\s\S]{0,80}—/.test(visibleHalf(htmlWithNull)), true);
  eq('capture-settings: an absent detectionSettings field renders the absence placeholder in the detection settings section',
    /<h2>Detection settings<\/h2>[\s\S]{0,80}—/.test(visibleHalf(htmlWithAbsent)), true);
  eq('capture-settings: the format version still prints in the header when detectionSettings is absent',
    visibleHalf(htmlWithAbsent).includes('<dt>Capture format</dt><dd>' + CAPTURE_FORMAT + '</dd>'), true);

  eq('capture-settings: the empty page half carries detectionSettings: null',
    DR_CAPTURE.emptyPageHalf().detectionSettings, null);
})();

// the detection settings section sits in the visible half under its own
// heading, ahead of the hidden capture-state JSON block, so a reader finds
// it while scanning the file rather than only in the JSON.
(function captureDetectionSettingsHeadingPrecedesStateBlock() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const html = DR_CAPTURE.buildCaptureDocument({
    state: {
      captureFormat: CAPTURE_FORMAT,
      meta: { url: 'https://www.example.com/x', title: 'X', version: 'v', platform: 'p', at: 't' },
      mark: 'looks-right', remarks: '', settings: {}, activeTableIndex: null,
      tables: [], lensPreview: null, sidebarSnapshot: null,
      log: { content: null, sidebar: null }, page: null, fixtureSeed: null,
      detectionSettings: { exampleScalarSetting: 1 },
    },
  });
  const headingMatch = /<h2>Detection settings<\/h2>/.exec(html);
  const stateBlockIndex = html.indexOf('id="capture-state"');
  eq('capture-settings: the visible half carries the Detection settings heading',
    headingMatch !== null, true);
  eq('capture-settings: the detection settings heading sits before the hidden capture-state block',
    headingMatch !== null && stateBlockIndex !== -1 && headingMatch.index < stateBlockIndex, true);
})();

// --- lib/dr-capture: the capture state holds the error state, and each row's stack trace renders under the row ---
//
// The capture state carries the model's error state, and each log row's
// stack trace renders under the row, folded, so a reader opens the trace
// only for the row in question. The sidebar's fallback state, used when the
// page half never arrives, carries the error state as an absence, like every
// other page-side field.

(function captureCarriesErrorState() {
  if (typeof globalThis.collectCaptureState !== 'function' ||
      typeof globalThis.DR_CAPTURE !== 'object') return;
  const errorState = {
    hasError: true, count: 1,
    rows: [{ at: '2026-09-17T16:00:00.000Z', level: 'warn', text: 'probe', stack: '    at roundTable' }],
  };
  const fakeModel = {
    getRegisteredTables: () => [],
    getActiveTable: () => null,
    getErrorState: () => errorState,
  };
  const state = collectCaptureState({ model: fakeModel, adapterFor: () => null });
  eq('capture-state: the state carries the model\'s error state', state.errorState, errorState);

  const renderState = {
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/p', title: 'P', version: '2.1.70',
      platform: 'test', at: '2026-09-17T16:00:00.000Z' },
    mark: 'looks-wrong', remarks: '', detectionSettings: null,
    activeTableIndex: null, tables: [], lensPreview: null, fixtureSeed: null,
    sidebarSnapshot: { enabled: true, switches: {}, dateGranularity: 'year', timeGranularity: 'hour',
      rangeExpr: '', stops: [0], topVal: 0, otherVal: 0, coupled: true, status: '',
      bound: false, lensPreview: { top: [], other: [] } },
    errorState: errorState,
    log: {
      content: {
        rows: [
          { at: '2026-09-17T16:00:00.000Z', level: 'warn', text: 'traced row',
            stack: '    at roundTable (chrome-extension://' + 'a'.repeat(32) +
              '/content.js:1523:18)\n    at <script>alert(1)</script>' },
          { at: '2026-09-17T16:00:01.000Z', level: 'debug', text: 'plain row', stack: null },
        ],
        dropped: 0, limit: 50,
      },
      sidebar: { rows: [], dropped: 0, limit: 50 },
    },
  };
  const html = DR_CAPTURE.buildCaptureDocument({ state: renderState });
  const visible = html.slice(0, html.indexOf('id="capture-state"'));
  eq('capture-render: a row\'s stack trace renders under the row, folded, each frame in the short form',
    /traced row[\s\S]{0,200}<details[\s\S]{0,200}content\.js:1523:18 \(roundTable\)/.test(visible) &&
      !visible.includes('chrome-extension://'), true);
  eq('capture-render: a row with no stack trace renders no fold',
    (visible.match(/<details/g) || []).length, 1);
  eq('capture-render: a hostile stack trace reaches the visible half escaped only',
    visible.includes('&lt;script&gt;alert(1)&lt;/script&gt;') &&
      !visible.toLowerCase().includes('<script'), true);
  // The island's text, unescaped (ampersand last), parsed back.
  const island = html.match(/<pre id="capture-state" hidden>([\s\S]*?)<\/pre>/);
  const islandState = island ? JSON.parse(island[1]
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, '\'')
    .replace(/&amp;/g, '&')) : null;
  eq('capture-render: the island carries the stack trace byte-exact',
    islandState && islandState.log.content.rows[0].stack,
    renderState.log.content.rows[0].stack);
  eq('capture-render: the island carries the error state',
    islandState && islandState.errorState, errorState);

  eq('capture: the empty page half carries errorState: null',
    DR_CAPTURE.emptyPageHalf().errorState, null);
})();

// --- lib/dr-capture: stack frames print in the short form ---
//
// V8 writes a frame as "at fn (origin/path:line:col)" or, with no name, as
// "at origin/path:line:col". The capture prints each frame the way Chrome's
// extension error page does: path:line:col (fn), the extension's own origin
// dropped, an unnamed frame marked as an anonymous function. A line outside
// either shape prints as it is; the reason sits beside formatStackFrame in
// lib/dr-capture/render.js. The JSON island keeps the raw string byte-exact
// either way.
(function captureTraceShortForm() {
  if (typeof globalThis.DR_CAPTURE !== 'object' ||
      typeof DR_CAPTURE.formatStackFrame !== 'function') {
    eq('capture-trace: the package exposes the frame formatter',
      typeof globalThis.DR_CAPTURE === 'object' && typeof DR_CAPTURE.formatStackFrame, 'function');
    return;
  }
  const origin = 'chrome-extension://' + 'abcdefghijklmnopabcdefghijklmnop' + '/';
  const f = DR_CAPTURE.formatStackFrame;
  eq('capture-trace: a named frame renders as path:line:col (name)',
    f('    at roundTable (' + origin + 'content.js:1523:18)'), 'content.js:1523:18 (roundTable)');
  eq('capture-trace: an unnamed frame renders as an anonymous function',
    f('    at ' + origin + 'app/bus.js:399:9'),
    'app/bus.js:399:9 (anonymous function)');
  eq('capture-trace: an Object.<anonymous> frame keeps its function part',
    f('    at Object.<anonymous> (' + origin + 'x.js:1:2)'), 'x.js:1:2 (Object.<anonymous>)');
  eq('capture-trace: an async frame keeps the async prefix',
    f('    at async fetchIt (' + origin + 'y.js:3:4)'), 'y.js:3:4 (async fetchIt)');
  eq('capture-trace: a constructor frame keeps the new prefix',
    f('    at new Foo (' + origin + 'z.js:5:6)'), 'z.js:5:6 (new Foo)');
  eq('capture-trace: a frame from another origin keeps its URL',
    f('    at run (https://example.com/app.js:7:8)'), 'https://example.com/app.js:7:8 (run)');
  // V8 also writes frames with no location — a built-in, a promise
  // combinator — and a cut frame; each prints as it is.
  const passThrough = ['Error', '<script>alert(1)</script>', '',
    '    at new Promise (<anonymous>)', '    at Array.forEach (<anonymous>)',
    '    at async Promise.all (index 0)', '    at roundTable (' + origin + 'content.js:15'];
  eq('capture-trace: a line outside the frame shape prints as it is',
    passThrough.map(f), passThrough);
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
  const makeTable = (name, isGrid) => ({ _name: name, _isGrid: isGrid, _rows: [{ cells: [{ el: makeCellEl(false), text: '42' }] }] });
  function makeCellEl(marked) {
    return { classList: { contains: (c) => marked && c === SIMPLIFIED_CLASS } };
  }
  const adapterFor = (table) => ({
    isGrid: () => table._isGrid,
    getRows: () => table._rows.map((row) => ({
      getCells: () => row.cells.map((cell, c) => ({
        el: cell.el, isHeaderCell: false, columnIndex: c, columnSpan: 1,
        getDisplayedText: () => cell.text,
      })),
    })),
  });
  const makeModel = (tables) => ({
    getRegisteredTables: () => tables,
    getActiveTable: () => null,
    getErrorState: () => ({ hasError: false, count: 0, rows: [] }),
    getTableSettings: () => Object.assign({}, DR_DEFAULTS),
    getTableMaxMagnitude: () => null,
    getTableOriginalText: () => undefined,
  });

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
    state = collectCaptureState({ model: makeModel([native, grid]), adapterFor, placementFor: readTablePillboxPlacement });
  } finally {
    global.document.body = origBody;
  }
  eq('capture-state: a capture of two registered tables holds a placement record for each, with every field',
    state.tables.map((t) => t.placement && Object.keys(t.placement)),
    [['shown', 'hiddenReason', 'spot', 'drawnBox', 'tableBox', 'chain', 'chainCut'],
     ['shown', 'hiddenReason', 'spot', 'drawnBox', 'tableBox', 'chain', 'chainCut']]);
  eq('capture-state: each placement record holds its own table\'s box',
    state.tables.map((t) => t.placement.tableBox.top), [50, 300]);
  eq('capture-state: with no placement read passed in, every table records no placement',
    collectCaptureState({ model: makeModel([native]), adapterFor }).tables[0].placement, null);

  // A placement read that throws for the first table: that table holds a
  // null record and a warn row; its cells and the second table still
  // serialize.
  let thrownState;
  const rows = logRowsDuring(() => {
    thrownState = collectCaptureState({
      model: makeModel([native, grid]),
      adapterFor,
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
    model: makeModel([broken]),
    adapterFor: () => { throw new Error('walk failed'); },
    placementFor: () => ({ shown: true }),
  });
  eq('capture-state: a table whose cell walk throws keeps its placement record beside the error',
    [brokenState.tables[0].kind, brokenState.tables[0].placement], ['unknown', { shown: true }]);
})();

// --- The page entry holds the window's size and scroll offset ---

(function captureWire_pageHoldsTheWindow() {
  if (typeof globalThis.buildCaptureStateResponse !== 'function') return;
  const saved = ['innerWidth', 'innerHeight', 'scrollX', 'scrollY'].map((k) => global.window[k]);
  Object.assign(global.window, { innerWidth: 1280, innerHeight: 720, scrollX: 15, scrollY: 2400 });
  try {
    eq('capture-wire: the page entry holds the window\'s size and scroll offset',
      buildCaptureStateResponse(NO_PLACEMENT).page.viewport,
      { width: 1280, height: 720, scrollX: 15, scrollY: 2400 });
  } finally {
    ['innerWidth', 'innerHeight', 'scrollX', 'scrollY'].forEach((k, i) => { global.window[k] = saved[i]; });
  }
})();

// --- The capture file shows each placement record ---

(function captureRender_placementSection() {
  if (typeof globalThis.DR_CAPTURE !== 'object') return;
  const placement = {
    shown: false, hiddenReason: 'clipped',
    spot: { x: 893, y: 37 },
    drawnBox: null,
    tableBox: { top: 34, left: 100, width: 800, height: 300 },
    chain: [{ overflowX: 'hidden', overflowY: 'auto', position: 'sticky', transformed: true,
      box: { top: 100, left: 0, width: 1000, height: 600 } }],
    chainCut: true,
  };
  const table = (p) => ({ kind: 'native', settings: {}, maxMagnitude: null, rowCount: 1, columnCount: 1,
    cells: [{ row: 0, col: 0, role: 'td', text: '1', original: null }], placement: p });
  const makeState = (over) => Object.assign({
    captureFormat: CAPTURE_FORMAT,
    meta: { url: 'https://www.example.com/p', title: 'P', version: '2.1.80',
      platform: 'test', at: '2026-12-02T16:00:00.000Z' },
    mark: 'looks-wrong', remarks: '', detectionSettings: null,
    page: { url: 'https://www.example.com/p', title: 'P',
      viewport: { width: 1280, height: 720, scrollX: 0, scrollY: 2400 } },
    activeTableIndex: 0, tables: [table(placement), table(null)], lensPreview: null, fixtureSeed: null,
    sidebarSnapshot: null, errorState: { hasError: false, count: 0, rows: [] },
    log: { content: { rows: [], dropped: 0, limit: 50 }, sidebar: { rows: [], dropped: 0, limit: 50 } },
  }, over);
  const html = DR_CAPTURE.buildCaptureDocument({ state: makeState({}) });
  const section = (html.split('<h2>Table pillbox placement</h2>')[1] || '').split('</section>')[0];
  eq('capture-render: the placement section shows the window size and scroll offset',
    section.includes('1280 × 720, scrolled to x 0, y 2400'), true);
  eq('capture-render: the placement section shows a hidden table pillbox, and the reason computed at capture time on its own row',
    section.includes('<dt>Table pillbox</dt><dd>hidden</dd>') &&
      section.includes('<dt>Computed now</dt><dd>hide (clipped)</dd>'), true);
  eq('capture-render: each placement entry carries its number, kind, and bound marker',
    section.includes('<h3>#1 — native, bound</h3>') && section.includes('<h3>#2 — native</h3>'), true);
  eq('capture-render: the placement section shows the spot and the table box',
    section.includes('x 893, y 37') && section.includes('left 100, top 34, 800 × 300'), true);
  eq('capture-render: the placement section shows each box around the table with its overflow, position, and transform',
    section.includes('#1 overflow hidden / auto, position sticky, transformed, left 0, top 100, 1000 × 600'), true);
  eq('capture-render: the placement section shows a chain cut at the walk cap',
    section.includes('Cut at the walk cap.'), true);
  const noSize = DR_CAPTURE.buildCaptureDocument({ state: makeState({
    page: { viewport: { width: null, height: null, scrollX: 0, scrollY: 0 } },
  }) });
  eq('capture-render: a window with no recorded size renders each absent dimension as the absence glyph',
    noSize.includes('— × —, scrolled to x 0, y 0'), true);
  eq('capture-render: a table with no placement record renders the absence',
    section.includes('<p class="cap-empty">No placement record: the read failed.</p>'), true);
})();
