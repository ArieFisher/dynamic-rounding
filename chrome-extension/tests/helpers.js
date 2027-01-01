// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Helpers every piece of the suite may call: fake tables and grids, fake
// clicks, harnesses, and the like. The function declarations can be called
// from any piece, whatever the order list says. The constants and classes
// can be read by any piece after this one, which runs second. A new helper
// goes here; a test section goes in the piece for the area it tests.

// Takes the same arguments as new Function, but compiles in an empty context.
// The setup runs the content scripts in the global scope, so under
// new Function a name the test forgets to pass in would reach the real
// extension code; here it throws a ReferenceError and the test fails.
function isolatedFunction(...paramsAndBody) {
  const body = paramsAndBody.pop();
  return vm.compileFunction(body, paramsAndBody, { parsingContext: vm.createContext({}) });
}

// The number stretch over numStr where it starts at start in a cell's text.
function expectedNumberStretch(start, numStr, num) {
  return { kind: 'number', start, end: start + numStr.length, num };
}

// The number stretch of a number that takes currency padding.
function expectedCurrencyStretch(start, numStr, num) {
  return { ...expectedNumberStretch(start, numStr, num), takesPadding: true };
}

// The written text of each stretch of a classification of text, in order.
function stretchTexts(text, classification) {
  return classification.stretches.map((stretch) => text.slice(stretch.start, stretch.end));
}

// The text with every number in it rounded at offset -0.5 against the text's
// own max magnitude, each written back in its place.
function roundEveryNumberInText(text) {
  const matches = extractNumbersInText(text);
  const maxMag = findMaxMagnitude([matches.map((m) => m.num)]);
  let out = text;
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i];
    const rounded = roundValueSetAware(m.num, maxMag, -0.5, -0.5, 1);
    if (rounded === m.num) continue;
    out = out.substring(0, m.index) + formatNumber(rounded, m.numStr) + out.substring(m.index + m.numStr.length);
  }
  return out;
}

// The digits of each number extractNumbersInText finds in text, in order.
function numStrs(text) {
  return extractNumbersInText(text).map((m) => m.numStr);
}

// A pure cell's write: the one write-back over the cell's number span, with
// the characters around the span left in place.
function writePureCell(rounded, text) {
  const span = pureNumberSpan(text);
  return text.slice(0, span.index) + formatNumber(rounded, span.numStr) +
    text.slice(span.index + span.numStr.length);
}

// A text with each date written in its place as roundDate returns it, the
// way the table step's per-date patches write a date cell. A text holding an
// all-numeric or impossible date comes back unchanged.
function roundDateText(text, granularity, dates) {
  const list = dates || findDates(text);
  if (!list || list.some((d) => d.impossible || isAmbiguousDate(d))) return text;
  return list.reduceRight(
    (out, d) => out.slice(0, d.start) + roundDate(text, d, granularity) + out.slice(d.end), text);
}

const LADDER_OPTS = {
  simplifyFirstRow: false,
  simplifyFirstColumn: false,
  simplifyMixedPercent: true,
  simplifyMixedCurrency: true,
  simplifyDates: true,
  simplifyTimes: false,
};

const LADDER_OPTS_CURRENCY_OFF = Object.assign({}, LADDER_OPTS, { simplifyMixedCurrency: false });

// One cell at row 1, column 1 with no range expression, through the
// classification ladder.
function classifyAt(text, opts, extra) {
  return classifyCell(Object.assign({ text, rowIndex: 1, columnIndex: 1, ranges: null }, extra || {}), opts);
}

// A one-cell table's text after the ladder and the table step, with Times on
// at timeGranularity and Dates off, or null when the text does not change.
function roundTimeCell(text, timeGranularity) {
  const settings = Object.assign({}, DR_DEFAULTS, { simplifyDates: false, simplifyTimes: true, timeGranularity });
  const classifiedCell = { text, columnIndex: 1, classification: classifyAt(text, settings) };
  const [{ patches }] = tablePatches([classifiedCell], settings).patchedCells;
  return patches.length === 0 ? null : applyPatches(text, patches);
}

// The digits of each number in text that the classification ladder holds as
// written under settings, in order.
function heldNumbers(text, settings) {
  const { stretches } = classifyAt(text, settings);
  return extractNumbersInText(text)
    .filter((m) => !stretches.some((s) => s.kind === 'number' && s.start === m.index))
    .map((m) => m.numStr.replace(/^-/, ''));
}

// The texts of a one-column table after the ladder, the placement step, and
// the table step, the steps both table kinds run. The settings are the
// defaults with Times on, then settingsPatch. cellInputs[i], when given,
// holds cell i's extra ladder input (markup ranges, for example) as ladder,
// and its text pieces as pieces.
function simplifyColumn(texts, settingsPatch, cellInputs) {
  const settings = Object.assign({}, DR_DEFAULTS, { simplifyTimes: true }, settingsPatch);
  const classifiedCells = texts.map((text, i) => {
    const { ladder, pieces } = (cellInputs || [])[i] || {};
    const classification = classifyCell(
      Object.assign({ text, rowIndex: 1 + i, columnIndex: 1, ranges: null }, ladder), settings);
    const placed = pieces ? placeClassification(classification, { original: pieces, toFlat: null }) : classification;
    return { text, columnIndex: 1, classification: placed };
  });
  return tablePatches(classifiedCells, settings).patchedCells
    .map(({ classifiedCell, patches }) => applyPatches(classifiedCell.text, patches));
}

// The reader and the table step's patched cells for a delimited text.
function delimitedTableCells(text, settings) {
  const read = readDelimitedText(text);
  const cells = [];
  read.rows.forEach((row, rowIndex) => row.forEach((field, columnIndex) => {
    const fieldText = text.slice(field.start, field.end);
    const classification = classifyAt(fieldText, settings, { rowIndex, columnIndex });
    cells.push({
      text: fieldText, rowIndex, columnIndex, classification,
      delimited: { delimiter: read.delimiter, isQuoted: field.isQuoted },
    });
  }));
  return { read, patchedCells: tablePatches(cells, settings).patchedCells };
}

// A delimited text after the reader, the classification ladder, and the
// table step, with each field's patches moved to its place in the whole text.
function simplifyDelimitedText(text, settings) {
  const { read, patchedCells } = delimitedTableCells(text, settings);
  const patches = patchedCells.flatMap(({ classifiedCell, patches: cellPatches }) => {
    const field = read.rows[classifiedCell.rowIndex][classifiedCell.columnIndex];
    return cellPatches.map((patch) => ({ ...patch, index: patch.index + field.start }));
  });
  return applyPatches(text, patches);
}

// The starting column of each field of each row of a TSV text, with tabs
// expanded at tabWidth. Counts columns independently of fitTsvField so
// a tab-stop bug cannot make a before and after measurement agree.
function tsvColumnStarts(text, tabWidth) {
  const read = readDelimitedText(text, '\t');
  return read.rows.map((row) => {
    let column = 0;
    return row.map((field) => {
      const start = column;
      const fieldText = text.slice(field.start, field.end);
      const rendered = field.isQuoted ? '"' + fieldText + '"' : fieldText;
      for (const character of rendered) {
        if (character === '\t') column = (Math.floor(column / tabWidth) + 1) * tabWidth;
        else if (character === '\n') column = 0;
        else column++;
      }
      column = (Math.floor(column / tabWidth) + 1) * tabWidth;
      return start;
    });
  });
}

// A mock cell's one text piece, the way a page element holds its text: a
// text node child whose value reads and writes the cell's text. The placement
// step reads a native cell's text pieces, so a mock cell with no text node
// would hold no piece for a value to sit in. The node holds no link back to
// the cell: eq compares through JSON.stringify, which throws on a cycle.
function withTextPiece(cell) {
  cell.childNodes = [{
    nodeType: 3,
    get nodeValue() { return cell.textContent; },
    set nodeValue(v) { cell.textContent = v; cell.innerText = v; },
  }];
  return cell;
}

// True when the screen shows simplified values: a cell of the table carries
// the marker class. The table pillbox shows the on/off value instead
// (DR_MODEL.isTableOn), so a test of what a pass did to the screen reads this.
function showsSimplified(table) {
  return table.querySelectorAll('.dr-ext-rounded').length > 0;
}

function makeMockCell(tag, text) {
  return withTextPiece({
    tagName: tag.toUpperCase(),
    innerText: text,
    textContent: text,
    classList: { add: function(cls) { this._classes = this._classes || []; this._classes.push(cls); },
                 contains: function(cls) { return (this._classes||[]).includes(cls); } },
    dataset: {},
    title: '',
    _classes: [],
  });
}

function makeMockTable(rowsSpec, querySelectorResult) {
  // rowsSpec: array of arrays of {tag, text}
  // colSpan and rowSpan stand at 1 on every cell, as they do on a real table
  // cell; a spec entry naming one declares a merge.
  const rows = rowsSpec.map(rowSpec => ({
    cells: rowSpec.map(s => Object.assign(makeMockCell(s.tag, s.text), {
      colSpan: s.colSpan || 1,
      rowSpan: s.rowSpan === undefined ? 1 : s.rowSpan,
    }))
  }));
  return {
    rows,
    querySelector: function() { return querySelectorResult || null; },
    dataset: {},
  };
}

// A table of cells already built, one array of cells per row.
function makeTableOfCells(cellRows) {
  return { rows: cellRows.map((cells) => ({ cells })), querySelector: () => null, dataset: {} };
}

// A bare data cell and header cell holding one text piece, for the lens
// preview tests, which read a cell's tag and text alone.
function tdCell(text) {
  return withTextPiece({ tagName: 'TD', innerText: text, textContent: text });
}

function thCell(text) {
  return withTextPiece({ tagName: 'TH', innerText: text, textContent: text });
}

// A data cell the browser does not show: its rendered text is empty and its
// raw text holds the value.
function hiddenTdCell(rawText) {
  return Object.assign(makeMockCell('td', rawText), { innerText: '' });
}

// A data cell that answers checkVisibility as Chromium does. `undrawn` stands
// for content-visibility: auto on an ancestor that is off screen; `hiddenBy` is
// 'visibility', 'ancestor' (display: none or content-visibility: hidden around
// the cell), or 'own content-visibility'. withCellStyles supplies the last one's
// style.
function visibilityTdCell(rawText, { rendered = '', undrawn = false, hiddenBy = null } = {}) {
  return Object.assign(makeMockCell('td', rawText), {
    innerText: rendered,
    style: hiddenBy === 'own content-visibility' ? { contentVisibility: 'hidden' } : {},
    checkVisibility: ({ visibilityProperty = false, contentVisibilityAuto = false } = {}) =>
      hiddenBy !== 'ancestor'
      && !(visibilityProperty && hiddenBy === 'visibility')
      && !(contentVisibilityAuto && undrawn),
  });
}

// A display: contents cell: it has no box, so checkVisibility always returns
// false, and its row's state comes from visibilityTdCell's options.
function contentsTdCell(rawText, rowState, rowStyle) {
  const row = visibilityTdCell('', rowState);
  Object.assign(row.style, rowStyle);
  return Object.assign(visibilityTdCell(rawText, { hiddenBy: 'ancestor' }),
    { style: { display: 'contents' }, parentElement: row });
}

function withCellStyles(fn) {
  const saved = global.getComputedStyle;
  global.getComputedStyle = inlineStyleProbe.getComputedStyle;
  try { fn(); } finally { global.getComputedStyle = saved; }
}

// The pass's plan for a table under the given settings, with no write and
// no frozen max magnitude: { cells, maxMag }, one entry per cell, row-major.
function planTablePass(table, opts) {
  return simplifyTableCells(table, registryAdapter(table), opts, { frozenMaxMag: null, writes: 'none' });
}

// Simplify a table under the given settings the way the apply does: the
// settings land on the table first, so the re-apply pass reads them back.
// roundTable alone writes no settings.
function roundTableUnder(table, opts) {
  DR_MODEL.setTableSettings(table, opts, 'page');
  return roundTable(table, DR_MODEL.getTableSettings(table));
}

// Settings for a roundTable call with the first row and column simplified,
// every other switch off, and the given settings on top.
function roundTableOpts(patch) {
  return Object.assign({}, DR_DEFAULTS, {
    enabled: true, simplifyFirstRow: true, simplifyFirstColumn: true,
    simplifyDates: false, simplifyTimes: false, simplifyMixedPercent: false, simplifyMixedCurrency: false,
    offsetTop: -0.5, offsetOther: -0.5, numTop: 1, rangeExpr: '',
  }, patch);
}

function withCreateTreeWalker(fn) {
  global.document.createTreeWalker = function(cell) {
    let done = false;
    return {
      nextNode: function() {
        if (done) return null;
        done = true;
        // Return a fake text node whose nodeValue matches the cell text.
        return {
          nodeValue: cell.innerText,
          get nodeValue() { return this._val !== undefined ? this._val : cell.innerText; },
          set nodeValue(v) { cell.innerText = v; cell.textContent = v; this._val = v; }
        };
      }
    };
  };
  try { fn(); } finally { delete global.document.createTreeWalker; }
}

// The texts of a one-column table of dates after a pass with the date switch
// on at the given granularity, one text per row.
function roundDateColumn(texts, dateGranularity) {
  const table = makeMockTable(texts.map((text) => [{ tag: 'td', text }]));
  withCreateTreeWalker(() => roundTable(table, roundTableOpts({ simplifyDates: true, dateGranularity })));
  return table.rows.map((row) => row.cells[0].innerText);
}

// A tree walker that steps through a grid cell's text pieces in page order,
// for the length of fn.
function withGridPieceTreeWalker(fn) {
  const saved = global.document.createTreeWalker;
  global.document.createTreeWalker = (root) => {
    const nodes = gridCellTextPieces(root);
    return { nextNode() { return nodes.shift() || null; } };
  };
  try {
    fn();
  } finally {
    if (saved === undefined) delete global.document.createTreeWalker;
    else global.document.createTreeWalker = saved;
  }
}

// A row-header table shaped like Wikipedia's "List of James Bond films":
// every data row opens with <th scope="row">.
//   [<th>Dr. No</th>,     <td>59.5</td>,  <td>1234</td>]
//   [<th>Goldfinger</th>, <td>124.9</td>, <td>5678</td>]
// Columns: A = the <th>, B = the first <td>, C = the second <td>.
function runRowHeaderTable(optsOverrides) {
  let rows;
  withCreateTreeWalker(function() {
    const table = makeMockTable([
      [{ tag: 'th', text: 'Dr. No'     }, { tag: 'td', text: '59.5'  }, { tag: 'td', text: '1234' }],
      [{ tag: 'th', text: 'Goldfinger' }, { tag: 'td', text: '124.9' }, { tag: 'td', text: '5678' }],
    ]);
    roundTable(table, roundTableOpts(Object.assign(
      { simplifyDates: true, simplifyTimes: true, simplifyFirstColumn: false }, optsOverrides)));
    rows = table.rows.map(row => row.cells);
  });
  return rows;
}

function isRounded(cell) { return cell.classList.contains('dr-ext-rounded'); }

// Helper: build a mock anchor element that looks enough like a DOM <a> node
// for getMarkupRanges to consume.
function makeMockAnchor(text) {
  const anchor = {
    innerText: text,
    textContent: text,
    _isAnchor: true,
  };
  return anchor;
}

// Helper: build a mock text node that has a parentElement with optional anchor chain.
// If insideAnchor is an anchor object, parentElement.closest('a') returns it and
// cell.contains(anchor) returns true.
function makeMockTextNode(text, insideAnchor, cell) {
  const parentEl = insideAnchor
    ? {
        closest: (sel) => sel === 'a' ? insideAnchor : null,
      }
    : {
        closest: () => null,
      };
  return {
    nodeValue: text,
    parentElement: parentEl,
  };
}

// Build a mock cell for getMarkupRanges testing.
// anchors: array of anchor text strings that appear as <a> children
// outsideText: text in the cell that is NOT inside any anchor (null if none)
// cell.innerText = outsideText + anchor texts combined (as visible text)
// cell.contains(anchor): returns true for any anchor we built
function makeLinkCell(anchors, outsideText) {
  const anchorObjs = anchors.map(t => makeMockAnchor(t));
  const allText = (outsideText ? outsideText + ' ' : '') +
    anchorObjs.map(a => a.innerText).join(' ');
  const trimmed = allText.trim();

  const cell = {
    innerText: trimmed,
    textContent: trimmed,
    // querySelectorAll('a') returns the anchor objects we built
    querySelectorAll: (sel) => sel === 'a' ? anchorObjs : [],
    contains: (node) => anchorObjs.includes(node),
    // classList / dataset stubs so makeMockTable-level code will not crash
    classList: {
      _classes: [],
      add(cls) { this._classes.push(cls); },
      contains(cls) { return this._classes.includes(cls); },
    },
    dataset: {},
    title: '',
    tagName: 'TD',
  };

  // The text nodes in page order: anchor text sits inside its anchor, outside
  // text is bare.
  const textNodes = [];
  if (outsideText) {
    textNodes.push(makeMockTextNode(outsideText, null, cell));
  }
  for (const a of anchorObjs) {
    textNodes.push(makeMockTextNode(a.innerText, a, cell));
  }

  // withLinkCreateTreeWalker's stub returns these text nodes in order.
  cell._textNodes = textNodes;
  return cell;
}

// Override createTreeWalker to handle linkCell's _textNodes when present.
function withLinkCreateTreeWalker(fn) {
  global.document.createTreeWalker = function(cell) {
    // If the cell has pre-built textNodes (link cell), use those.
    const nodes = cell._textNodes ? [...cell._textNodes] : [];
    // Fallback for plain cells: single text node from innerText.
    if (nodes.length === 0 && cell.innerText) {
      nodes.push({ nodeValue: cell.innerText, parentElement: { closest: () => null } });
    }
    return {
      nextNode() {
        return nodes.shift() || null;
      }
    };
  };
  try { fn(); } finally { delete global.document.createTreeWalker; }
}

function makeTablePillboxTestCell(s) {
  const cell = {
    tagName: s.tag.toUpperCase(),
    innerText: s.text,
    textContent: s.text,
    innerHTML: s.text,
    classList: {
      _c: [],
      add(c) { this._c.push(c); },
      remove(c) { this._c = this._c.filter(x => x !== c); },
      contains(c) { return this._c.includes(c); },
    },
    dataset: {},
    title: '',
    querySelectorAll: () => [],
    removeAttribute() {},
  };
  return withTextPiece(cell);
}

/**
 * Build a minimal table DOM stub that showsSimplified, restoreTable, and
 * roundTable can consume, from one row of { tag, text } cell specs or an
 * array of such rows.
 */
function makeTablePillboxTestTable(rowsOrCells, extra) {
  // Detect whether caller passed flat [{tag,text}] or nested [[{tag,text}]].
  const rowSpecs = Array.isArray(rowsOrCells[0]) ? rowsOrCells : [rowsOrCells];
  const rows = rowSpecs.map(rowSpec => ({ cells: rowSpec.map(makeTablePillboxTestCell) }));
  const cells = rows.flatMap(r => r.cells);  // all cells, for querySelector helpers

  const table = Object.assign({
    tagName: 'TABLE',
    rows,
    dataset: {},
    _cells: cells,
    // classList on the table itself — used by flashActiveTable
    classList: {
      _c: [],
      add(c)      { this._c.push(c); },
      remove(c)   { this._c = this._c.filter(x => x !== c); },
      contains(c) { return this._c.includes(c); },
    },
    // offsetWidth access in flashActiveTable triggers reflow; just ignore it
    get offsetWidth() { return 0; },
    // querySelector('.dr-ext-rounded') — used by applyTableSettings's menu-label check
    querySelector(sel) {
      if (sel === '.dr-ext-rounded') {
        return this._cells.find(c => c.classList.contains('dr-ext-rounded')) || null;
      }
      return null;
    },
    // querySelectorAll('.dr-ext-rounded') — used by showsSimplified; '*'
    // — used by restoreTable / resetTable to find cells with a record
    querySelectorAll(sel) {
      if (sel === '.dr-ext-rounded') {
        return this._cells.filter(c => c.classList.contains('dr-ext-rounded'));
      }
      if (sel === '*') return this._cells;
      return [];
    },
    getBoundingClientRect() {
      return { top: 100, right: 500, bottom: 200, left: 100 };
    },
  }, extra || {});

  return table;
}

// A planted record holds the view's fields alone, so the view's teardown runs
// on it unchanged: the view's resize observer never observed a planted table.
// views is the view's map from table to its view record.
function tablePillboxButtons(views) {
  return {
    has: (table) => views.has(table),
    get: (table) => (views.has(table) ? views.get(table).button : undefined),
    set: (table, button) => views.set(table, {
      button, checkTimer: null,
    }),
    delete: (table) => views.delete(table),
  };
}

const tablePillboxes = tablePillboxButtons(tablePillboxViews);

// A stand-in for the view's one resize observer. It records the tables it
// observes, so a test reads which tables the observer would report, and holds
// the callback it was built with, so a test runs one resize callback.
function withTablePillboxResizeObserver(fn) {
  const savedObserver = global.ResizeObserver;
  const savedViewObserver = tablePillboxResizeObserver;
  const observed = new Set();
  const callbacks = [];
  let disconnects = 0;
  global.ResizeObserver = class {
    constructor(callback) { callbacks.push(callback); }
    observe(table) { observed.add(table); }
    unobserve(table) { observed.delete(table); }
    disconnect() { observed.clear(); disconnects++; }
  };
  tablePillboxResizeObserver = null;
  try {
    fn({
      observed,
      resize: () => callbacks[0](),
      observerCount: () => callbacks.length,
      disconnectCount: () => disconnects,
    });
  } finally {
    tablePillboxResizeObserver = savedViewObserver;
    global.ResizeObserver = savedObserver;
  }
}

// Plants button as the table's table pillbox, positions it, removes the
// planted record again, and clears the placement checks' wait.
function positionPlantedTablePillbox(table, button) {
  tablePillboxes.set(table, button);
  try {
    positionTablePillbox(table);
  } finally {
    clearTimeout(tablePillboxViews.get(table).checkTimer);
    tablePillboxes.delete(table);
  }
}

// Plants a fake button as the table's table pillbox, so redrawTablePillbox
// finds it, and returns the button.
function injectTablePillboxEntry(table) {
  const button = makeTablePillboxButton();
  tablePillboxes.set(table, button);
  return button;
}

function makeTablePillboxButton() {
  return Object.assign(makeFakeElement('button'), { type: 'button', className: 'dr-ext-table-pillbox' });
}

// ---------------------------------------------------------------------------
// isDataTable: the data test
// ---------------------------------------------------------------------------
//
// isDataTable(table) runs the data test; docs/vocabulary.md states the rule.
//
// The cell texts of a month calendar: a title row, a weekday row, and six
// weeks. The 31-day month opens on its third weekday, after the previous
// month's 29 and 30; days outside the month read as their number, or as blank
// with blankOutside. dayText writes each day's cell text.
function calendarMonthRows({ blankOutside = false, dayText = String } = {}) {
  const outside = (day) => (blankOutside ? '' : dayText(day));
  const days = [outside(29), outside(30)];
  for (let day = 1; day <= 31; day++) days.push(dayText(day));
  for (let day = 1; days.length < 42; day++) days.push(outside(day));
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7));
  return [['', 'December 2026', ''], ['S', 'M', 'T', 'W', 'T', 'F', 'S'], ...weeks];
}

// Helper: build a minimal table stub for isDataTable.
// rowsSpec: array of arrays of textContent strings.
function makeIsDataTable(rowsSpec) {
  return {
    rows: rowsSpec.map(rowTexts => ({
      cells: rowTexts.map(text => withTextPiece({ textContent: text }))
    }))
  };
}

// A reactive multi-segment cell mock: unlike makeSuperscriptCell (used by the
// static AC tests above), writing a text node's nodeValue here also updates
// cell.innerText/textContent/innerHTML, so getText() sees the post-round
// shortened text the way a real DOM element would.
function makeReactiveCell(segments) {
  const cell = {
    tagName: 'TD',
    dataset: {},
    title: '',
    classList: {
      _c: [],
      add(x) { this._c.push(x); },
      contains(x) { return this._c.includes(x); },
      remove(x) { this._c = this._c.filter((y) => y !== x); },
    },
    querySelectorAll: (sel) => (sel === 'a' && cell._anchor ? [cell._anchor] : []),
    querySelector: (sel) => (sel === 'sup' && segments.some((s) => s.inSup) ? { tagName: 'SUP' } : null),
    removeAttribute() {},
    contains(el) { return el === cell._anchor; },
  };
  const refresh = () => {
    const joined = segments.map((s) => s.text).join('');
    cell.innerText = joined;
    cell.textContent = joined;
    cell.innerHTML = joined;
  };
  cell._textNodes = segments.map((seg) => {
    let parent;
    if (seg.inSup) {
      parent = { tagName: 'SUP', parentNode: cell, parentElement: cell };
    } else if (seg.inAnchor) {
      const anchorEl = cell._anchor || (cell._anchor = { tagName: 'A', closest: (sel) => (sel === 'a' ? cell._anchor : null) });
      parent = anchorEl;
    } else {
      parent = { closest: () => null, tagName: 'TD' };
    }
    return {
      get nodeValue() { return seg.text; },
      set nodeValue(v) { seg.text = v; refresh(); },
      parentNode: parent,
      parentElement: parent,
    };
  });
  refresh();
  return cell;
}

function withReactiveCreateTreeWalker(fn) {
  const saved = global.document.createTreeWalker;
  global.document.createTreeWalker = function (cell) {
    const nodes = cell._textNodes ? [...cell._textNodes] : [];
    return { nextNode() { return nodes.shift() || null; } };
  };
  try {
    fn();
  } finally {
    if (saved === undefined) delete global.document.createTreeWalker;
    else global.document.createTreeWalker = saved;
  }
}

// Test page Table 21. A cell whose markup carries line breaks
// and indentation around its text: the browser collapses them in the
// rendered text the classifier reads, and the patch writer counts positions in
// the flat text, where they remain. The rendered read below collapses the
// flat text the way the browser does.
function makePrettyPrintedCell(segments) {
  const cell = makeReactiveCell(segments);
  Object.defineProperty(cell, 'innerText', {
    get() { return segments.map((s) => s.text).join('').replace(/\s+/g, ' ').trim(); },
    set() {},
  });
  return cell;
}

// A native table's pure, date, and time cells take the same
// three steps as every other cell — classify, place, patch. A value whose
// characters sit in one text piece rounds through the patch writer, with its
// rendered position converted to the flat text. A value that crosses a piece
// boundary stays unchanged with a debug row:
// no writer spreads characters across pieces.
function nativeOnePieceOpts() {
  return Object.assign({}, DR_DEFAULTS, {
    enabled: true, simplifyFirstRow: true, simplifyFirstColumn: true,
    offsetTop: -0.5, offsetOther: -0.5, numTop: 1, rangeExpr: '',
  });
}

// A hidden sort key ahead of the value: the rendered text leaves it out and
// the flat text holds it, so the two differ in more than whitespace. The
// value sits in the one piece that holds it, and the sort key keeps its text.
function makeSortKeyCell(segments, rendered) {
  const cell = makeReactiveCell(segments);
  Object.defineProperty(cell, 'innerText', { get() { return rendered(); }, set() {} });
  return cell;
}

// The one box rule: an element's box starts at `initial` (zero where a field
// is missing), a test changes it with setBox, and getBoundingClientRect
// reports it as makeBoxRect does.
function giveBox(el, initial) {
  let box = Object.assign({ left: 0, top: 0, width: 0, height: 0 }, initial);
  el.setBox = (next) => { box = Object.assign({}, box, next); };
  el.getBoundingClientRect = () => makeBoxRect(box.top, box.left, box.width, box.height);
  return el;
}

// One fake element for every fake page: it keeps what a control under test
// writes (attributes, classes, children with a parent link, listeners, dataset
// values) and a box size a test sets with setBox. Every fake page builds its
// elements here, so one listener and child rule serves them all.
function makeFakeElement(tagName, opts) {
  const options = opts || {};
  const listeners = {};
  const onceFns = new Set();
  const classes = options.classes || new Set();
  const attributes = {};
  let ownText = '';
  let html = '';
  const el = {
    tagName: tagName ? tagName.toUpperCase() : 'DIV',
    type: '', className: '',
    style: {}, value: '', checked: false, disabled: false,
    children: [], parentElement: null, parentNode: null,
    _listeners: listeners,
    addEventListener(type, fn, listenerOptions) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
      if (listenerOptions && listenerOptions.once) onceFns.add(fn);
    },
    removeEventListener(type, fn) {
      listeners[type] = (listeners[type] || []).filter((registered) => registered !== fn);
      onceFns.delete(fn);
    },
    // fire drives a captured listener the way a real control event would; a
    // listener added with once is removed before it runs.
    fire(type, evt) {
      (listeners[type] || []).slice().forEach((fn) => {
        if (onceFns.has(fn)) el.removeEventListener(type, fn);
        fn(evt);
      });
    },
    dispatchEvent(evt) { el.fire(evt.type, evt); },
    listenerCount(type) { return (listeners[type] || []).length; },
    classList: {
      add(cls) { classes.add(cls); },
      remove(cls) { classes.delete(cls); },
      contains(cls) { return classes.has(cls); },
      toggle(cls, force) {
        const shouldHave = force === undefined ? !classes.has(cls) : !!force;
        if (shouldHave) classes.add(cls); else classes.delete(cls);
        return shouldHave;
      },
    },
    // A page stores a dataset value as text, so a write of undefined reads back as "undefined".
    dataset: new Proxy({}, { set(target, key, value) { target[key] = String(value); return true; } }),
    appendChild(child) {
      if (child.parentElement && child.parentElement.removeChild) child.parentElement.removeChild(child);
      el.children.push(child);
      child.parentElement = el;
      child.parentNode = el;
      return child;
    },
    removeChild(child) {
      const at = el.children.indexOf(child);
      if (at !== -1) el.children.splice(at, 1);
      child.parentElement = null;
      child.parentNode = null;
      return child;
    },
    remove() { if (el.parentElement) el.parentElement.removeChild(el); },
    // A closed shadow root, which only a test reaches, as el.shadow.
    attachShadow() { el.shadow = makeFakeElement(); return el.shadow; },
    contains(node) {
      return node === el ||
        el.children.some((child) => child === node || (typeof child.contains === 'function' && child.contains(node)));
    },
    querySelectorAll() { return []; },
    matches() { return false; }, closest() { return null; },
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return name in attributes ? attributes[name] : null; },
    hasAttribute(name) { return name in attributes; },
    removeAttribute(name) { delete attributes[name]; },
  };
  // The text of an element is the text written to it followed by its
  // children's text; a write replaces the children, as in a page.
  Object.defineProperty(el, 'textContent', {
    configurable: true,
    get() { return ownText + el.children.map((c) => c.textContent).join(''); },
    set(value) { el.children.length = 0; ownText = String(value); },
  });
  Object.defineProperty(el, 'innerHTML', {
    configurable: true,
    get() { return html; },
    set(value) { html = value; el.children.length = 0; ownText = ''; },
  });
  return giveBox(el);
}

// A cell whose text is text and that holds no element, so a query for a
// superscript finds none. The innerHTML write comes first because it clears
// the element's text.
function makeFakeTextCell(text) {
  return Object.assign(makeFakeElement('td'), {
    innerHTML: text, innerText: text, textContent: text, title: '', querySelector: () => null,
  });
}

function createTablePillboxWithSpies(table) {
  let buttonEl;
  withTablePillboxDocumentMock((appendedToBody) => {
    tablePillboxStyleInjected = false;
    registerDataTable(table);
    buttonEl = appendedToBody.find(e => e.tagName === 'BUTTON');
  });
  return buttonEl;
}

// Simulate one touch tap on a button element: the press, its end, and the click.
function fireTouchTap(buttonEl) {
  buttonEl.fire('pointerdown', { pointerType: 'touch', button: 0 });
  buttonEl.fire('pointerup', { pointerType: 'touch' });
  withCreateTreeWalker(function () { buttonEl.fire('click', { stopPropagation() {} }); });
}

// The lens control builds its own elements, so a test reaches each by its class.
function lensControlPart(wrapEl, className) {
  return wrapEl.children.find((el) => el.className === className);
}

// The height of every fake div on the page below, the lens popover's host included.
const LENS_POPOVER_TEST_HEIGHT = 56;

/**
 * Run a test on two registered tables, each on and with a real table pillbox, on
 * a fake page whose timers wait. Table A starts as the active table. The body
 * receives:
 *   - a and b: { table, button } for each table.
 *   - popover(): the lens popover's host element, or null when none is open.
 *   - hover(a): a mouse that stays on a table's table pillbox past the open delay.
 *   - lensPart(className): one element of the open lens popover's lens control.
 *   - lensLabels(): the open lens popover's two lens labels, top and other.
 *   - thumb(which): its 'top' or 'other' thumb.
 *   - press(thumb, key): an arrow key on a thumb.
 *   - wait(ms): run each timer set for ms that is not cleared.
 *   - firePage(type, evt): an event on the document.
 *   - published: each [topic, payload] published, in order.
 */
function withLensPopoverPage(body) {
  const saved = { document: global.document, setTimeout: global.setTimeout, clearTimeout: global.clearTimeout,
    publish: DR_BUS.publish, active: activeTable };
  const page = makeFakeElement('body');
  const doc = Object.assign(makeFakeElement('document'), {
    body: page, head: makeFakeElement('head'),
    createElement: (tag) => giveBox(makeFakeElement(tag), { height: tag === 'div' ? LENS_POPOVER_TEST_HEIGHT : 0 }),
  });
  const timers = [];
  const published = [];
  global.document = doc;
  global.setTimeout = (fn, ms) => timers.push({ fn, ms });
  global.clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].fn = null; };
  const addTable = () => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
      [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
    ]);
    registerDataTable(table);
    return { table, button: page.children[page.children.length - 1] };
  };
  const popover = () => page.children.find((el) => el.shadow) || null;
  const cardParts = () => popover().shadow.children[0].children;
  const lensPart = (className) => lensControlPart(cardParts()[1], className);
  const wait = (ms) => {
    for (const timer of timers.filter((t) => t.fn && t.ms === ms)) {
      const { fn } = timer;
      timer.fn = null;
      fn();
    }
  };
  const a = addTable();
  const b = addTable();
  withCreateTreeWalker(() => {
    for (const { table } of [b, a]) DR_BUS.publish('intent:toggleTable', { table });
  });
  DR_BUS.publish = (topic, payload) => { published.push([topic, payload]); saved.publish(topic, payload); };
  try {
    withCreateTreeWalker(() => body({
      a, b, popover, published, lensPart, wait,
      lensLabels: () => [cardParts()[0], cardParts()[2]],
      hover({ button }) {
        button.fire('pointerenter', { pointerType: 'mouse' });
        wait(LENS_POPOVER_OPEN_DELAY_MS);
      },
      thumb: (which) => lensPart('dual-thumb ' + which),
      press: (thumb, key) => thumb.fire('keydown', { key, preventDefault() {} }),
      firePage: (type, evt) => doc.fire(type, evt),
    }));
  } finally {
    DR_BUS.publish = saved.publish;
    for (const { table } of [a, b]) {
      removeTablePillbox(table);
      DR_MODEL.unregisterTable(table);
    }
    activeTable = saved.active;
    global.document = saved.document;
    global.setTimeout = saved.setTimeout;
    global.clearTimeout = saved.clearTimeout;
  }
}

// A mock cell built from segments in page order, each
// { text, inSup, styledSup }: a segment with inSup sits in a <sup> element, one
// with styledSup in a span styled vertical-align: super, and any other directly
// in the cell.
function makeSuperscriptCell(segments) {
  const hasSup = segments.some(s => s.inSup);
  const fullText = segments.map(s => s.text).join('');

  const cell = {
    innerText: fullText,
    textContent: fullText,
    innerHTML: fullText,   // good-enough stub; the native record stores it
    classList: {
      _classes: [],
      add(cls) { this._classes.push(cls); },
      contains(cls) { return this._classes.includes(cls); },
    },
    dataset: {},
    title: '',
    tagName: 'TD',
    // querySelectorAll → no <a> or <code>, so getMarkupRanges holds nothing
    querySelectorAll: () => [],
    // querySelector('sup') → truthy iff any segment is inside <sup>
    querySelector: (sel) => sel === 'sup' && hasSup ? { tagName: 'SUP' } : null,
  };

  const textNodes = segments.map(seg => {
    let parentNode;
    if (seg.inSup) {
      // A fake <sup> element: tagName matches SUPERSCRIPT_TAG ('SUP'), parent is cell
      const supEl = { tagName: 'SUP', parentNode: cell, parentElement: cell };
      parentNode = supEl;
    } else if (seg.styledSup) {
      // A span the page raises through its style alone; inlineStyleProbe reports it.
      parentNode = { tagName: 'SPAN', style: { verticalAlign: 'super' }, parentNode: cell, parentElement: cell };
    } else {
      // Direct child of the cell — the ancestor walk hits cell immediately and stops
      parentNode = cell;
    }
    return {
      nodeValue: seg.text,
      parentNode,
      parentElement: parentNode,
    };
  });

  cell._textNodes = textNodes;
  return cell;
}

// Override createTreeWalker to dispatch on _textNodes when present (same
// contract as withLinkCreateTreeWalker but aware of superscript nodes).
function withSupCreateTreeWalker(fn) {
  global.document.createTreeWalker = function(cell) {
    const nodes = cell._textNodes ? [...cell._textNodes] : [];
    if (nodes.length === 0 && cell.innerText) {
      // Fallback: single text node, parent is cell (no <sup> ancestor)
      nodes.push({ nodeValue: cell.innerText, parentNode: cell, parentElement: cell });
    }
    return {
      nextNode() { return nodes.shift() || null; }
    };
  };
  try { fn(); } finally { delete global.document.createTreeWalker; }
}

// Standard opts for the exponent tests.
const supTestOpts = roundTableOpts({
  simplifyMixedCurrency: true, simplifyMixedPercent: true, simplifyDates: true,
});

// segments: [{text, inSup?, inAnchor?}]
// Returns a cell mock whose _textNodes drive withSupCreateTreeWalker.
function makeExtractedCell(segments) {
  const fullText = segments.map(s => s.text).join('');
  const cell = {
    innerText: fullText,
    textContent: fullText,
    innerHTML: fullText,
    classList: {
      _classes: [],
      add(cls) { this._classes.push(cls); },
      contains(cls) { return this._classes.includes(cls); },
    },
    dataset: {},
    title: '',
    tagName: 'TD',
    querySelectorAll: () => [],
    querySelector: (sel) => sel === 'sup' && segments.some(s => s.inSup) ? { tagName: 'SUP' } : null,
  };
  const textNodes = segments.map(seg => {
    let parentNode;
    if (seg.inSup) {
      parentNode = { tagName: 'SUP', parentNode: cell, parentElement: cell };
    } else {
      parentNode = cell;
    }
    return { nodeValue: seg.text, parentNode, parentElement: parentNode };
  });
  cell._textNodes = textNodes;
  return cell;
}

// Build a minimal mock cell element. The column-0 width probe reads its width.
function makeGridCell(text, width) {
  return withTextPiece({
    textContent: text,
    offsetWidth: (width === undefined ? 100 : width),
    children: [],
    nodeType: 1,
  });
}

// Build a minimal mock row element from { text, width } cell specs. looksLikeGrid
// does not read the row's height; the height is present only to prove it is
// ignored.
function makeGridRow(cellSpecs, className, height) {
  const cls = (className === undefined ? 'row' : className);
  const cells = cellSpecs.map(s => makeGridCell(s.text, s.width));
  return {
    className: cls,
    children: cells,
    // A plain array works: detection reads children.length and passes
    // row.children to Array.from.
    nodeType: 1,
    offsetHeight: (height === undefined ? 20 : height),
  };
}

// Build a minimal mock container element, holding rows from makeGridRow, that
// can be passed to looksLikeGrid.
function makeGridContainer(rows, display, role, className) {
  const disp = (display === undefined ? 'flex' : display);
  const cls  = (className === undefined ? '' : className);
  const container = {
    children: rows,
    tagName: 'DIV',
    className: cls,
    getAttribute: function(attr) {
      if (attr === 'role') return role || null;
      return null;
    },
    matches(selector) {
      return !!role && selector.split(',').some((part) => part.trim() === `[role="${role}"]`);
    },
    classList: {
      _c: [],
      add(c)      { this._c.push(c); },
      remove(c)   { this._c = this._c.filter(x => x !== c); },
      contains(c) { return this._c.includes(c); },
    },
    nodeType: 1,
    // parentElement / parentNode used by findTargetTable walk-up, not looksLikeGrid
    parentElement: null,
    parentNode: null,
  };
  // Install a per-element getComputedStyle stub so we can control display per element.
  // looksLikeGrid reads getComputedStyle(el) for the container through the
  // default style probe.
  // We install it on the global window stub contextually within the test via a
  // wrapper — see withGridComputedStyle helper below.
  container._display = disp;
  return container;
}

/**
 * Temporarily override the global getComputedStyle (bare, not window.getComputedStyle)
 * to return a given display value for a specific element, then restore it after fn().
 *
 * With no opts.styleProbe, looksLikeGrid reads the default style probe, which
 * calls bare `getComputedStyle(el)` — in the Node eval environment this
 * resolves to `globalThis.getComputedStyle`, so we must patch that, not
 * `window.getComputedStyle`.
 *
 * If the queried element is `targetEl`, returns {display: displayVal}.
 * Otherwise returns {display:'block', visibility:'visible'}.
 */
function withGridComputedStyle(targetEl, displayVal, fn) {
  const origGlobal = global.getComputedStyle;
  global.getComputedStyle = function(el) {
    if (el === targetEl) return { display: displayVal };
    return { display: 'block', visibility: 'visible' };
  };
  try { fn(); } finally { global.getComputedStyle = origGlobal; }
}

/**
 * Build a mock element suitable for the findTargetTable walk-up.
 * Provides: parentElement, classList, nodeType.
 */
function makeWalkEl(opts) {
  // opts: { display, className, role, rows, initialClasses }
  const disp = opts.display || 'flex';
  const rows = opts.rows || (function() {
    // Default: a grid with 5 rows, numeric content, uniform col-0 widths
    return [
      makeGridRow([{text:'Name',width:100},{text:'1234'}], 'row', 20),
      makeGridRow([{text:'Foo',width:100},{text:'5678'}], 'row', 20),
      makeGridRow([{text:'Bar',width:100},{text:'9012'}], 'row', 20),
      makeGridRow([{text:'Qux',width:100},{text:'3456'}], 'row', 20),
      makeGridRow([{text:'Etc',width:100},{text:'7890'}], 'row', 20),
    ];
  }());
  const el = {
    tagName: 'DIV',
    className: opts.className || '',
    getAttribute: function(attr) { return attr === 'role' ? (opts.role || null) : null; },
    classList: {
      _c: (opts.initialClasses || []).slice(),
      add(c)      { if (!this._c.includes(c)) this._c.push(c); },
      remove(c)   { this._c = this._c.filter(x => x !== c); },
      contains(c) { return this._c.includes(c); },
    },
    children: rows,
    nodeType: 1,
    parentElement: null,
    parentNode: null,
    // getBoundingClientRect — needed by positionTablePillbox when createTablePillbox
    // fires its deferred setTimeout; return a zero-area rect so the table pillbox hides.
    getBoundingClientRect: function() { return { width: 0, height: 0, top: 0, right: 0, bottom: 0, left: 0 }; },
    _display: disp,
  };
  return el;
}

/**
 * Run findTargetTable with a controlled getComputedStyle that returns the
 * stored _display for each element in the `elements` array, and a patched
 * document.createElement / document.body so createTablePillbox doesn't throw.
 */
function withFindTargetEnv(elements, fn) {
  const origGetCS = global.window.getComputedStyle;
  const origGetCSGlobal = global.getComputedStyle;
  const origDocument = global.document;

  // Patch the bare getComputedStyle global (called by the default style probe,
  // which looksLikeGrid reads) to use each element's _display property. Also
  // patch window.getComputedStyle (used by positionTablePillbox) as a courtesy,
  // though it is not exercised in walk-up tests.
  global.getComputedStyle = function(el) {
    if (el && el._display !== undefined) return { display: el._display };
    return { display: 'block', visibility: 'visible' };
  };
  global.window.getComputedStyle = global.getComputedStyle;

  global.document = Object.assign({}, origDocument, {
    createElement: (tag) => makeFakeElement(tag),
    body: {
      appendChild: () => {},
      observe: () => {},
      // findTargetTable compares each node with the body of opts.doc or of the
      // global document.
    },
    addEventListener: () => {},
    querySelectorAll: () => [],
    readyState: 'complete',
    head: null,
    documentElement: { appendChild: () => {} },
  });

  try { fn(); } finally {
    global.window.getComputedStyle = origGetCS;
    global.getComputedStyle = origGetCSGlobal;
    global.document = origDocument;
  }
}

// The tables the load-time scan registers under `root`: the element the
// nomination step selects in each nest, in the table scan's order.
function scannedHandles(root, opts = {}) {
  return scanTables(root, opts).filter(({ outcome }) => outcome === 'selected').map(({ selected }) => selected);
}

// A host holding a native table whose North row holds a grid in its last
// cell. Both tables pass the data test. Invented values.
function makeGridInNativeCell() {
  const grid = rwDrawTable('grid', [
    { part: 'body', rows: [['Q1', '1,234'], ['Q2', '3,587']], grouped: true },
  ]).table;
  const nativeTable = rwDrawTable('native', [
    { part: 'head', rows: [[
      { pieces: 'Region', header: 'col' }, { pieces: '2023', header: 'col' },
      { pieces: 'By quarter', header: 'col' },
    ]] },
    { part: 'body', rows: [['North', '4,821', ''], ['South', '2,734', '']], grouped: true },
  ]).table;
  const holdingCell = nativeTable.rows[1].cells[2];
  rwSetChildren(holdingCell, [grid]);
  return {
    host: rwEl('div', {}, [nativeTable]), nativeTable, grid, holdingCell,
    // The native table's South row number cell and the grid's Q2 number cell.
    nativeCell: nativeTable.rows[2].cells[1],
    gridCell: dgDescendantsMatching(grid, '[role="row"]')[1].children[1],
  };
}

// A role-bearing element whose own class carries no vendor token, so the
// geometry probe's vendor short-circuit stays out of these cases.
function makeRoleBearingNest(rows) {
  return makeDgNode('DIV', 'plain-role-grid', 'grid', rows);
}

// A counting stand-in for the layout reads. Only the geometry probe reads
// layout during a right-click resolution, so a resolution that leaves this
// count at zero came from an earlier step. The returned values keep the
// geometry probe working when a case does reach it.
function makeCountingStyleProbe() {
  const probe = {
    calls: 0,
    // Reads only the geometry probe makes: the display value and widths. The
    // artifact filter reads position and left through the same port.
    layoutReads: 0,
    getComputedStyle(el) {
      probe.calls++;
      return {
        get display() { probe.layoutReads++; return 'flex'; },
        visibility: 'visible', position: 'static', left: '', verticalAlign: '',
      };
    },
    getOffsetWidth(el) {
      probe.calls++;
      probe.layoutReads++;
      return (el && typeof el.offsetWidth === 'number') ? el.offsetWidth : -1;
    },
  };
  return probe;
}

// Helper: build a minimal native-table stub that NativeTableAdapter can wrap.
// el.rows is an array of row objects with .cells arrays of cell elements.
// Each cell has .innerText, .textContent, .tagName, .classList, .dataset,
// .innerHTML, .querySelector (for compatibility with roundTable internals).
function makeNativeTableEl(rowsSpec) {
  // rowsSpec: array of arrays of { tag, text }
  const el = {
    tagName: 'TABLE',
    rows: rowsSpec.map(rowSpec => ({
      cells: rowSpec.map(s => withTextPiece({
        tagName: (s.tag || 'td').toUpperCase(),
        innerText: s.text,
        textContent: s.text,
        innerHTML: s.text,
        classList: {
          _c: [],
          add(c) { if (!this._c.includes(c)) this._c.push(c); },
          remove(c) { this._c = this._c.filter(x => x !== c); },
          contains(c) { return this._c.includes(c); },
        },
        dataset: {},
        title: '',
        querySelector: () => null,
        querySelectorAll: () => [],
      }))
    })),
    dataset: {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  return el;
}

/**
 * Create a plain-object Text node (nodeType 3) with a live nodeValue.
 * A walk over a cell's text pieces reads it by its nodeType.
 */
function makeTextNode(value) {
  return {
    nodeType: 3,
    nodeValue: value,
    childNodes: null,   // text nodes have no children; visit() guards on childNodes
  };
}

// Create a plain-object Element node (nodeType 1) that can contain childNodes.
function makeElementNode(className, childNodes) {
  const cls = className || '';
  const kids = childNodes || [];
  return {
    nodeType: 1,
    className: cls,
    childNodes: kids,
    children: kids.filter(n => n.nodeType === 1),
    dataset: {},
    get textContent() {
      const join = (node) => (node.nodeType === 3 ? node.nodeValue : (node.childNodes || []).map(join).join(''));
      return join(this);
    },
    // Real DOM elements expose removeAttribute; the cell object's restore
    // calls it to drop the extension's hover text from a cell whose page set
    // none. No-op in the stub.
    removeAttribute() {},
    classList: (() => {
      const c = [];
      return {
        _c: c,
        add(x)      { if (!c.includes(x)) c.push(x); },
        remove(x)   { const i = c.indexOf(x); if (i >= 0) c.splice(i, 1); },
        contains(x) { return c.includes(x); },
      };
    })(),
  };
}

/**
 * Create a div-grid cell element that wraps a single Text node.
 * The text node is accessible via cell.childNodes[0].
 */
function makeGridCellWithTextNode(text) {
  const tn = makeTextNode(text);
  const cell = makeElementNode('', [tn]);
  return cell;
}

/**
 * Build a complete div-based grid suitable for GridAdapter consumption.
 *
 * Returns { wrapperEl, rowEls, cellEls } so tests can inspect individual rows/cells.
 * rowData holds each row's cell texts.
 */
function makeGridWrapper(rowData, opts) {
  const options = opts || {};
  const useDataRow = options.useDataRow !== false;   // default true
  const useDgClasses = !!options.useDgClasses;

  const rowEls = [];
  const allCellEls = [];

  rowData.forEach(function(cellTexts, rowIndex) {
    const cellEls = cellTexts.map(function(text) {
      const cell = makeGridCellWithTextNode(text);
      if (useDgClasses) {
        cell.classList.add('dg--cell');
        // querySelectorAll('.dg--cell') on a row element must return child cells
        // — we attach it on the row below after building it.
      }
      allCellEls.push(cell);
      return cell;
    });

    const row = makeElementNode(useDgClasses ? 'dg--virtual-row' : 'row', cellEls);
    if (useDataRow) {
      row.dataset = { row: String(rowIndex) };
    } else {
      row.dataset = {};
    }
    row.children = cellEls;

    // querySelectorAll stubs on the row element (used by GridAdapter._getCellEls)
    row.querySelectorAll = function(sel) {
      if (useDgClasses && sel === '.dg--cell') return cellEls;
      return [];
    };

    rowEls.push(row);
  });

  // The wrapper element acts as both the grid root and the scroll container
  // (single-pane: no known library selectors → _getScrollContainer returns this.el)
  const wrapper = makeElementNode(options.className || 'grid-wrapper', rowEls);
  wrapper.tagName = 'DIV';
  wrapper.children = rowEls;

  // querySelectorAll stubs on the wrapper (used by GridAdapter._getScrollContainer
  // and _getRowEntries / _getPinnedPane)
  wrapper.querySelector = function(sel) { return null; };   // no sub-containers
  wrapper.querySelectorAll = function(sel) {
    if (useDgClasses && sel === '.dg--virtual-row') return rowEls;
    if (sel === '[role="row"]') return [];
    if (sel === '*') return allCellEls;
    // For _getPinnedPane selectors — return nothing (single-pane grid)
    return [];
  };
  wrapper.matches = function() { return false; };
  wrapper.dataset = {};

  return { wrapperEl: wrapper, rowEls: rowEls, cellEls: allCellEls };
}

// Match one node against the selector forms this file's fixtures are queried
// with: a comma-separated list whose parts are an attribute selector on role,
// a single class, a tag name, or * for every element.
function dgNodeMatches(node, selector) {
  return String(selector).split(',').map((part) => part.trim()).filter(Boolean).some((part) => {
    if (part === '*') return true;
    const roleMatch = /^\[role="([^"]+)"\]$/.exec(part);
    if (roleMatch) return node.getAttribute('role') === roleMatch[1];
    if (part.charAt(0) === '.') return node.classList.contains(part.slice(1));
    return String(node.tagName).toUpperCase() === part.toUpperCase();
  });
}

// Every element descendant of `node`, in document order, that matches.
function dgDescendantsMatching(node, selector) {
  const found = [];
  (function visit(current) {
    for (const child of current.children) {
      if (dgNodeMatches(child, selector)) found.push(child);
      visit(child);
    }
  })(node);
  return found;
}

// One element node of the fixture. `childNodes` holds text nodes for a cell
// and element nodes everywhere else; `children` is the element half, which is
// what the adapters walk when a selector finds nothing.
function makeDgNode(tagName, className, role, childNodes) {
  const classes = new Set(String(className || '').split(/\s+/).filter(Boolean));
  const kids = childNodes || [];
  const node = {
    nodeType: 1,
    tagName: tagName,
    childNodes: kids,
    children: kids.filter((child) => child.nodeType === 1),
    dataset: {},
    parentElement: null,
    parentNode: null,
    style: {},
    textContent: '',
    innerText: '',
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    getAttribute(name) { return name === 'role' ? (role || null) : null; },
    removeAttribute() {},
    matches(selector) { return dgNodeMatches(node, selector); },
    querySelector(selector) { return dgDescendantsMatching(node, selector)[0] || null; },
    querySelectorAll(selector) { return dgDescendantsMatching(node, selector); },
    getBoundingClientRect() { return { top: 20, right: 420, bottom: 260, left: 20, width: 400, height: 240 }; },
  };
  Object.defineProperty(node, 'className', {
    get() { return Array.from(classes).join(' '); },
    configurable: true,
  });
  for (const child of node.children) {
    child.parentElement = node;
  }
  return node;
}

// One dg--cell wrapping a single text node, the shape a write patches in
// place.
function makeDgCell(text) {
  const cell = makeDgNode('DIV', 'dg--cell', null, [makeTextNode(text)]);
  cell.textContent = text;
  cell.innerText = text;
  return cell;
}

function makeDgRow(rowIndex, cellTexts) {
  const row = makeDgNode('DIV', 'dg--virtual-row', null, cellTexts.map(makeDgCell));
  row.dataset = { row: String(rowIndex) };
  return row;
}

/**
 * Build the synthetic database-query-shaped grid.
 *
 * Three parameters cover the cases the nesting rule turns on:
 *   - pinnedColumns: cells in each pinned row. One column fails the data test,
 *     so the pinned pane drops out of the containment chain and depth 1 holds
 *     the scrolling pane alone. Two columns pass it, which puts two elements
 *     at depth 1.
 *   - rows: row pairs across the two panes. Zero builds an empty wrapper, the
 *     shape a pending table re-tests once its rows arrive.
 *   - plainWrapper: puts one role-less div between the wrapper and the two
 *     panes. A nesting depth counts qualifying elements, so the extra layer
 *     leaves both panes at depth 1. `paneParentEl` in the result is that div,
 *     and null when the flag is false.
 *
 * Returns { wrapperEl, paneParentEl, pinnedPaneEl, scrollPaneEl, pinnedRowEls,
 * scrollRowEls }.
 */
function makeDatabaseQueryGrid(opts) {
  const options = opts || {};
  const pinnedColumns = options.pinnedColumns === undefined ? 1 : options.pinnedColumns;
  const rowCount = options.rows === undefined ? 6 : options.rows;
  const plainWrapper = !!options.plainWrapper;

  // Invented values. The identifier column names a measure; the two numeric
  // columns hold a count and a rate, one order of magnitude apart so a
  // set-aware pass has something to separate.
  const measures = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
  const counts = ['7,318,204', '551,077', '2,140,663', '73,915', '10,428', '3,906'];
  const rates = ['284.51', '31.77', '58.02', '7.44', '2.19', '0.63'];
  // The pinned pane's leading column is the row-number gutter; a second
  // pinned column holds a short label so the pane passes the data test only
  // when the caller sets two pinned columns.
  const gutterLabels = ['north', 'south', 'east', 'west', 'inland', 'coastal'];

  const pinnedRowEls = [];
  const scrollRowEls = [];
  for (let i = 0; i < rowCount; i++) {
    const pinnedTexts = [String(i + 1)];
    for (let c = 1; c < pinnedColumns; c++) pinnedTexts.push(gutterLabels[i % gutterLabels.length]);
    pinnedRowEls.push(makeDgRow(i, pinnedTexts));
    scrollRowEls.push(makeDgRow(i, [
      measures[i % measures.length],
      counts[i % counts.length],
      rates[i % rates.length],
    ]));
  }

  const pinnedPaneEl = makeDgNode('DIV', 'dg--grid-container dg--pinned-grid', 'grid', pinnedRowEls);
  const scrollPaneEl = makeDgNode('DIV', 'dg--grid-container dg--grid-scroll-container', 'grid', scrollRowEls);
  // makeDgNode links each element child back to its parent, so building the
  // plain layer first and the wrapper around it wires both directions.
  const paneParentEl = plainWrapper
    ? makeDgNode('DIV', 'dg--pane-row', null, [pinnedPaneEl, scrollPaneEl])
    : null;
  const wrapperEl = makeDgNode('DIV', 'dg--table-wrapper', 'table',
    paneParentEl ? [paneParentEl] : [pinnedPaneEl, scrollPaneEl]);

  return { wrapperEl, paneParentEl, pinnedPaneEl, scrollPaneEl, pinnedRowEls, scrollRowEls };
}

// A text piece that counts the writes to it.
function makeCountingTextNode(value) {
  let current = value;
  return {
    nodeType: 3,
    childNodes: null,
    writes: 0,
    get nodeValue() { return current; },
    set nodeValue(v) { this.writes++; current = v; },
  };
}

// The cell's innerText follows its live pieces the way a browser draws
// them: an element named 'br' adds a line break, and with opts.lines each
// child of the cell sits on its own line, as block elements do. Without
// opts.lines the children run together, as inline elements do.
function setGridCellPieces(cell, childNodes, opts = {}) {
  cell.childNodes = childNodes;
  cell.children = childNodes.filter((node) => node.nodeType === 1);
  const drawn = (node) => (node.nodeType === 3
    ? node.nodeValue
    : node.className === 'br' ? '\n' : (node.childNodes || []).map(drawn).join(''));
  Object.defineProperty(cell, 'innerText', {
    get() { return childNodes.map(drawn).join(opts.lines ? '\n' : ''); },
    set() {},
    configurable: true,
  });
}

// The cell's text pieces in page order, walked by hand.
function gridCellTextPieces(cell) {
  const found = [];
  (function visit(node) {
    for (const child of node.childNodes || []) {
      if (child.nodeType === 3) found.push(child);
      else visit(child);
    }
  })(cell);
  return found;
}

// True when each cell holds the same text piece objects it held before, as
// many and in the same order: a write that patched each piece in place.
function keepsEveryTextPiece(cells, piecesBefore) {
  return cells.every((cell, k) => {
    const after = gridCellTextPieces(cell);
    return after.length === piecesBefore[k].length &&
      after.every((node, n) => node === piecesBefore[k][n]);
  });
}

// Four cells, each a different piece layout:
//   a: whitespace pieces around a number in its own element
//   b: one piece with whitespace inside it
//   c: "$" in its own piece, the number in the next
//   d: one plain piece
function makePatchGrid() {
  const grid = makeE2EGridWrapper([
    ['8,584,629', '7,318,204'],
    ['2,140,663', '1,234,567'],
  ]);
  const [a, b, c] = grid.cellEls;
  const aNumber = makeCountingTextNode('8,584,629');
  setGridCellPieces(a, [makeTextNode(' '), makeElementNode('inner', [aNumber]), makeTextNode(' ')]);
  setGridCellPieces(b, [makeTextNode(' 7,318,204 ')]);
  setGridCellPieces(c, [makeElementNode('sym', [makeTextNode('$')]), makeElementNode('num', [makeTextNode('2,140,663')])]);
  return { grid, aNumber };
}

// A synthetic key-statistics grid with invented values. The dataset is
// 338.49, 4.91, 125, 126, 337.91, 41.31, and 500, so the max magnitude is 2:
//   magnitude 2, top band, step 50:    338.49 → 350, 125 → 150, 126 → 150, 337.91 → 350, 500 → 500
//   magnitude 1, other band, step 5:   41.31 → 40
//   magnitude 0, other band, step 0.5: 4.91 → 5
// The split number (4.91 across two pieces) and the link stay out of the
// dataset. Counted as one number, the cell with 125 above 126 would raise
// the max magnitude to 5.
function makeKeyStatsGrid() {
  const grid = makeE2EGridWrapper([
    ['$338.49', '4.91tn'],
    ['125 126', '$337.91'],
    ['41.31m', '4.91tn'],
    ['Revenue 500 units', 'DT1234'],
    ['7.5m', '2024-03-15'],
  ]);
  const [, , pair, dollar, , split, , , link, date] = grid.cellEls;
  setGridCellPieces(pair, [makeElementNode('s', [
    makeTextNode(' 125 '), makeElementNode('br', []), makeTextNode(' 126'),
  ])]);
  setGridCellPieces(dollar, [makeElementNode('sym', [makeTextNode('$')]), makeElementNode('num', [makeTextNode('337.91')])]);
  setGridCellPieces(split, [makeTextNode('4.'), makeElementNode('dec', [makeTextNode('91')]), makeTextNode('tn')]);
  const anchorText = makeTextNode('7.5m');
  const anchor = makeElementNode('a', [anchorText]);
  anchor.innerText = '7.5m';
  anchor.closest = (sel) => (sel === 'a' ? anchor : null);
  anchorText.parentElement = anchor;
  setGridCellPieces(link, [anchor]);
  link.innerText = '7.5m';
  link.querySelectorAll = (sel) => (sel === 'a' ? [anchor] : []);
  link.contains = (node) => node === anchor;
  setGridCellPieces(date, [makeTextNode('2024-'), makeElementNode('md', [makeTextNode('03-15')])]);
  return grid;
}

// The source text of one function or method: from its signature to the
// brace that closes its body. '' when the signature is absent.
function sourceBodyOf(src, signature) {
  const start = src.indexOf(signature);
  if (start < 0) return '';
  // The body opens at the first brace outside the input list, whose default
  // values can hold braces of their own.
  let open = start;
  for (let parens = 0; open < src.length && (src[open] !== '{' || parens > 0); open++) {
    if (src[open] === '(') parens++;
    else if (src[open] === ')') parens--;
  }
  let depth = 0;
  for (let k = open; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}' && --depth === 0) return src.slice(start, k + 1);
  }
  return '';
}

/**
 * Build a self-contained div-grid wrapper whose querySelectorAll answers both
 * '.dr-ext-rounded' and '*' from the live cells, so showsSimplified finds the
 * cells with the marker class and resetTable finds every cell with a record.
 *
 * Uses makeGridWrapper for the DOM stub, then overwrites the querySelectorAll
 * stub on the wrapper.
 */
function makeE2EGridWrapper(rowData) {
  const grid = makeGridWrapper(rowData);

  // Collect all cells for dynamic querySelectorAll lookup.
  const allCells = grid.cellEls.slice();

  // Override wrapper querySelectorAll:
  // - '.dr-ext-rounded': walk allCells and return those carrying the class.
  // - '*': return every cell, for the restore's lookup.
  // - other selectors: delegate to the original stub (returns []).
  grid.wrapperEl.querySelectorAll = function(sel) {
    if (sel === '.dr-ext-rounded') {
      return allCells.filter(function(c) {
        return c.classList.contains('dr-ext-rounded');
      });
    }
    if (sel === '*') return allCells;
    // _getRowEntries fallback path in GridAdapter uses children, not querySelectorAll,
    // so returning [] for other selectors is safe.
    return [];
  };

  // Override wrapper querySelector so showsSimplified / redrawTablePillbox do not throw.
  grid.wrapperEl.querySelector = function(sel) {
    if (sel === '.dr-ext-rounded') {
      return allCells.find(function(c) { return c.classList.contains('dr-ext-rounded'); }) || null;
    }
    return null;
  };

  // dataset is already set by makeGridWrapper; ensure drShowingOriginal can be deleted.
  if (!grid.wrapperEl.dataset) grid.wrapperEl.dataset = {};

  return grid;
}

/**
 * Build a grid with a capturing MutationObserver stub installed, then round it.
 * Returns { grid, capturedObserver, capturedTimers, origMO, origSetTimeout, origClearTimeout }.
 *
 * The caller puts the globals back with restoreVirtGridGlobals in a finally block.
 */
function setupVirtGrid(rowData, roundOpts) {
  const pendingTimers = [];
  let cancelledIds = new Set();

  // Capturing MutationObserver: stores callback + observe options so tests can drive them.
  let capturedObserver = null;
  const CapturingMO = class {
    constructor(cb) {
      this._cb = cb;
      this._observing = false;
      this._options = null;
      this._target = null;
      this.disconnectCount = 0;
      this.reconnectCount = 0;
      capturedObserver = this;
    }
    observe(target, options) {
      if (!this._observing) {
        this.reconnectCount++;
      }
      this._observing = true;
      this._target = target;
      this._options = options;
    }
    disconnect() {
      this._observing = false;
      this.disconnectCount++;
    }
    /** Test helper: fire the callback as if a mutation occurred. */
    trigger(mutations) {
      if (this._cb) this._cb(mutations || [], this);
    }
  };

  const origMO = global.MutationObserver;
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;

  global.MutationObserver = CapturingMO;
  global.setTimeout = function(fn, ms) {
    const id = pendingTimers.length;
    pendingTimers.push({ fn, ms, cancelled: false });
    return id;
  };
  global.clearTimeout = function(id) {
    if (id !== undefined && id !== null && pendingTimers[id]) {
      pendingTimers[id].cancelled = true;
    }
  };

  const grid = makeE2EGridWrapper(rowData);
  const opts = Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true, simplifyFirstColumn: true }, roundOpts || {});
  roundTableUnder(grid.wrapperEl, opts);

  return {
    grid,
    get capturedObserver() { return capturedObserver; },
    pendingTimers,
    origMO,
    origSetTimeout,
    origClearTimeout,
  };
}

// Put back the three globals setupVirtGrid replaced. With no context, from a
// setupVirtGrid call that threw, it puts nothing back.
function restoreVirtGridGlobals(ctx) {
  if (!ctx) return;
  global.MutationObserver = ctx.origMO;
  global.setTimeout = ctx.origSetTimeout;
  global.clearTimeout = ctx.origClearTimeout;
}

/** Fire all non-cancelled pending timers synchronously, as if the settle delay had passed. */
function flushTimers(pendingTimers) {
  for (const t of pendingTimers) {
    if (!t.cancelled) t.fn();
  }
}

function makeStubEl(opts) {
  opts = opts || {};
  const attrs = opts.attrs || {};
  const style  = opts.style  || {};
  return {
    tagName:      opts.tagName || 'DIV',
    getAttribute: function(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null;
    },
    style:        Object.assign({}, style),
    parentElement: null,
    parentNode:   null,
    // querySelector / querySelectorAll stubs (overridden per-fixture where needed)
    querySelector:    function() { return null; },
    querySelectorAll: function() { return []; },
  };
}

// Link child -> parent -> grandparent -> … in parentElement chain.
function chainParents(child /*, ...parents */) {
  let current = child;
  for (let i = 1; i < arguments.length; i++) {
    current.parentElement = arguments[i];
    arguments[i].parentNode = null; // ensure parentNode fallback not needed
    current = arguments[i];
  }
  return child;
}

// The artifact filter reads style through the probe alone, so a fixture states
// `position` and `left` on the element it builds.
const inlineStyleProbe = {
  getComputedStyle(el) {
    return Object.assign({ display: 'block', visibility: 'visible' }, el && el.style);
  },
  getOffsetWidth() { return -1; },
  getBox() { return null; },
};

function makePositionedAncestor(styleOverrides) {
  return makeStubEl({ style: Object.assign({ position: 'absolute' }, styleOverrides || {}) });
}

// =============================================================================
// The load-time scan skips accessibility artifacts
// =============================================================================
//
// scanAndRegisterTables() runs scanTables, which runs the nomination step over
// each table document.querySelectorAll('table') returns. The step reports an
// accessibility artifact as 'artifact', and consumeNomination registers only
// the table of a 'selected' outcome.
//
// A table pillbox was created iff tablePillboxes.has(table) becomes true afterwards.
//
// For each test we:
//   1. Temporarily replace global.document.querySelectorAll so the scan sees our
//      fixture tables and an empty list for GRID_ARIA_SELECTOR.
//   2. Temporarily stub document.createElement + document.body.appendChild so
//      createTablePillbox can run without errors.
//   3. Reset tablePillboxes for each run by deleting entries we
//      added (WeakMap does not expose a clear(), so we track which table objects
//      we inserted and delete them by re-using the objects).
//
// CRITICAL: accessibility artifacts must pass isDataTable() so the only reason they
// would be skipped is the isAccessibilityArtifact guard, not the isDataTable gate.
// Real on-screen tables must fail isAccessibilityArtifact but pass isDataTable.
//
// Helper: build a 2-column 2-row numeric table stub (satisfies isDataTable).
// Also provide getAttribute (for the aria-hidden signal) and parentElement
// chain + style (for the off-screen signal).
//
function makePass1DataTable(opts) {
  opts = opts || {};
  const attrs = opts.attrs || {};
  const style  = opts.style  || {};
  const rows = [
    { cells: [
        withTextPiece({ tagName: 'TD', innerText: '10000', textContent: '10000', innerHTML: '10000',
          classList: { _c: [], add(c){this._c.push(c);}, remove(c){this._c=this._c.filter(x=>x!==c);}, contains(c){return this._c.includes(c);} },
          dataset: {}, title: '', querySelectorAll: ()=>[], removeAttribute(){} }),
        withTextPiece({ tagName: 'TD', innerText: '20000', textContent: '20000', innerHTML: '20000',
          classList: { _c: [], add(c){this._c.push(c);}, remove(c){this._c=this._c.filter(x=>x!==c);}, contains(c){return this._c.includes(c);} },
          dataset: {}, title: '', querySelectorAll: ()=>[], removeAttribute(){} }),
      ]
    },
    { cells: [
        withTextPiece({ tagName: 'TD', innerText: '30000', textContent: '30000', innerHTML: '30000',
          classList: { _c: [], add(c){this._c.push(c);}, remove(c){this._c=this._c.filter(x=>x!==c);}, contains(c){return this._c.includes(c);} },
          dataset: {}, title: '', querySelectorAll: ()=>[], removeAttribute(){} }),
        withTextPiece({ tagName: 'TD', innerText: '40000', textContent: '40000', innerHTML: '40000',
          classList: { _c: [], add(c){this._c.push(c);}, remove(c){this._c=this._c.filter(x=>x!==c);}, contains(c){return this._c.includes(c);} },
          dataset: {}, title: '', querySelectorAll: ()=>[], removeAttribute(){} }),
      ]
    },
  ];
  const table = {
    tagName: 'TABLE',
    rows: rows,
    dataset: {},
    getAttribute: function(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null;
    },
    style: Object.assign({}, style),
    parentElement: null,
    parentNode: null,
    querySelector: function() { return null; },
    querySelectorAll: function() { return []; },
    getBoundingClientRect: function() { return { top: 10, right: 100, bottom: 50, left: 10, width: 90, height: 40 }; },
    classList: {
      _c: [], add(c){this._c.push(c);}, remove(c){this._c=this._c.filter(x=>x!==c);},
      contains(c){return this._c.includes(c);}
    },
  };
  return table;
}

// Run scanAndRegisterTables() with a controlled list of tables returned by
// document.querySelectorAll('table'). Stubs away document.createElement and
// document.body.appendChild so createTablePillbox does not throw in Node.
// Restores all globals afterwards. Returns { tables } (same array for inspection).
function runPass1WithTables(tables) {
  // The pass reads each table's style through the global getComputedStyle.
  const origComputedStyle = global.getComputedStyle;
  global.getComputedStyle = inlineStyleProbe.getComputedStyle;

  // Skip style injection, which would need document.head.
  const origTablePillboxStyleInjected = tablePillboxStyleInjected;
  tablePillboxStyleInjected = true;

  try {
    withTablePillboxDocumentMock(() => {
      global.document.querySelectorAll = (sel) => (sel === 'table' ? tables : []);
      scanAndRegisterTables();
    });
  } finally {
    tablePillboxStyleInjected = origTablePillboxStyleInjected;
    global.getComputedStyle = origComputedStyle;
  }

  return { tables };
}

// Helper: clean up tablePillboxes and pending records for a list of table
// objects so they do not pollute subsequent tests.
function cleanupPass1Tables(tables) {
  for (const t of tables) {
    if (tablePillboxes.has(t)) {
      tablePillboxes.delete(t);
    }
    dropPendingTable(t);
  }
}

// ---------------------------------------------------------------------------
// The load-time scan's accessibility artifact guard on grids
// ---------------------------------------------------------------------------
//
// The nomination step skips an ARIA grid ONLY when it contains at least one
// REAL <table>, one that is not an accessibility artifact. A grid that
// contains only accessibility artifacts (aria-hidden or offscreen) must be
// picked up by the scan and get a table pillbox.
//
// Helper: build a minimal ARIA grid element (div with role="grid" or role="table")
// with a proper classList and the querySelectorAll('table') that returns a given
// list of embedded table stubs.  Also provides a real row/cell structure so that
// isDataTable() → GridAdapter.getRows() returns numeric data rows, so the
// grid passes the data test.
//
function makeAriaGrid(embeddedTables) {
  const classes = new Set();

  // Build two rows × two numeric cells so isDataTable returns true.
  function makeGridCell(text) {
    return withTextPiece({
      tagName: 'DIV',
      textContent: text,
      dataset: {},
      classList: { _c: [], add(c){this._c.push(c);}, remove(c){this._c=this._c.filter(x=>x!==c);}, contains(c){return this._c.includes(c);} },
      querySelectorAll() { return []; },
    });
  }
  function makeGridRow(texts) {
    const cellEls = texts.map(makeGridCell);
    return {
      tagName: 'DIV',
      dataset: {},
      children: cellEls,
      querySelectorAll() { return []; },
    };
  }
  const rowEls = [
    makeGridRow(['1,000,000', '2,000,000']),
    makeGridRow(['3,000,000', '4,000,000']),
  ];

  return {
    tagName: 'DIV',
    classList: {
      contains(c) { return classes.has(c); },
      add(c)      { classes.add(c); },
      remove(c)   { classes.delete(c); },
      _classes:   classes,
    },
    // querySelectorAll: for 'table' return embeddedTables; for grid-detection selectors
    // ([role="grid"], [role="row"], etc.) return nothing so GridAdapter falls back to children.
    querySelectorAll(sel) {
      if (sel === 'table') return embeddedTables || [];
      return [];
    },
    // children: the two rows — used by GridAdapter._getRowEntries as fallback
    children: rowEls,
    getBoundingClientRect() {
      return { top: 50, right: 300, bottom: 100, left: 50 };
    },
  };
}

// Helper: build a minimal embedded accessibility artifact (aria-hidden on self → isAccessibilityArtifact true)
function makeArtifactEmbeddedTable() {
  return makeStubEl({ tagName: 'TABLE', attrs: { 'aria-hidden': 'true' } });
}

// Helper: build a minimal real on-screen embedded table (isAccessibilityArtifact false)
function makeRealEmbeddedTable() {
  const tbl = makeStubEl({ tagName: 'TABLE' });
  const wrapper = makeStubEl({ tagName: 'DIV' });
  chainParents(tbl, wrapper);
  return tbl;
}

// The body records its children so a test can reach the table pillbox's button.
function withTablePillboxDocumentMock(fn) {
  const appendedToBody = [];
  const origCreateEl = global.document.createElement;
  const origBody     = global.document.body;
  const origDocEl    = global.document.documentElement;
  const origQSA      = global.document.querySelectorAll;
  const origScrollX  = global.window.scrollX;
  const origScrollY  = global.window.scrollY;

  global.window.scrollX = 0;
  global.window.scrollY = 0;
  global.document.documentElement = { appendChild() {} };

  global.document.createElement = (tag) => makeFakeElement(tag);

  global.document.body = {
    appendChild(child) { appendedToBody.push(child); child.parentElement = global.document.body; },
    // The registry teardown detaches a table pillbox through its parent, so the
    // body stub answers the other half of the pair.
    removeChild(child) { child.parentElement = null; },
  };

  try {
    fn(appendedToBody);
  } finally {
    global.document.createElement   = origCreateEl;
    global.document.body            = origBody;
    global.document.documentElement = origDocEl;
    global.document.querySelectorAll = origQSA;
    global.window.scrollX            = origScrollX;
    global.window.scrollY            = origScrollY;
    tablePillboxStyleInjected = true; // prevent style re-injection leaking across tests
  }
}

// Helper: turn a makeAriaGrid() result into an added-node stub: it must look
// like an element node and match GRID_ARIA_SELECTOR via node.matches().
function asAddedGridNode(grid) {
  grid.nodeType = global.Node.ELEMENT_NODE;
  grid.tagName = 'DIV';
  grid.matches = function(sel) { return sel === '[role="grid"], [role="table"]'; };
  return grid;
}

// Drive the pending table's observer and its settle wait the way the re-apply
// observer tests drive theirs. The capturing MutationObserver records every
// instance and every observe call, so a test can count the observers a nest
// produced; the setTimeout stub stores each scheduled callback for the test to
// run.
function withPendingHarness(fn) {
  const observers = [];
  const timers = [];
  const CapturingPendingMO = class {
    constructor(cb) {
      this._cb = cb;
      this.observeCalls = [];
      this.disconnectCount = 0;
      observers.push(this);
    }
    observe(target, options) { this.observeCalls.push({ target, options }); }
    disconnect() { this.disconnectCount++; }
    /** Test helper: run the callback as one subtree mutation. */
    trigger() { if (this._cb) this._cb([], this); }
  };

  const origMO = global.MutationObserver;
  const origSetTimeout = global.setTimeout;
  const origClearTimeout = global.clearTimeout;
  global.MutationObserver = CapturingPendingMO;
  // The timer record is its own id, so a helper can find a settle wait from
  // the id the content script stores beside its key.
  global.setTimeout = function (callback, ms) {
    const timer = { callback, ms, cancelled: false, ran: false };
    timers.push(timer);
    return timer;
  };
  global.clearTimeout = function (timer) {
    if (timers.includes(timer)) timer.cancelled = true;
  };

  try {
    fn({ observers, timers });
  } finally {
    global.MutationObserver = origMO;
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
  }
}

// Run the live settle wait of each pending table, and only those: the table
// pillbox builder schedules its own positioning timer, and running that one
// here would test nothing about the re-test. A settle wait comes from
// pendingRetestTimers, so one cut short by the longest wait runs too. When
// maxMs is given, only a wait of at most maxMs runs. Returns how many ran.
function runPendingRetestTimers(timers, maxMs = Infinity) {
  const due = [...pendingRoots.keys()]
    .map((root) => pendingRetestTimers.get(root))
    .map((wait) => wait && wait.id)
    .filter((timer) => timers.includes(timer) && !timer.cancelled && !timer.ran && timer.ms <= maxMs);
  for (const timer of due) {
    timer.ran = true;
    timer.callback();
  }
  return due.length;
}

// Add one element child to a fixture node after it was built. makeDgNode links
// a child to its parent at construction, so a later child takes that link here.
function appendDgChild(parentEl, childEl) {
  parentEl.childNodes.push(childEl);
  parentEl.children.push(childEl);
  childEl.parentElement = parentEl;
  return childEl;
}

// Fill an empty database query grid fixture, the way the page fills a grid
// that drew before its rows loaded.
function fillDatabaseQueryGrid(grid) {
  PENDING_FILL_ROWS.forEach((scrollTexts, i) => {
    appendDgChild(grid.pinnedPaneEl, makeDgRow(i, [String(i + 1)]));
    appendDgChild(grid.scrollPaneEl, makeDgRow(i, scrollTexts));
  });
}

// Build a <tr>-style row element whose cells are its element children.
function makeTrRow(cellTexts) {
  const cellEls = cellTexts.map(makeGridCellWithTextNode);
  const row = makeElementNode('', cellEls);
  row.tagName = 'TR';
  row.children = cellEls;
  row.querySelectorAll = function(sel) {
    return [];
  };
  return row;
}

// Build a Kaggle-shaped ARIA grid:
//   grid[role=table]
//     div[role=row]            ← lone description block (NOT a data row)
//     div[role=none] > tr(th)  ← header row, OUTSIDE any rowgroup
//     div[role=none] > tr(td)  ← per-column stats row, OUTSIDE any rowgroup
//     div[role=rowgroup] > span > tr(td) ...  ← the real data rows
function makeKaggleLikeGrid(dataRows) {
  const descRow = makeElementNode('', [makeGridCellWithTextNode('About this file')]);
  descRow.querySelectorAll = () => [];

  const headerTr = makeTrRow(['Release_Date', 'Popularity', 'Vote_Count']);
  const statsTr  = makeTrRow(['9515', '9824', '9827']);

  const dataTrs = dataRows.map(makeTrRow);
  const rowgroup = makeElementNode('', dataTrs);
  rowgroup.querySelectorAll = function(sel) {
    if (sel === 'tr') return dataTrs;
    return []; // no [role="row"] / .dg--virtual-row inside
  };

  const allTrs = [headerTr, statsTr, ...dataTrs];
  const wrapper = makeElementNode('grid', [descRow, headerTr, statsTr, rowgroup]);
  wrapper.tagName = 'DIV';
  wrapper.matches = () => false;
  wrapper.querySelector = () => null;
  wrapper.querySelectorAll = function(sel) {
    if (sel === '[role="rowgroup"]') return [rowgroup];
    if (sel === '[role="row"]') return [descRow];
    if (sel === 'tr') return allTrs;
    return [];
  };
  return wrapper;
}

// Build a Table-10-shaped ARIA grid: [role="row"] rows, with an optional
// header row before the rowgroup and an optional summary row after it, both
// OUTSIDE the group. Data rows sit inside the rowgroup.
function makeRowgroupRoleGrid(headerTexts, dataRows, summaryTexts) {
  function makeRoleRow(cellTexts) {
    const cellEls = cellTexts.map(makeGridCellWithTextNode);
    const row = makeElementNode('g-row', cellEls);
    row.children = cellEls;
    row.querySelectorAll = function(sel) {
      if (sel === GRID_CELL_SELECTOR) return cellEls;
      return [];
    };
    return row;
  }

  const headerRow = headerTexts ? makeRoleRow(headerTexts) : null;
  const dataRowEls = dataRows.map(makeRoleRow);
  const summaryRow = summaryTexts ? makeRoleRow(summaryTexts) : null;

  const rowgroup = makeElementNode('', dataRowEls);
  rowgroup.querySelectorAll = function(sel) {
    if (sel === '[role="row"]') return dataRowEls;
    return [];
  };

  // Document order, as the real querySelectorAll would report it.
  const allRows = [];
  if (headerRow) allRows.push(headerRow);
  allRows.push.apply(allRows, dataRowEls);
  if (summaryRow) allRows.push(summaryRow);

  const kids = [];
  if (headerRow) kids.push(headerRow);
  kids.push(rowgroup);
  if (summaryRow) kids.push(summaryRow);

  const wrapper = makeElementNode('aria-grid', kids);
  wrapper.tagName = 'DIV';
  wrapper.matches = function() { return false; };
  wrapper.querySelector = function() { return null; };
  wrapper.querySelectorAll = function(sel) {
    if (sel === '[role="rowgroup"]') return [rowgroup];
    if (sel === '[role="row"]') return allRows;
    return [];
  };
  return { wrapperEl: wrapper, dataRowEls, headerRow, summaryRow };
}

// Helper: a native table of `rows` by `cols` cells, with a number placed at
// the given one-based position in document order (row by row, left to
// right), or no number at all when numberPosition is null. Every other cell
// is empty, so the fixture also exercises the rule that an empty cell counts
// as a read.
function buildBudgetTableRowsSpec(rows, cols, numberPosition) {
  const spec = [];
  for (let r = 0; r < rows; r++) {
    const rowSpec = [];
    for (let c = 0; c < cols; c++) {
      const position = r * cols + c + 1;
      rowSpec.push({ tag: 'td', text: (position === numberPosition) ? '42' : '' });
    }
    spec.push(rowSpec);
  }
  return spec;
}

// Helper: fire a mouse click on a button element (pointerdown + click).
function fireMouseClick(buttonEl, fn) {
  buttonEl.dispatchEvent({ type: 'pointerdown', pointerType: 'mouse', stopPropagation() {} });
  const clickHandlers = buttonEl._listeners['click'] || [];
  withCreateTreeWalker(function() {
    clickHandlers.forEach(h => h({ stopPropagation() {}, type: 'click' }));
    if (fn) fn();
  });
}

function withRightClickSandbox(run) {
  let contextmenuHandler = null;
  const observeCalls = [];
  const constructedObservers = [];
  const pendingTimers = [];

  class CapturingRightClickMO {
    constructor(cb) { this._cb = cb; constructedObservers.push(this); }
    observe(target, options) { observeCalls.push({ target, options }); }
    disconnect() {}
  }

  const captureDoc = {
    addEventListener(type, handler) { if (type === 'contextmenu') contextmenuHandler = handler; },
    querySelectorAll: () => [],
    readyState: 'complete',
    body: { appendChild() {} },
    head: { appendChild() {} },
    documentElement: { appendChild() {} },
    createElement: (tag) => makeFakeElement(tag),
  };
  const sentMessages = [];
  let messageListener = null;
  const captureChrome = {
    runtime: {
      onMessage: { addListener(fn) { messageListener = fn; } },
      sendMessage(msg) { sentMessages.push(msg); },
    },
  };
  // Delivers one message to the sandbox's content script the way Chrome hands
  // a request to it, and returns the responder's answer.
  const ask = (message) => {
    let answer;
    messageListener(message, {}, (reply) => { answer = reply; });
    return answer;
  };

  const saved = {
    document: global.document, chrome: global.chrome, window: global.window,
    MutationObserver: global.MutationObserver, ResizeObserver: global.ResizeObserver,
    Node: global.Node, NodeFilter: global.NodeFilter,
    getComputedStyle: global.getComputedStyle, setTimeout: global.setTimeout,
  };
  global.document = captureDoc;
  global.chrome = captureChrome;
  global.window = {
    addEventListener() {}, scrollX: 0, scrollY: 0,
    getComputedStyle: () => ({ display: 'flex', visibility: 'visible' }),
  };
  global.MutationObserver = CapturingRightClickMO;
  global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  global.Node = { ELEMENT_NODE: 1 };
  global.NodeFilter = { SHOW_TEXT: 4 };
  // The geometry probe reads layout through the bare getComputedStyle global.
  global.getComputedStyle = () => ({ display: 'flex', visibility: 'visible' });
  // A collecting stub keeps the table pillbox's deferred positioning out of the
  // globals a later section runs under.
  global.setTimeout = function (fn, ms) { pendingTimers.push({ fn, ms }); return pendingTimers.length - 1; };

  try {
    // The evaluation's own DR_MODEL and tablePillboxes bindings, exposed the way
    // the other harnesses expose theirs.
    eval(contentScriptBundle + `
      globalThis.__rcr_DR_MODEL = DR_MODEL;
      globalThis.__rcr_tablePillboxes = tablePillboxButtons(DR_TABLE_PILLBOX_VIEW.tablePillboxViews);
      globalThis.__rcr_DR_LOG = DR_LOG;
      globalThis.__rcr_DR_BUS = DR_BUS;
      globalThis.__rcr_holdPendingTable = DR_CONTROLLER.holdPendingTable;
    `);
    run({
      get contextmenuHandler() { return contextmenuHandler; },
      model: global.__rcr_DR_MODEL,
      tablePillboxes: global.__rcr_tablePillboxes,
      log: global.__rcr_DR_LOG,
      bus: global.__rcr_DR_BUS,
      holdPendingTable: global.__rcr_holdPendingTable,
      observeCalls, constructedObservers, sentMessages, pendingTimers, ask,
    });
  } finally {
    global.document = saved.document; global.chrome = saved.chrome; global.window = saved.window;
    global.MutationObserver = saved.MutationObserver; global.ResizeObserver = saved.ResizeObserver;
    global.Node = saved.Node; global.NodeFilter = saved.NodeFilter;
    global.getComputedStyle = saved.getComputedStyle; global.setTimeout = saved.setTimeout;
    delete global.__rcr_DR_MODEL;
    delete global.__rcr_tablePillboxes;
    delete global.__rcr_DR_LOG;
    delete global.__rcr_DR_BUS;
    delete global.__rcr_holdPendingTable;
  }
}

// A plain parent carrying no grid or table role: a nest boundary that
// qualifies nothing of its own, so each grid under it heads its own chain.
function makeNestingHost(children) {
  return makeDgNode('DIV', 'nesting-host', null, children);
}

// A lone grid: one role="grid" element with numeric rows and no qualifying
// element under it, so its containment chain is one element long.
function makeLoneGrid() {
  return makeDgNode('DIV', 'lone-grid', 'grid', [
    makeDgRow(0, ['north', '4,281,905', '17.40']),
    makeDgRow(1, ['south', '622,148', '9.05']),
    makeDgRow(2, ['east', '58,730', '3.62']),
  ]);
}

// The live text of one column across a list of fixture rows.
function dgColumnTexts(rowEls, columnIndex) {
  return rowEls.map((rowEl) => rowEl.children[columnIndex].childNodes[0].nodeValue);
}

// Drop a registration and the table pillbox bookkeeping that goes with it, so a
// later case counts its own registrations alone.
function forgetRegisteredTable(table) {
  DR_MODEL.unregisterTable(table);
  tablePillboxes.delete(table);
}

// Replace one fixture row's cells, the way a virtualized grid redraws a row.
function dgReplaceRowCells(rowEl, cellTexts) {
  const cellEls = cellTexts.map(makeDgCell);
  for (const cellEl of cellEls) {
    cellEl.parentElement = rowEl;
    cellEl.parentNode = rowEl;
  }
  rowEl.childNodes = cellEls;
  rowEl.children = cellEls;
}

// Add one cell to the end of a fixture row, the way a wider result set does.
// The row's existing cell elements stay, so a test can hold one of them across
// the change.
function dgAppendRowCell(rowEl, text) {
  const cellEl = makeDgCell(text);
  cellEl.parentElement = rowEl;
  cellEl.parentNode = rowEl;
  rowEl.childNodes = rowEl.childNodes.concat([cellEl]);
  rowEl.children = rowEl.children.concat([cellEl]);
}

// Narrow one fixture row to a subset of the cell elements it already holds,
// the way a page that drops a column leaves the rest of the row in place. The
// kept cells are the same elements, so a test can read what they show.
function dgKeepRowCells(rowEl, indices) {
  const kept = indices.map((i) => rowEl.children[i]);
  rowEl.childNodes = kept;
  rowEl.children = kept;
}

// Replace one fixture pane's drawn rows, the way a scroll does.
function dgReplacePaneRows(paneEl, rowEls) {
  for (const rowEl of rowEls) {
    rowEl.parentElement = paneEl;
    rowEl.parentNode = paneEl;
  }
  paneEl.childNodes = rowEls;
  paneEl.children = rowEls;
}

// An ARIA grid that groups its data rows, with the header row outside the
// group. redraw() replaces the group's rows and leaves the header row in
// place, which is what a scroll of a virtualized grid does.
function makeScrollingRowgroupGrid(headerTexts, dataRows) {
  function makeRoleRow(cellTexts) {
    const cellEls = cellTexts.map(makeGridCellWithTextNode);
    const row = makeElementNode('g-row', cellEls);
    row.children = cellEls;
    row.querySelectorAll = (sel) => (sel === GRID_CELL_SELECTOR ? cellEls : []);
    return row;
  }
  const headerRow = makeRoleRow(headerTexts);
  let dataRowEls = dataRows.map(makeRoleRow);
  const rowgroup = makeElementNode('', []);
  rowgroup.querySelectorAll = (sel) => (sel === '[role="row"]' ? dataRowEls : []);
  const wrapperEl = makeElementNode('aria-grid', [headerRow, rowgroup]);
  wrapperEl.tagName = 'DIV';
  wrapperEl.matches = (sel) => sel === GRID_ARIA_SELECTOR_TEXT;
  wrapperEl.querySelector = () => null;
  wrapperEl.querySelectorAll = function (sel) {
    if (sel === '[role="rowgroup"]') return [rowgroup];
    if (sel === '[role="row"]') return [headerRow].concat(dataRowEls);
    return [];
  };
  wrapperEl.getAttribute = (name) => (name === 'role' ? 'grid' : null);
  wrapperEl.getBoundingClientRect = () => (
    { top: 20, right: 420, bottom: 260, left: 20, width: 400, height: 240 });
  return {
    wrapperEl,
    headerRow,
    dataRowEls: () => dataRowEls,
    redraw(rows) { dataRowEls = rows.map(makeRoleRow); },
  };
}

// A native table whose first row sits in a head section. The adapter reads
// the row's parent, so the section is a parent stub carrying the tag name.
function makeHeadSectionTable(headerTexts, dataRows) {
  const table = makeTablePillboxTestTable(
    [headerTexts.map((text) => ({ tag: 'td', text }))].concat(
      dataRows.map((rowTexts) => rowTexts.map((text) => ({ tag: 'td', text })))));
  table.rows[0].parentElement = { tagName: 'THEAD' };
  return table;
}

// A nest whose chain root fails the data test while two qualifying children
// pass it: the shape that leaves the configured depth crowded with no
// shallower depth to fall back to.
//
// The root's own row read comes from the row group under it, which holds two
// rows of text and no number, so the root fails the data test. The two panes
// sit outside that row group and hold their own rows, so each passes. Both
// panes carry the table role rather than the grid role, which keeps the grid
// adapter's scroll-container lookup on the root itself.
function makeCrowdedNest() {
  const textCell = (text) => {
    const cell = makeDgNode('DIV', 'text-cell', null, [makeTextNode(text)]);
    cell.textContent = text;
    cell.innerText = text;
    return cell;
  };
  const textRow = (cellTexts) => makeDgNode('DIV', 'text-row', 'row', cellTexts.map(textCell));
  const rowGroupEl = makeDgNode('DIV', 'text-rowgroup', 'rowgroup', [
    textRow(['alpha', 'north']),
    textRow(['bravo', 'south']),
  ]);
  const paneAEl = makeDgNode('DIV', 'crowded-pane-a', 'table', [
    makeDgRow(0, ['alpha', '7,318,204']),
    makeDgRow(1, ['bravo', '551,077']),
  ]);
  const paneBEl = makeDgNode('DIV', 'crowded-pane-b', 'table', [
    makeDgRow(0, ['charlie', '2,140,663']),
    makeDgRow(1, ['delta', '73,915']),
  ]);
  const rootEl = makeDgNode('DIV', 'crowded-root', 'table', [rowGroupEl, paneAEl, paneBEl]);
  return { rootEl, paneAEl, paneBEl };
}

// ---------------------------------------------------------------------------
// The sidebar harness: it loads sidebar.js against a fake page and a fake
// Chrome, and drives the sidebar's real message listener. The model holds
// enabled:false and a non-default range expression, so a test that drifts
// the controls away from the model can check that a redraw read restores
// them.
// ---------------------------------------------------------------------------
// Options:
//   - captureMarks: the mark word of each capture mark element the page holds.
//   - pageAnswers: false makes the tab answer no request outside h.answers
//     and holdTopics, which shows the sidebar's state before any answer arrives.
//   - holdTopics: the request topics whose answer waits until the test calls
//     answerHeld.
//   - answers: the per-topic answers the harness starts with, for a request
//     the sidebar sends while it loads; a test changes them through h.answers.
//   - noTabs: the page has no tabs interface.
//   - windowId: the window the tab lookup reports.
//   - fakeTimers: timers wait until the test calls runTimers.
//   - screenshotOn: the sidebar loads with its screenshot constant on.
function makeIssue251SidebarHarness(opts) {
  if (constantsCode === null || sidebarCoreCode === null || busCode === null) {
    return null;
  }

  const makeEl = (tagName, sharedClasses) => makeFakeElement(tagName, { classes: sharedClasses });

  const statusEl = makeEl();
  const enabledEl = makeEl();
  const rangeExprEl = makeEl();

  const bodyClasses = new Set();
  const captureBody = makeEl('BODY', bodyClasses);
  Object.defineProperty(captureBody, 'offsetWidth', { get() { return 0; } });

  // Memoized: sidebar.js grabs each control once as it loads and attaches
  // listeners to it; a test must be able to reach that SAME element (via
  // el(id) on the returned harness) to fire those listeners.
  const elsById = { status: statusEl, enabled: enabledEl, rangeExpr: rangeExprEl };
  const captureMarkEls = ((opts && opts.captureMarks) || []).map((mark) => {
    const markEl = makeEl();
    markEl.dataset.mark = mark;
    return markEl;
  });
  const captureDoc = Object.assign(makeEl('DOCUMENT'), {
    querySelectorAll: (selector) => (selector === '.capture-mark' ? captureMarkEls : []),
    readyState: 'complete',
    body: captureBody,
    // The suite's log module also feeds the toast view, which draws a warn
    // row's toast on this document.
    head: makeEl('HEAD'),
    getElementById(id) {
      if (!elsById[id]) elsById[id] = makeEl();
      return elsById[id];
    },
    createElement(tag) { return makeEl(tag); },
  });

  // The model's settings differ from the shipped defaults on two controls,
  // so a redraw read is distinguishable from a reset to the defaults: after
  // any redraw read the sidebar must show enabled:false and rangeExpr 'B2:E8'.
  const modelSettings = Object.assign({}, DR_DEFAULTS, { enabled: false, rangeExpr: 'B2:E8' });
  let onMessageHandler = null;
  const tabMessages = [];
  // Every request sent to a tab, with the tab it names. A test never clears it.
  const tabRequests = [];
  const tabLookups = [];
  const tabListeners = {};
  const pageMessages = [];
  // The answers a request gets: holdTopics keep the answer until the test
  // releases it; answers[topic] (a value, or a function of the request)
  // replaces the default answer, which answerDefault gives.
  const holdTopics = (opts && opts.holdTopics) || [];
  const held = [];
  const answers = Object.assign({}, opts && opts.answers);
  const answerRequest = (msg, cb, answerDefault) => {
    if (holdTopics.includes(msg.topic)) {
      held.push({ topic: msg.topic, msg, answer: cb });
    } else if (Object.prototype.hasOwnProperty.call(answers, msg.topic)) {
      const answer = answers[msg.topic];
      cb(typeof answer === 'function' ? answer(msg) : answer);
    } else {
      answerDefault();
    }
  };
  const answerTabLookup = () => tabLookups[0]([{ id: SIDEBAR_HARNESS_TAB, windowId: opts && opts.windowId }]);
  const captureChrome = {
    runtime: {
      onMessage: { addListener(fn) { onMessageHandler = fn; } },
      // A request to the service worker. By default nothing answers, as with
      // no responder registered.
      sendMessage(msg, cb) {
        pageMessages.push(msg);
        answerRequest(msg, cb, () => cb(undefined));
      },
      lastError: null,
    },
    tabs: {
      // The first query is the sidebar asking for its own tab; holdTabLookup
      // keeps that answer until the test calls answerTabLookup. The bus sends
      // any later query, for a request that names no tab, and gets another tab.
      query(q, cb) {
        tabLookups.push(cb);
        if (tabLookups.length > 1) cb([{ id: SIDEBAR_HARNESS_TAB + 1 }]);
        else if (!(opts && opts.holdTabLookup)) answerTabLookup();
      },
      onActivated: { addListener(fn) { tabListeners.activated = fn; } },
      onUpdated: { addListener(fn) { tabListeners.updated = fn; } },
      onRemoved: { addListener(fn) { tabListeners.removed = fn; } },
      sendMessage(tabId, msg, cb) {
        tabMessages.push(msg);
        tabRequests.push({ topic: msg.topic, tabId });
        answerRequest(msg, cb, () => {
          if (opts && opts.pageAnswers === false) return;
          if (msg.topic === 'request:activeTable') {
            cb({ settings: modelSettings, samples: { top: [], other: [] }, maxMag: 0 });
          } else {
            // The settings apply. Chrome hands back the responder's value on
            // success and nothing when nobody answered, which is the fact the
            // sidebar reads for bound versus unbound.
            cb(captureChrome.runtime.lastError ? undefined : { ok: true });
          }
        });
      },
    },
  };

  if (opts && opts.noTabs) delete captureChrome.tabs;

  const timers = [];
  const savedDoc = global.document;
  const savedChrome = global.chrome;
  const savedWindow = global.window;
  const savedSetTimeout = global.setTimeout;
  global.document = captureDoc;
  global.chrome = captureChrome;
  let windowCloses = 0;
  global.window = {
    addEventListener() {}, close() { windowCloses++; }, getComputedStyle: () => ({ display: 'block' }),
  };
  if (opts && opts.fakeTimers) {
    global.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  }

  let sidebarSrc = fs.readFileSync(path.join(__dirname, 'sidebar.js'), 'utf8');
  let evalError = null;
  let sidebar = null;
  let lensControl = null;
  if (opts && opts.screenshotOn) {
    const off = 'const CAPTURE_SCREENSHOT_ON = false;';
    if (!sidebarSrc.includes(off)) evalError = new Error('sidebar.js holds no screenshot constant set to off');
    sidebarSrc = sidebarSrc.replace(off, 'const CAPTURE_SCREENSHOT_ON = true;');
  }
  try {
    [sidebar, lensControl] = eval([constantsCode, sidebarCoreCode, busCode, lensControlCode, sidebarSrc,
      '[DR_SIDEBAR, DR_LENS_CONTROL];'].join('\n'));
  } catch (e) {
    evalError = e;
  }

  // A sidebar that did not load has no lens control.
  const lensPart = (className) => elsById.dualWrap && lensControlPart(elsById.dualWrap, className);

  return {
    statusEl, enabledEl, rangeExprEl, bodyClasses, evalError, tabMessages, tabRequests, captureMarkEls,
    answerTabLookup,
    // The listeners the sidebar registered on the tabs interface: activated,
    // updated, and removed.
    tabListeners,
    // The sidebar's package object, or null when the sidebar did not load.
    sidebar,
    // The lens control's package object, or null when the sidebar did not load.
    lensControl,
    // The requests the sidebar sent to the service worker.
    pageMessages,
    // The page body, for the listeners the sidebar registers there.
    body: captureBody,
    // Requests held by holdTopics, oldest first, as { topic, msg, answer }.
    held,
    // Per-topic answers: set answers[topic] to a value, or a function of the
    // request, to replace the default answer; delete the key to restore it.
    answers,
    // The timers the sidebar set under fakeTimers, as { fn, ms }.
    timers,
    windowCloses() { return windowCloses; },
    // Fake the track's size before the press: the drag handler reads the
    // track's box once, at pointer down.
    track: lensPart('dual-track'),
    ticks: lensPart('dual-ticks'),
    topThumb: lensPart('dual-thumb top'),
    otherThumb: lensPart('dual-thumb other'),
    // The settings the redraw read answers with; a test that changes a field
    // changes the next answer.
    modelSettings,
    chromeMock: captureChrome,
    el(id) { return elsById[id]; },
    // sender: the message's sender; the bound tab's content script when absent.
    dispatch(msg, sender) { onMessageHandler(msg, sender || FROM_SIDEBAR_TAB, () => {}); },
    // Answer the oldest held request of a topic with a value, as the page would.
    answerHeld(topic, value) {
      const at = held.findIndex((request) => request.topic === topic);
      const request = held.splice(at, 1)[0];
      request.answer(value);
    },
    // Run every timer set under fakeTimers, in order, and clear the list.
    runTimers() { timers.splice(0).forEach((timer) => timer.fn()); },
    // Drive the listeners the sidebar registered on the document.
    fireDocument(type, evt) { captureDoc.fire(type, evt); },
    documentListenerCount(type) { return captureDoc.listenerCount(type); },
    // Run every listener the sidebar registered on the page body for one
    // event type, as an event that bubbled up from a page element would.
    fireBody(type, evt) { captureBody.fire(type, evt); },
    restore() {
      global.setTimeout = savedSetTimeout;
      global.document = savedDoc;
      global.chrome = savedChrome;
      global.window = savedWindow;
    },
  };
}

// The nine stops of the sidebar's lens control, left to right, and the stop
// the default offsets rest on.
const LENS_STOPS = [-2, -1.5, -1, -0.25, -0.5, 0, 0.25, 0.5, 1];
const LENS_DEFAULT_STOP = 4;
// The unbound message: what the status line shows while no table is bound.
const SIDEBAR_UNBOUND_MESSAGE = 'Right-click a table to connect it here.';

/**
 * Read a sidebar harness through its lens control: where each thumb stands,
 * as a stop index from the left, and the settings the sidebar wrote. The fake
 * track spans 900 pixels from x = 100, so each of the nine stop columns is
 * 100 pixels wide.
 *
 * Returns:
 *   - indexOf(thumb): a thumb's stop index.
 *   - xOfStop(k): the x of the centre of stop k's column.
 *   - isCoupled(): whether the lens control shows its thumbs as coupled.
 *   - draw(top, other): redraw the controls from a model whose offsets are
 *     these.
 *   - writes(): the settings of every write sent.
 */
function sidebarLens(h) {
  h.track.setBox({ left: 100, width: 900 });
  const settingsWrites = () => h.tabMessages
    .filter((m) => m.topic === 'request:applySettings').map((m) => m.settings);
  return {
    indexOf(thumb) { return Math.round(parseFloat(thumb.style.left) * 9 / 100 - 0.5); },
    xOfStop(k) { return 100 + k * 100 + 50; },
    isCoupled: () => h.el('dualWrap').classList.contains('coupled'),
    draw(top, other) {
      h.modelSettings.offsetTop = top;
      h.modelSettings.offsetOther = other;
      h.dispatch({ topic: 'state:tableSwitched' });
      h.tabMessages.length = 0;
    },
    writes: settingsWrites,
  };
}

const CAPTURE_MARK_TOKENS = REDACTION_SHAPE.capture.fields.mark.words;
const CAPTURE_SHOT_DATA_URL = 'data:image/jpeg;base64,QUJDREVGRw==';

/**
 * A promise stand-in that has already settled and runs each handler within
 * the then call. The suite reads every result before its report prints, and a
 * real promise would run the handlers after the report. Like a promise, then
 * returns a settled stand-in, so calls chain, and a missing handler passes the
 * value through. With resolves true it answers with the value; with resolves
 * false it fails with the value as the reason.
 */
function settledThenable(resolves, value) {
  return {
    then(onOk, onFail) {
      const handler = resolves ? onOk : onFail;
      if (!handler) return settledThenable(resolves, value);
      try {
        const result = handler(value);
        return result && typeof result.then === 'function' ? result : settledThenable(true, result);
      } catch (e) {
        return settledThenable(false, e);
      }
    },
  };
}

// A promise stand-in the test answers later, once the sidebar has asked.
function deferredThenable() {
  let onOk = null;
  let onFail = null;
  return {
    then(ok, fail) { onOk = ok; onFail = fail; },
    resolve(value) { onOk(value); },
    reject(reason) { onFail(reason); },
  };
}

/**
 * Run a test on a fresh sidebar harness. A harness that did not load, or that
 * loaded sidebar.js with a stub gap, fails one assertion under the area label
 * and runs no body. The area label is the behavior under test, and each
 * load-failure assertion name starts with it.
 */
function withSidebarHarness(area, opts, body) {
  const h = makeIssue251SidebarHarness(opts);
  if (!h) {
    eq(area + ': source files (constants/core files/bus) present in manifest', false, true);
    return;
  }
  try {
    eq(area + ': sidebar.js loaded with no stub gaps', h.evalError, null);
    if (h.evalError !== null) return;
    body(h);
  } finally {
    h.restore();
  }
}

/**
 * Run a test on a sidebar harness set up to submit captures: a fake page that
 * holds timers, a service worker that answers that submits are on and that
 * each submit uploaded, and a screenshot take that answers
 * CAPTURE_SHOT_DATA_URL. opts.answers replaces an answer the sidebar gets
 * while it loads. The body receives the harness and { shots }, the arguments
 * of each screenshot take.
 */
function withSidebarCapture(opts, body) {
  withSidebarHarness('capture', Object.assign({ captureMarks: CAPTURE_MARK_TOKENS, fakeTimers: true }, opts, {
    answers: Object.assign({ 'request:submitsOn': true, 'request:submitCapture': 'uploaded' }, opts.answers),
  }), (h) => {
    const seen = { shots: [] };
    if (h.chromeMock.tabs) {
      h.chromeMock.tabs.captureVisibleTab = (...args) => {
        seen.shots.push(args);
        return settledThenable(true, CAPTURE_SHOT_DATA_URL);
      };
    }
    body(h, seen);
  });
}

// The submits a sidebar harness sent to the service worker.
function captureSubmits(h) {
  return h.pageMessages.filter((m) => m.topic === 'request:submitCapture');
}

// Run one lens control test on a fresh sidebar whose thumbs rest on the
// given stops, with the track sized.
function withSidebarLens(topStop, otherStop, body) {
  withSidebarHarness('lens control', {}, (h) => {
    const lens = sidebarLens(h);
    lens.draw(LENS_STOPS[topStop], LENS_STOPS[otherStop]);
    body(h, lens, h.topThumb, h.otherThumb);
  });
}

const STATUS_UNBOUND_ANSWER = { settings: DR_DEFAULTS, samples: null, maxMag: null };

// The pressed state of the three mark buttons, in page order.
function capturePressedStates(h) {
  return h.captureMarkEls.map((el) => el.getAttribute('aria-pressed'));
}

/**
 * Give an event target the tag a selector test reads. The sidebar harness's
 * elements match no selector, and a listener that sorts clicks by selector
 * needs a target that answers as its tag would. Only tag-name selectors
 * match; closest() finds no ancestor. The tag name is in upper case, e.g.
 * 'LABEL'. With no harness element given, the tag goes on a new bare target.
 */
function sidebarEventTarget(tagName, el) {
  const target = el || {};
  target.tagName = tagName;
  target.matches = (selector) => selector.split(',')
    .some((part) => part.trim().toUpperCase() === tagName);
  target.closest = () => null;
  return target;
}

// Register one element the way the page does — through the controller's
// registration step, the one writer of the shape fingerprint — and hand back
// the list a later teardown records its table pillbox removal in. The
// document mock's body stub carries no removeChild, so the table pillbox gets
// a parent stub of its own.
function registerFingerprintedTable(table) {
  withTablePillboxDocumentMock(function () { registerDataTable(table); });
  return trackTablePillboxDetach(table);
}

function trackTablePillboxDetach(table) {
  const removedTablePillboxes = [];
  const button = tablePillboxes.get(table);
  if (button) {
    button.parentElement = {
      removeChild(child) { removedTablePillboxes.push(child); child.parentElement = null; },
    };
  }
  return removedTablePillboxes;
}

// The text of every row a function writes to a log buffer while it runs, in
// the order written.
function logRowsDuring(fn, log = DR_LOG) {
  const rows = [];
  const offRow = log.onRow((row) => rows.push(row.text));
  try {
    fn();
  } finally {
    offRow();
  }
  return rows;
}

// ===========================================================================
// One meaning for a table pillbox press
// ===========================================================================
//
// The rule: a press makes the pressed table active and flips its form from
// what the screen shows, writing the table's settings once. The press reads
// nothing about the sidebar.
//
// A helper, because every case below needs the same two things reset: the
// active table and the messages a press sends. Each case's tables are its
// own, so their settings need no reset.
function runPressFixture(setup) {
  const savedActive = DR_MODEL.getActiveTable();
  const sent = [];
  const origSend = global.chrome.runtime.sendMessage;
  global.chrome.runtime.sendMessage = (msg) => { sent.push(msg); };
  // Count settings writes at the model's own publish, which is the one place
  // every write passes through, rather than by wrapping the setter.
  let settingsWrites = 0;
  const unsub = DR_BUS.subscribe('state:settingsChanged', () => { settingsWrites++; });
  // A press that carries a range expression ends in a per-range pulse, which
  // builds overlay elements. An element of the suite's shared document stub has
  // no style; supply full fake elements for the length of the press.
  const origCreateElement = global.document.createElement;
  global.document.createElement = (tag) => makeFakeElement(tag);
  // The first apply injects the highlight style into the document head.
  const origHead = global.document.head;
  if (origHead === undefined) global.document.head = { appendChild() {} };
  try {
    DR_MODEL.setActiveTable(null);
    return setup({ sent, writes: () => settingsWrites, resetWrites: () => { settingsWrites = 0; } });
  } finally {
    unsub();
    if (origHead === undefined) delete global.document.head;
    if (origCreateElement === undefined) delete global.document.createElement;
    else global.document.createElement = origCreateElement;
    global.chrome.runtime.sendMessage = origSend;
    DR_MODEL.setActiveTable(savedActive);
  }
}

// A press that keeps a range expression ends in a per-cell pulse, which
// measures each cell in the range; the toggle-table mock has no layout.
function stubPressCellReads(table) {
  table._cells.forEach((cell) => {
    cell.querySelectorAll = () => [];
    cell.getBoundingClientRect = () => ({ top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 });
  });
}

// A header row, then one row per text, each text beside a label.
function makePressTable(...texts) {
  const table = makeTablePillboxTestTable([[{ tag: 'td', text: 'H' }, { tag: 'td', text: 'V' }]]
    .concat(texts.map((text) => [{ tag: 'td', text: 'R' }, { tag: 'td', text }])));
  stubPressCellReads(table);
  injectTablePillboxEntry(table);
  return table;
}

// The change: two word-only columns in place of three columns of data, and a
// single word in each pinned row. The column count moves from three to two.
function emptyTheDatabaseQueryGridOfNumbers(grid) {
  const places = ['november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra'];
  const states = ['pending', 'running', 'queued', 'halted', 'idle', 'done'];
  grid.pinnedRowEls.forEach((rowEl, i) => dgReplaceRowCells(rowEl, [places[i]]));
  grid.scrollRowEls.forEach((rowEl, i) => dgReplaceRowCells(rowEl, [places[i], states[i]]));
}

function makeIsolatedModel() {
  const vm = require('vm');
  const sandbox = { chrome: global.chrome, console };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(constantsCode + '\n' + busCode + '\n' + modelCode +
    '\nthis.__model = DR_MODEL; this.__bus = DR_BUS;', ctx);
  return { model: sandbox.__model, bus: sandbox.__bus };
}

// ---------------------------------------------------------------------------
// A shared sandbox harness for the bus tests. app/bus.js has
// no DOM dependency, so it runs in its own vm context with only the Chrome
// interfaces stubbed. Each call builds a fresh bus, which matters: a responder
// registration and a subscription both outlive the test that made them, and
// the one-responder rule would make the second test in a file throw for the
// first test's registration.
//
// opts.noTabs        omit chrome.tabs entirely — the content-script context.
// opts.noActiveTab   chrome.tabs.query answers with no tabs.
// opts.throwOnSend   chrome.tabs.sendMessage throws from the call itself.
// opts.reply         the value chrome.tabs.sendMessage hands its callback.
// opts.pageReply     the value chrome.runtime.sendMessage hands its callback.
// opts.throwOnPageSend  chrome.runtime.sendMessage throws from the call itself.
// ---------------------------------------------------------------------------
function makeBusSandbox(opts) {
  const options = opts || {};
  const vm = require('vm');
  const sent = { pages: [], tabs: [], queries: 0 };
  let captured = null;
  const tabs = {
    query(q, cb) { sent.queries++; cb(options.noActiveTab ? [] : [{ id: 7 }]); },
    sendMessage(tabId, msg, cb) {
      sent.tabs.push({ tabId, msg });
      if (options.throwOnSend) throw new Error('send threw');
      if (cb) cb(options.reply);
    },
  };
  const sandbox = {
    chrome: {
      runtime: {
        lastError: null,
        sendMessage(msg, cb) {
          sent.pages.push(msg);
          if (options.throwOnPageSend) throw new Error('send threw');
          if (cb) cb(options.pageReply);
        },
        onMessage: { addListener(fn) { captured = fn; } },
      },
    },
  };
  if (!options.noTabs) sandbox.chrome.tabs = tabs;
  vm.createContext(sandbox);
  vm.runInContext(constantsCode + '\n' + busCode + '\nthis.__DR_BUS = DR_BUS;', sandbox);
  return {
    bus: sandbox.__DR_BUS,
    sent,
    // Call the bus's own onMessage listener the way Chrome would.
    fire(request, sender, sendResponse) {
      return captured(request, sender || {}, sendResponse || function () {});
    },
  };
}

// A label column merged down over two rows,
// and a total row merged across the first two columns.
function makeMergedSpanTable() {
  return makeMockTable([
    [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Q1' }, { tag: 'th', text: 'Q2' }],
    [{ tag: 'td', text: 'West', rowSpan: 2 }, { tag: 'td', text: '1,234' }, { tag: 'td', text: '2,345' }],
    [{ tag: 'td', text: '12,500' }, { tag: 'td', text: '3,210' }],
    [{ tag: 'td', text: 'Total', colSpan: 2 }, { tag: 'td', text: '5,555' }],
  ]);
}

// The same table with every merge written out: the reading each consumer must
// agree with.
function makeUnmergedSpanTable() {
  return makeMockTable([
    [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Q1' }, { tag: 'th', text: 'Q2' }],
    [{ tag: 'td', text: 'West' }, { tag: 'td', text: '1,234' }, { tag: 'td', text: '2,345' }],
    [{ tag: 'td', text: 'West' }, { tag: 'td', text: '12,500' }, { tag: 'td', text: '3,210' }],
  ]);
}

// Declare merges on a grid the way a page does, through the accessibility
// attributes. Every cell answers the attribute read, as a page element does;
// only the cells named here answer with a span.
function declareGridSpans(grid, spansByCellIndex) {
  grid.cellEls.forEach(function (cellEl, idx) {
    const spans = spansByCellIndex[idx] || {};
    cellEl.getAttribute = function (name) {
      if (name === 'aria-colspan') return spans.colSpan ? String(spans.colSpan) : null;
      if (name === 'aria-rowspan') return spans.rowSpan ? String(spans.rowSpan) : null;
      return null;
    };
  });
  return grid;
}

function adapterColumnsOf(el) {
  return makeAdapter(el).getRows().map((row) => row.getCells().map((cell) => cell.columnIndex));
}

// The observers the page model reports to. The harness clears the list.
const rwObservers = [];

let rwDeliveringToObserver = false;

class RewriteObserver {
  constructor(callback) { this.callback = callback; this.target = null; this.queue = []; }
  observe(target) {
    this.target = target;
    if (!rwObservers.includes(this)) rwObservers.push(this);
  }
  disconnect() {
    this.target = null;
    this.queue = [];
    const at = rwObservers.indexOf(this);
    if (at >= 0) rwObservers.splice(at, 1);
  }
}

function rwRecordMutation(node) {
  for (const observer of rwObservers) {
    for (let at = node; at; at = at.parentNode) {
      if (at === observer.target) { observer.queue.push({ target: node }); break; }
    }
  }
}

function rwDeliverMutations() {
  for (const observer of rwObservers.slice()) {
    if (observer.queue.length === 0) continue;
    const records = observer.queue;
    observer.queue = [];
    rwDeliveringToObserver = true;
    try { observer.callback(records, observer); } finally { rwDeliveringToObserver = false; }
  }
}

function rwText(value) {
  let current = value;
  const node = {
    nodeType: 3, childNodes: null, parentNode: null, parentElement: null, writes: 0,
    get nodeValue() { return current; },
    set nodeValue(v) { current = v; node.writes++; rwRecordMutation(node); },
  };
  return node;
}

function rwTextNodesOf(root) {
  const found = [];
  (function visit(node) {
    for (const child of node.childNodes || []) {
      if (child.nodeType === 3) found.push(child);
      else visit(child);
    }
  })(root);
  return found;
}

function rwSerialize(node) {
  if (node.nodeType === 3) return node.nodeValue;
  const tag = node.tagName.toLowerCase();
  return '<' + tag + '>' + node.childNodes.map(rwSerialize).join('') + '</' + tag + '>';
}

function rwClone(node) {
  if (node.nodeType === 3) return rwText(node.nodeValue);
  return rwEl(node.tagName, node._attrs, node.childNodes.map(rwClone));
}

function rwSetChildren(el, children) {
  el.childNodes = children;
  for (const child of children) { child.parentNode = el; child.parentElement = el; }
  rwRecordMutation(el);
}

// One element. innerHTML reads the markup, and a write of markup the element
// served before puts a fresh copy of those nodes in, the way the browser
// parses markup into new nodes.
function rwEl(tagName, attrs, children) {
  const classes = new Set();
  const snapshots = new Map();
  const el = {
    nodeType: 1, tagName: String(tagName).toUpperCase(), childNodes: [],
    parentNode: null, parentElement: null, dataset: {}, style: {}, title: '',
    _attrs: Object.assign({}, attrs || {}), innerHTMLWrites: 0,
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    get className() { return Array.from(classes).join(' '); },
    get children() { return el.childNodes.filter((node) => node.nodeType === 1); },
    get textContent() { return rwTextNodesOf(el).map((node) => node.nodeValue).join(''); },
    // The browser leaves a hidden element's text out of its ancestors'
    // rendered text, and an element that is hidden itself, or sits inside a
    // hidden one, answers with its whole text.
    get innerText() {
      if (!el.checkVisibility()) return el.textContent;
      return (function visible(node) {
        return node.childNodes.map((child) => {
          if (child.nodeType === 3) return child.nodeValue;
          return child.getAttribute('hidden') !== null ? '' : visible(child);
        }).join('');
      })(el);
    },
    // The browser lays out no box for a hidden element or anything inside it.
    checkVisibility() {
      for (let at = el; at && at.nodeType === 1; at = at.parentNode) {
        if (at.getAttribute('hidden') !== null) return false;
      }
      return true;
    },
    get innerHTML() {
      const markup = el.childNodes.map(rwSerialize).join('');
      snapshots.set(markup, el.childNodes.map(rwClone));
      return markup;
    },
    set innerHTML(markup) {
      el.innerHTMLWrites++;
      const nodes = snapshots.get(markup);
      rwSetChildren(el, nodes ? nodes.map(rwClone) : [rwText(markup)]);
    },
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(el._attrs, name) ? el._attrs[name] : null; },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(el._attrs, name); },
    setAttribute(name, value) { el._attrs[name] = String(value); },
    removeAttribute(name) { delete el._attrs[name]; if (name === 'title') el.title = ''; },
    matches(selector) { return dgNodeMatches(el, selector); },
    querySelector(selector) { return dgDescendantsMatching(el, selector)[0] || null; },
    querySelectorAll(selector) { return dgDescendantsMatching(el, selector); },
    contains(other) {
      for (let at = other; at; at = at.parentNode) if (at === el) return true;
      return false;
    },
    closest(selector) {
      for (let at = el; at && at.nodeType === 1; at = at.parentNode) if (dgNodeMatches(at, selector)) return at;
      return null;
    },
  };
  giveBox(el, { top: 10, left: 10, width: 400, height: 200 });
  if (el.tagName === 'TABLE') {
    // The table's own rows, as the browser orders them: the head section's
    // first, the footer section's last. A table nested in a cell keeps its
    // rows to itself.
    Object.defineProperty(el, 'rows', {
      get() {
        const rowsOf = (section) => section.children.filter((child) => child.tagName === 'TR');
        const own = (tag) => el.children.filter((child) => child.tagName === tag).flatMap(rowsOf);
        const middle = el.children.flatMap((child) => (child.tagName === 'TR' ? [child]
          : child.tagName === 'TBODY' ? rowsOf(child) : []));
        return own('THEAD').concat(middle, own('TFOOT'));
      },
    });
  }
  if (el.tagName === 'TR') {
    Object.defineProperty(el, 'cells', {
      configurable: true,
      get() { return el.children.filter((c) => c.tagName === 'TD' || c.tagName === 'TH'); },
    });
  }
  rwSetChildren(el, children || []);
  return el;
}

// A cell's contents: a string is one text piece; an array lists pieces, each
// a string for a bare text piece or { tag, text, hidden } for a piece inside
// its own element, hidden when the page hides that element.
function rwPieces(spec) {
  const items = Array.isArray(spec) ? spec : [spec];
  return items.map((item) => (typeof item === 'string'
    ? rwText(item)
    : rwEl(item.tag, item.hidden ? { hidden: '' } : {}, [rwText(item.text)])));
}

/**
 * Draw one table of either kind from the same sections, each feature in its
 * native form or its grid form.
 *
 * A section is { part, rows, grouped }. On a native table the part picks the
 * wrapper: 'head' a <thead>, 'body' a <tbody>, 'foot' a <tfoot>, and 'bare'
 * none, so the rows sit in the <table> itself. On a grid, a grouped section
 * draws its rows inside one row group and any other section draws them in
 * the grid itself. A row is a list of cell specs, or { cells, hidden } for a
 * row the page hides. A cell spec is a pieces spec (see rwPieces), or
 * { pieces, header, colSpan, rowSpan, hidden, nested }: header 'col' draws a
 * <th> or the column-header role, 'row' a <th scope="row"> or the row-header
 * role; the spans draw the merge attributes of each kind; hidden draws a
 * hidden cell; nested, { sections, opts, kind }, draws a table inside the
 * cell, after its pieces, of the same kind unless `kind` names the other.
 *
 * Returns { table, sectionEls }: sectionEls holds each section's wrapper, or
 * the table itself for a section with none.
 */
function rwDrawTable(kind, sections, opts) {
  const options = opts || {};
  const isNative = kind === 'native';
  const isCellObject = (spec) => spec !== null && typeof spec === 'object' && !Array.isArray(spec) && 'pieces' in spec;
  const makeCell = (spec) => {
    const cell = isCellObject(spec) ? spec : { pieces: spec };
    const attrs = {};
    if (isNative) {
      if (cell.header === 'row') attrs.scope = 'row';
      if (cell.colSpan !== undefined) attrs.colspan = String(cell.colSpan);
      if (cell.rowSpan !== undefined) attrs.rowspan = String(cell.rowSpan);
    } else {
      attrs.role = cell.header === 'col' ? 'columnheader'
        : cell.header === 'row' ? 'rowheader'
          : (options.cellRole || 'cell');
      if (cell.colSpan !== undefined) attrs['aria-colspan'] = String(cell.colSpan);
      if (cell.rowSpan !== undefined) attrs['aria-rowspan'] = String(cell.rowSpan);
    }
    if (cell.hidden) attrs.hidden = '';
    const tag = isNative ? (cell.header ? 'th' : 'td') : 'div';
    const nested = cell.nested ? [rwDrawTable(cell.nested.kind || kind, cell.nested.sections, cell.nested.opts).table] : [];
    const el = rwEl(tag, attrs, rwPieces(cell.pieces).concat(nested));
    // A native cell answers its spans as properties: the value the drawn
    // cell gives, copied as written (a browser would clamp it), or 1 with none.
    if (isNative) {
      el.colSpan = cell.colSpan === undefined ? 1 : cell.colSpan;
      el.rowSpan = cell.rowSpan === undefined ? 1 : cell.rowSpan;
    }
    return el;
  };
  const makeRow = (row) => {
    const spec = Array.isArray(row) ? { cells: row } : row;
    const attrs = isNative ? {} : { role: 'row' };
    if (spec.hidden) attrs.hidden = '';
    return rwEl(isNative ? 'tr' : 'div', attrs, spec.cells.map(makeCell));
  };
  const NATIVE_WRAPPERS = { head: 'thead', body: 'tbody', foot: 'tfoot', bare: null };
  const children = [];
  const wrappers = sections.map((section) => {
    const rowEls = section.rows.map(makeRow);
    const wrapperTag = isNative ? NATIVE_WRAPPERS[section.part] : (section.grouped ? 'div' : null);
    if (wrapperTag === undefined) throw new Error(`rwDrawTable: no native wrapper for part ${section.part}`);
    if (!wrapperTag) {
      children.push(...rowEls);
      return null;
    }
    const wrapper = rwEl(wrapperTag, isNative ? {} : { role: 'rowgroup' }, rowEls);
    children.push(wrapper);
    return wrapper;
  });
  if (options.caption !== undefined) {
    children.unshift(rwEl(isNative ? 'caption' : 'div', isNative ? {} : { role: 'caption' },
      [rwText(options.caption)]));
  }
  const table = isNative
    ? rwEl('table', {}, children)
    : rwEl('div', { role: options.gridRole || 'grid' }, children);
  return { table, sectionEls: wrappers.map((wrapper) => wrapper || table) };
}

// Rows are found by tag, role, or vendor class, so a row with none of them is not read.
function writtenRowsAfterPass(table, patch) {
  try {
    roundTableUnder(table, Object.assign({}, DR_DEFAULTS, patch));
    return table.querySelectorAll('tr, [role="row"], .dg--virtual-row').map((row) => row.children.map((cell) => cell.textContent));
  } finally {
    DR_MODEL.unregisterTable(table);
  }
}

/**
 * Draw one table of either kind from the same rows. A native table holds a
 * head section for the header and a body for the rows; a grid holds its
 * header row outside a row group and its data rows inside it, or its data
 * rows alone with no header.
 */
function rwBuildTable(kind, rows, opts) {
  const header = (opts && opts.header) || null;
  const isNative = kind === 'native';
  const headSection = header
    ? [{ part: 'head', rows: [header.map((text) => ({ pieces: text, header: 'col' }))] }]
    : [];
  const { table, sectionEls } = rwDrawTable(kind,
    headSection.concat([{ part: 'body', rows, grouped: !!header }]));
  const body = sectionEls[sectionEls.length - 1];
  const makeRow = (specs) => rwDrawTable(kind, [{ part: 'bare', rows: [specs] }]).table.children[0];
  const rowEl = (r) => body.children[r];
  const cell = (r, c) => rowEl(r).children[c];
  return {
    kind, table,
    cell,
    pieces: (r, c) => rwTextNodesOf(cell(r, c)),
    text: (r, c) => cell(r, c).textContent,
    // The page writes a new text into one piece of a cell, in place.
    write: (r, c, text, k) => { rwTextNodesOf(cell(r, c))[k || 0].nodeValue = text; },
    // The page redraws a cell's contents with new pieces, in place.
    redraw: (r, c, spec) => rwSetChildren(cell(r, c), rwPieces(spec)),
    addRow: (specs) => rwSetChildren(body, body.childNodes.concat([makeRow(specs)])),
    headerWrite: (c, text) => {
      const headerCells = isNative ? table.rows[0].cells : table.children[0].children;
      rwTextNodesOf(headerCells[c])[0].nodeValue = text;
    },
    rowTexts: () => body.children.map((row) => row.children.map((c) => c.textContent)),
  };
}

// A flex wrapper of word sections, laid out as repeated blocks, around a
// table or a grid. The wrapper repeats like a grid but holds no number of its
// own; only the table inside it does.
function wrapperOfWordSections(inner) {
  const breaks = (els) => els.flatMap((el, i) => (i === 0 ? [el] : [rwText('\n'), el]));
  const block = (display, children) => {
    const el = rwEl('div', {}, breaks(children));
    el._display = display;
    return el;
  };
  const leaf = (text) => rwEl('div', {}, [rwText(text)]);
  const section = (a, b) => block('block', [leaf(a), leaf(b)]);
  const first = section('Overview', 'Team totals');
  const middle = inner.wrapped ? block('block', [inner.el]) : inner.el;
  const wrapper = block('flex', [first, section('Filters', 'Region'), middle, section('Notes', 'Draft'), section('Help', 'Contact')]);
  const page = rwEl('body', {}, [wrapper]);
  return { wrapper, word: first.children[0], page, block, leaf };
}

/**
 * Draw a grid in the order-summary shape: a header row of two column-header
 * elements, then one row group whose rows each hold one row-header label
 * beside one cell-role amount. The third label nests a button and a tooltip
 * the way a storefront's duties row does, so the label's text pieces sit
 * under extra elements. Invented values at magnitudes 0 and 1.
 */
function rwBuildLabelledGrid() {
  const headerRow = rwEl('div', { role: 'row' }, [
    rwEl('div', { role: 'columnheader' }, [rwText('Item')]),
    rwEl('div', { role: 'columnheader' }, [rwText('Amount')]),
  ]);
  const label = (text) => rwEl('div', { role: 'rowheader' }, [rwEl('span', {}, [rwText(text)])]);
  const dutiesLabel = rwEl('div', { role: 'rowheader' }, [
    rwEl('div', {}, [
      rwEl('span', {}, [rwText('Duties')]),
      rwEl('button', { type: 'button', 'aria-label': 'Why duties apply' }, [
        rwEl('span', { 'aria-hidden': 'true' }, []),
      ]),
      rwEl('div', { role: 'tooltip', 'aria-hidden': 'true' }, [rwText('Shipped from another country.')]),
    ]),
  ]);
  const amount = (text) => rwEl('div', { role: 'cell' }, [rwEl('span', {}, [rwText(text)])]);
  const row = (labelEl, text) => rwEl('div', { role: 'row' }, [labelEl, amount(text)]);
  const rowEls = [
    row(label('Subtotal · 2 items'), '$48.60'),
    row(label('Shipping'), '$12.00'),
    row(dutiesLabel, '$7.35'),
    row(label('Taxes'), '$9.84'),
    row(label('Total'), 'CAD$77.79'),
  ];
  const group = rwEl('div', { role: 'rowgroup' }, rowEls);
  const table = rwEl('div', { role: 'table' }, [headerRow, group]);
  return { table, rowEls: [headerRow].concat(rowEls) };
}

/**
 * Run one case against the page model: the observer stand-in, a fake clock
 * for every timer, and a tree walker over the model's text nodes.
 * page.advance(ms) delivers queued mutation records and runs every timer due
 * inside the window, in due order. page.advanceBusy(ms) stands for a page that
 * never pauses: the queued records arrive before any timer runs, and a timer
 * they schedule waits for the next call. page.passes() counts the settle waits
 * that ended, each one a re-apply pass or a pending table's re-test: timers an
 * observer callback scheduled.
 */
function withRewritePage(fn) {
  const saved = {
    MutationObserver: global.MutationObserver,
    setTimeout: global.setTimeout,
    clearTimeout: global.clearTimeout,
    now: Date.now,
    walker: global.document.createTreeWalker,
    createElement: global.document.createElement,
  };
  // The page model has no createElement; a case that draws an element, such as
  // a table pillbox, supplies its own.
  delete global.document.createElement;
  const clock = { now: 5000000 };
  const timers = [];
  global.MutationObserver = RewriteObserver;
  global.setTimeout = (callback, ms) => {
    timers.push({ callback, due: clock.now + (ms || 0), cancelled: false, ran: false,
      fromObserver: rwDeliveringToObserver });
    return timers.length - 1;
  };
  global.clearTimeout = (id) => { if (timers[id]) timers[id].cancelled = true; };
  Date.now = () => clock.now;
  global.document.createTreeWalker = (root) => {
    const nodes = rwTextNodesOf(root);
    return { nextNode: () => nodes.shift() || null };
  };
  const page = {
    advance(ms) {
      const until = clock.now + ms;
      for (let guard = 0; guard < 100; guard++) {
        rwDeliverMutations();
        const due = timers.filter((t) => !t.cancelled && !t.ran && t.due <= until)
          .sort((a, b) => a.due - b.due)[0];
        if (!due) break;
        clock.now = Math.max(clock.now, due.due);
        due.ran = true;
        due.callback();
      }
      clock.now = until;
    },
    advanceBusy(ms) {
      const queued = timers.slice();
      clock.now += ms;
      rwDeliverMutations();
      for (const timer of queued) {
        if (timer.cancelled || timer.ran || timer.due > clock.now) continue;
        timer.ran = true;
        timer.callback();
      }
    },
    settle() { page.advance(3000); },
    passes: () => timers.filter((t) => t.ran && t.fromObserver).length,
    pendingPasses: () => timers.filter((t) => !t.ran && !t.cancelled && t.fromObserver).length,
    now: () => clock.now,
  };
  try {
    fn(page);
  } finally {
    global.MutationObserver = saved.MutationObserver;
    global.setTimeout = saved.setTimeout;
    global.clearTimeout = saved.clearTimeout;
    Date.now = saved.now;
    if (saved.walker === undefined) delete global.document.createTreeWalker;
    else global.document.createTreeWalker = saved.walker;
    if (saved.createElement !== undefined) global.document.createElement = saved.createElement;
    rwObservers.length = 0;
  }
}

// Run one case on each table kind, with the table's registry entry and
// every re-apply resource cleared afterwards.
function eachRewriteKind(kinds, run) {
  for (const kind of kinds) {
    withRewritePage((page) => {
      const tables = [];
      const savedActive = DR_MODEL.getActiveTable();
      const build = (rows, opts) => { const t = rwBuildTable(kind, rows, opts); tables.push(t.table); return t; };
      try {
        run(kind, page, build);
      } catch (e) {
        eq(`#421 a case on the ${kind} kind runs without an exception`, String((e && e.stack) || e), null);
      } finally {
        for (const table of tables) {
          resetTable(table);
          forgetRegisteredTable(table);
        }
        DR_MODEL.setActiveTable(savedActive);
      }
    });
  }
}

// Right-click the second cell of the first row below any header, on a table
// that is off: the settings the redraw read then answers, and the rows' texts.
function rightClickRead(kind, rows, opts) {
  let read = null;
  withRightClickSandbox((ctx) => {
    // The sandbox's own document, which the sandbox replaces afterwards.
    global.document.createTreeWalker = (root) => {
      const nodes = rwTextNodesOf(root);
      return { nextNode: () => nodes.shift() || null };
    };
    const built = rwBuildTable(kind, rows, opts);
    ctx.contextmenuHandler({ target: built.cell(0, 1) });
    read = { settings: ctx.ask({ topic: 'request:activeTable' }).settings, texts: built.rowTexts() };
  });
  return read;
}

// Read the list of table kind pairs: each row's key, state, and note. Every
// failure to find the list returns null, so a renamed heading or a reshaped
// row fails the run rather than leaving nothing to compare.
function tkReadPairList() {
  const pairsMd = fs.readFileSync(path.join(__dirname, '..', 'docs', 'table-kind-pairs.md'), 'utf8');
  const lines = pairsMd.split('\n');
  const start = lines.findIndex((line) => line.trim() === '# Table kind pairs');
  if (start === -1) return null;
  const header = lines.findIndex((line, i) => i > start && line.startsWith('| Key |'));
  if (header === -1) return null;
  const columns = lines[header].split('|').slice(1, -1).map((cell) => cell.trim());
  const rows = [];
  for (let i = header + 2; i < lines.length && lines[i].startsWith('|'); i++) {
    const cells = lines[i].split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length !== columns.length) return null;
    const row = {};
    columns.forEach((name, c) => { row[name] = cells[c]; });
    const key = /^`([a-z-]+)`$/.exec(row.Key);
    if (!key) return null;
    rows.push({ key: key[1], state: row.State, note: row.Note });
  }
  return rows.length > 0 ? rows : null;
}

// Every cell of a table, by row and grid column, with the text it holds.
function tkCellTexts(table) {
  const cells = [];
  makeAdapter(table).getRows().forEach((row, r) => {
    for (const cell of row.getCells()) cells.push({ at: `${r}:${cell.columnIndex}`, text: cell.el.textContent });
  });
  return cells;
}

// One kind's reading of one pair under one settings object: each data table
// detection finds, in the order it finds them, with each cell's text before
// and after that table alone is simplified. A pair's `place` function puts the
// drawn table in its page (inside a hidden or off-screen box, for example). Each table is simplified on a
// fresh drawing, so a table nested in another reads the same whichever one
// the user turns on. A grid carries the table role unless the pair names
// another, since the cell role belongs inside it.
function tkRead(kind, pair, settings) {
  const drawOpts = Object.assign({ gridRole: 'table' }, pair.opts);
  const place = pair.place || ((table) => table);
  const foundIn = (table) => scannedHandles(rwEl('div', {}, [place(table)]), { styleProbe: inlineStyleProbe })
    .filter((el) => isDataTable(el));
  // The count runs on the rewrite page too: the data test reads each cell
  // through the per-cell read the pass runs, and its markup range read walks
  // the cell's text pieces with the page's tree walker.
  let count = 0;
  withRewritePage(() => { count = foundIn(rwDrawTable(kind, pair.sections, drawOpts).table).length; });
  const tables = [];
  for (let i = 0; i < count; i++) {
    withRewritePage(() => {
      const handle = foundIn(rwDrawTable(kind, pair.sections, drawOpts).table)[i];
      const before = tkCellTexts(handle);
      try {
        roundTableUnder(handle, settings);
        tables.push(tkCellTexts(handle).map((cell, c) => ({
          at: cell.at, text: cell.text, changed: !before[c] || before[c].text !== cell.text,
        })));
      } finally {
        resetTable(handle);
        forgetRegisteredTable(handle);
      }
    });
  }
  return { found: count > 0, tables };
}

// The differences between the two kinds' readings, one line each. An empty
// list means the pair gives the same result.
function tkCompare(native, grid) {
  if (native.tables.length !== grid.tables.length) {
    return [`native finds ${native.tables.length} data table(s), grid finds ${grid.tables.length}`];
  }
  const differences = [];
  native.tables.forEach((nativeCells, t) => {
    const where = native.tables.length > 1 ? `table ${t} ` : '';
    const gridCells = grid.tables[t];
    const gridAt = new Map(gridCells.map((cell) => [cell.at, cell]));
    const nativeAt = new Map(nativeCells.map((cell) => [cell.at, cell]));
    for (const cell of nativeCells) {
      const other = gridAt.get(cell.at);
      if (!other) differences.push(`${where}${cell.at}: grid has no cell`);
      else if (cell.changed !== other.changed || cell.text !== other.text) {
        differences.push(`${where}${cell.at}: native "${cell.text}"${cell.changed ? ' (changed)' : ''}, grid "${other.text}"${other.changed ? ' (changed)' : ''}`);
      }
    }
    for (const cell of gridCells) {
      if (!nativeAt.has(cell.at)) differences.push(`${where}${cell.at}: native has no cell`);
    }
  });
  return differences;
}

// A box as a page reports it for one element: its position and size in
// pixels.
function makeBoxRect(top, left, width, height) {
  return { top, left, width, height, right: left + width, bottom: top + height };
}

// The rectangle a page reports for an element that draws no box: a hidden
// element, or a `display: contents` row.
function makeNoBoxRect() {
  return makeBoxRect(0, 0, 0, 0);
}

// One grid element whose box is `rect` and whose text follows its live text
// pieces, the way a page element's textContent does after a write.
function makeBoxedNode(className, childNodes, rect) {
  const node = makeDgNode('DIV', className, null, childNodes);
  giveBox(node, rect);
  node.offsetWidth = rect.width;
  const text = () => gridCellTextPieces(node).map((piece) => piece.nodeValue).join('');
  Object.defineProperty(node, 'textContent', { get: text, set() {}, configurable: true });
  Object.defineProperty(node, 'innerText', { get: text, set() {}, configurable: true });
  return node;
}

// The plan comparison section 31 of the manual test page holds, column by
// column: a label column, then one column per plan. Invented values.
function planGridColumns() {
  return [
    ['Feature', 'Credits per month', 'Voice slots', 'Audio minutes', 'Price per month'],
    ['Free', '12,500', '4', '18', '$0.00'],
    ['Starter', '36,200', '12', '52', '$6.50'],
    ['Creator', '118,400', '35', '163', '$23.75'],
    ['Pro', '547,300', '140', '694', '$98.40'],
    ['Scale', '1,962,800', '615', '2,370', '$331.20'],
    ['Business', '7,214,600', '1,480', '8,140', '$1,286.90'],
  ];
}

/**
 * Draw a column-first grid: no role and no vendor class, each child a column
 * drawn beside the one before it, each column holding one item per row, and
 * each item wrapping one span that holds its text. columns[c][r] is the r-th
 * item of column c, and the first column is the label column. Each column and
 * item carries the display a flex column draws with, for the harnesses that
 * read display from the element.
 *
 * opts.labelWidth, opts.columnWidth: the label column's width and every other
 *   column's width in pixels (240 and 120), so the label column is wider.
 * opts.itemHeight: every item's height in pixels (40).
 * opts.firstItemHeights: each column's first item height, by column position.
 * opts.hiddenColumns: positions of columns that draw no box.
 */
function makeColumnFirstGrid(columns, opts = {}) {
  const labelWidth = opts.labelWidth === undefined ? 240 : opts.labelWidth;
  const columnWidth = opts.columnWidth === undefined ? 120 : opts.columnWidth;
  const itemHeight = opts.itemHeight === undefined ? 40 : opts.itemHeight;
  const hidden = new Set(opts.hiddenColumns || []);
  const top = 100;
  let left = 0;
  let tallest = 0;
  const itemEls = [];
  const columnEls = columns.map((texts, c) => {
    const width = c === 0 ? labelWidth : columnWidth;
    const isHidden = hidden.has(c);
    let itemTop = top;
    const items = texts.map((text, r) => {
      const height = (r === 0 && opts.firstItemHeights) ? opts.firstItemHeights[c] : itemHeight;
      const rect = isHidden ? makeNoBoxRect() : makeBoxRect(itemTop, left, width, height);
      itemTop += height;
      const span = makeBoxedNode('', [makeTextNode(text)], rect);
      const item = makeBoxedNode('plan-item', [span], rect);
      item._display = 'block';
      return item;
    });
    const rect = isHidden ? makeNoBoxRect() : makeBoxRect(top, left, width, itemTop - top);
    if (!isHidden) left += width;
    tallest = Math.max(tallest, itemTop - top);
    itemEls.push(items);
    const column = makeBoxedNode(c === 0 ? 'plan-column plan-labels' : 'plan-column', items, rect);
    column._display = 'flex';
    return column;
  });
  const gridEl = makeBoxedNode('plan-grid', columnEls, makeBoxRect(top, 0, left, tallest));
  gridEl._display = 'grid';
  return {
    gridEl, columnEls, itemEls,
    spanAt: (c, r) => itemEls[c][r].children[0],
    textAt: (c, r) => itemEls[c][r].textContent,
  };
}

/**
 * Draw a row-first grid: no role and no vendor class, each child a row drawn
 * below the one before it, each row holding its cells side by side.
 * rows[r][c] is cell c of row r. opts.contentsRows draws every row with
 * `display: contents`, so a row draws no box and its cells sit straight in
 * the grid's layout.
 */
function makeRowFirstGrid(rows, opts = {}) {
  const cellWidth = 120;
  const rowHeight = 32;
  const top = 100;
  const rowEls = rows.map((texts, r) => {
    const rowTop = top + r * rowHeight;
    const cells = texts.map((text, c) => {
      const cell = makeBoxedNode('plain-cell', [makeTextNode(text)], makeBoxRect(rowTop, c * cellWidth, cellWidth, rowHeight));
      cell._display = 'block';
      return cell;
    });
    const rect = opts.contentsRows ? makeNoBoxRect() : makeBoxRect(rowTop, 0, cellWidth * texts.length, rowHeight);
    const row = makeBoxedNode('plain-row', cells, rect);
    row._display = opts.contentsRows ? 'contents' : 'flex';
    return row;
  });
  const gridEl = makeBoxedNode('plain-grid', rowEls, makeBoxRect(top, 0, cellWidth * 4, rowHeight * rows.length));
  gridEl._display = 'grid';
  return { gridEl, rowEls, cellAt: (r, c) => rowEls[r].children[c] };
}

// Put a drawn element straight under the fake page's body, where the walk up
// from a right-click ends.
function attachToBody(el) {
  el.parentElement = global.document.body;
  el.parentNode = global.document.body;
}

const LABEL_VALUE_WIDTH = 220;
const LABEL_VALUE_TOP = 100;
const LABEL_VALUE_ROW_HEIGHT = 32;

/**
 * Draw a label-and-value column: a row-first grid whose rows each hold a label
 * at the left edge and a value at the right edge. `rows` is a list of
 * [label, value] pairs. Every row shares the column's left and right edges,
 * and the label cells differ in width unless opts.labelWidths gives them.
 * opts.left places the column.
 */
function makeLabelValueColumn(rows, opts = {}) {
  const left = opts.left === undefined ? 0 : opts.left;
  const rowEls = rows.map(([label, value], r) => {
    const rowTop = LABEL_VALUE_TOP + r * LABEL_VALUE_ROW_HEIGHT;
    const labelWidth = opts.labelWidths ? opts.labelWidths[r] : 40 + (r % 4) * 20;
    const cells = [
      makeBoxedNode('label-value-label', [makeTextNode(label)],
        makeBoxRect(rowTop, left, labelWidth, LABEL_VALUE_ROW_HEIGHT)),
      makeBoxedNode('label-value-value', [makeTextNode(value)],
        makeBoxRect(rowTop, left + LABEL_VALUE_WIDTH - 80, 80, LABEL_VALUE_ROW_HEIGHT)),
    ];
    cells.forEach((cell) => { cell._display = 'block'; });
    const row = makeBoxedNode('label-value-row', [cells[0], makeTextNode(' '), cells[1]],
      makeBoxRect(rowTop, left, LABEL_VALUE_WIDTH, LABEL_VALUE_ROW_HEIGHT));
    row._display = 'flex';
    return row;
  });
  const column = makeBoxedNode('label-value-column', rowEls,
    makeBoxRect(LABEL_VALUE_TOP, left, LABEL_VALUE_WIDTH, LABEL_VALUE_ROW_HEIGHT * rows.length));
  column._display = 'flex';
  return { column, rowEls, cellAt: (r, c) => rowEls[r].children[c] };
}

/**
 * Draw a group of label-and-value columns side by side. `columnsRows` is one
 * list of [label, value] rows per column.
 */
function makeLabelValueGroup(columnsRows) {
  const columns = columnsRows.map((rows, c) => makeLabelValueColumn(rows, { left: c * LABEL_VALUE_WIDTH }));
  const tallest = Math.max(...columns.map(({ column }) =>
    column.getBoundingClientRect().bottom - LABEL_VALUE_TOP));
  const group = makeBoxedNode('label-value-group', columns.map(({ column }) => column),
    makeBoxRect(LABEL_VALUE_TOP, 0, LABEL_VALUE_WIDTH * columns.length, tallest));
  group._display = 'flex';
  return {
    group, columns,
    columnAt: (c) => columns[c].column,
    cellAt: (c, r, cellIndex) => columns[c].cellAt(r, cellIndex),
  };
}

// The unmarked grid section 12 of the manual test page holds, row by row.
function unmarkedGridRows() {
  return [
    ['Product', 'Units', 'Returns', 'Net'],
    ['Anvils', '64,120', '1,833', '62,287'],
    ['Springs', '31,507', '402', '31,105'],
    ['Magnets', '18,266', '951', '17,315'],
    ['Rockets', '7,414', '1,208', '6,206'],
    ['Decoys', '2,893', '77', '2,816'],
    ['Glue', '640', '12', '628'],
  ];
}

// Each row's cell texts as the grid adapter reads them.
function adapterRowTexts(adapter) {
  return adapter.getRows().map((row) => row.getCells().map((cell) => cell.getText()));
}

// A style probe with the computed-style and offset-width members only: the
// shape a probe built before the box member existed holds.
function makeBoxlessStyleProbe() {
  return {
    getComputedStyle(el) { return { display: (el && el._display) || 'block', visibility: 'visible' }; },
    getOffsetWidth(el) { return (el && typeof el.offsetWidth === 'number') ? el.offsetWidth : -1; },
  };
}

// A style probe that reads display from the element and boxes from its
// rectangle, counting every box read in `boxReads`.
function makeCountingBoxProbe() {
  const probe = makeBoxlessStyleProbe();
  probe.boxReads = [];
  probe.getBox = (el) => {
    probe.boxReads.push(el);
    const rect = el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (!rect || !(rect.width > 0 || rect.height > 0)) return null;
    return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  };
  return probe;
}

/**
 * Draw one table of bare <tr> and <td>/<th> elements: a <table> for the native
 * kind, a role="grid" container with no table element for the grid kind. The
 * markup is the same on both. A cell answers its span properties the way the
 * browser reflects the attributes.
 */
function drawBareMarkupTable(kind, rows) {
  const rowEls = rows.map((cells) => rwEl('tr', {}, cells.map((spec) => {
    const attrs = {};
    if (spec.colSpan) attrs.colspan = String(spec.colSpan);
    if (spec.rowSpan) attrs.rowspan = String(spec.rowSpan);
    const el = rwEl(spec.tag || 'td', attrs, [rwText(spec.text)]);
    el.colSpan = spec.colSpan || 1;
    el.rowSpan = spec.rowSpan || 1;
    return el;
  })));
  return kind === 'native' ? rwEl('table', {}, rowEls) : rwEl('div', { role: 'grid' }, rowEls);
}

// Each cell's grid column and column span, by row, as the table's adapter
// reads them.
function readColumnPlacement(table) {
  return makeAdapter(table).getRows()
    .map((row) => row.getCells().map((cell) => [cell.columnIndex, cell.columnSpan]));
}

// The columnIndex, counted from 0, of the first cell in each row `rowNumbers`
// names, counted from 1. The table holds `rowCount` rows of one cell each, and
// its first cell carries `span` as its rowspan.
function firstColumnsUnder(kind, span, rowCount, rowNumbers) {
  const cells = Array.from({ length: rowCount }, () => ['A']);
  cells[0] = [{ pieces: 'A', rowSpan: span }];
  const rows = makeAdapter(rwDrawTable(kind, [{ part: 'body', grouped: true, rows: cells }]).table).getRows();
  return rowNumbers.map((rowNumber) => rows[rowNumber - 1].getCells()[0].columnIndex);
}

// =============================================================================
// Accessibility artifact fixtures: one data table of either kind, placed in a
// page the way a hidden or off-screen copy sits in a real page. The model
// elements carry their position and left offset in `style`, which
// inlineStyleProbe reads.
// =============================================================================

const AF_ROWS = [['North', '4,821', '9,187'], ['South', '2,734', '6,051']];
const AF_OFFSCREEN_LEFT = '-10000px';

// The probe the artifact filter and the geometry probe read through: layout
// counts every read of the display value and of a width, and the style comes
// from the element's `style`.
function makeArtifactStyleProbe() {
  const probe = {
    layoutReads: 0,
    getComputedStyle(el) {
      const computed = Object.assign({ visibility: 'visible', position: 'static', left: '' }, el && el.style);
      Object.defineProperty(computed, 'display', {
        get() { probe.layoutReads++; return 'flex'; },
      });
      return computed;
    },
    getOffsetWidth(el) { probe.layoutReads++; return (el && typeof el.offsetWidth === 'number') ? el.offsetWidth : -1; },
    getBox() { return null; },
  };
  return probe;
}

// One data table: a native table, or a grid carrying `role` (grid or table).
function afTable(kind, role) {
  return rwDrawTable(kind, [{ part: 'body', rows: AF_ROWS, grouped: true }], { gridRole: role || 'grid' }).table;
}

// Set attributes and style on an element and return it.
function afMark(el, attrs, style) {
  Object.keys(attrs || {}).forEach((name) => el.setAttribute(name, attrs[name]));
  el.style = Object.assign({}, el.style, style || {});
  return el;
}

function afBox(children, attrs, style) {
  return afMark(rwEl('div', {}, children), attrs, style);
}

function afPage(children) {
  return rwEl('body', {}, children);
}

// Every element of the page that could register: native tables and elements
// carrying a grid or table role.
function afCandidates(page) {
  return page.querySelectorAll('table').concat(page.querySelectorAll('[role="grid"], [role="table"]'));
}

// The candidates that hold a registry entry or a table pillbox.
function afRegistered(page) {
  return afCandidates(page).filter((el) => DR_MODEL.hasTable(el) || tablePillboxes.has(el));
}

function afForget(page) {
  afCandidates(page).forEach(forgetRegisteredTable);
}

function afWithPageMocks(fn) {
  withTablePillboxDocumentMock(function (appendedToBody) {
    const saved = global.getComputedStyle;
    global.getComputedStyle = inlineStyleProbe.getComputedStyle;
    try { fn(appendedToBody); } finally { global.getComputedStyle = saved; }
  });
}

// The load-time scan over the page.
function afScan(page) {
  afWithPageMocks(function () {
    global.document.querySelectorAll = (selector) => page.querySelectorAll(selector);
    scanAndRegisterTables();
  });
}

// The added-node pass over one node.
function afAddNode(node) {
  afWithPageMocks(function () { scanAndRegisterTables(node); });
}

// The table observer's callback, run with mutation records. Returns how many
// table pillboxes the callback put in the page.
function afObserve(records) {
  let created = 0;
  afWithPageMocks(function (appendedToBody) {
    tableObserver.callback(records);
    created = appendedToBody.length;
  });
  return created;
}

// The mutation record the table observer receives when an element's
// aria-hidden attribute changes. A browser fills the node lists of an attribute
// record with empty ones.
function afFireAriaHiddenChange(el, oldValue) {
  afObserve([{
    type: 'attributes', target: el, attributeName: 'aria-hidden', oldValue,
    addedNodes: [], removedNodes: [],
  }]);
}

// The page removes an element's aria-hidden attribute, and the table observer
// runs with the record a browser sends for the removal.
function afRemoveAriaHidden(el) {
  el.removeAttribute('aria-hidden');
  afFireAriaHiddenChange(el, 'true');
}

// The right-click on the first cell of `table` inside `page`.
function afRightClick(page, table) {
  return rightClickOn(page, table.querySelectorAll('[role="cell"]')[0] || table.querySelectorAll('td')[0]);
}

function rightClickOn(page, target) {
  return findTargetTable(target, {
    doc: { body: page }, isRegistered: DR_MODEL.hasTable, styleProbe: inlineStyleProbe,
  });
}

// Each placement draws the table hidden from screen readers or off-screen.
// `place` takes the table and returns the element to put in the page.
const AF_ARTIFACT_FORMS = [
  { name: 'aria-hidden on the table', place: (table) => afMark(table, { 'aria-hidden': 'true' }) },
  { name: 'aria-hidden on the parent', place: (table) => afBox([table], { 'aria-hidden': 'true' }) },
  { name: 'aria-hidden on a distant ancestor',
    place: (table) => afBox([afBox([afBox([table])])], { 'aria-hidden': 'true' }) },
  { name: 'a positioned ancestor drawn off-screen',
    place: (table) => afBox([table], {}, { position: 'absolute', left: AF_OFFSCREEN_LEFT }) },
  { name: 'the positioned table itself drawn off-screen',
    place: (table) => afMark(table, {}, { position: 'absolute', left: AF_OFFSCREEN_LEFT }) },
  { name: 'a positioned ancestor at the off-screen threshold',
    place: (table) => afBox([table], {}, { position: 'relative', left: `${DR_DETECTION_SETTINGS.offscreenLeftPx}px` }) },
];

// Each placement draws a table that stays on the page: the artifact filter
// must pass it.
const AF_VISIBLE_FORMS = [
  { name: 'no marks', place: (table) => table },
  { name: 'aria-hidden="false" on the parent', place: (table) => afBox([table], { 'aria-hidden': 'false' }) },
  { name: 'an off-screen left offset on an ancestor that is not positioned',
    place: (table) => afBox([table], {}, { left: AF_OFFSCREEN_LEFT }) },
  { name: 'a positioned ancestor one pixel inside the off-screen threshold',
    place: (table) => afBox([table], {}, { position: 'relative', left: `${DR_DETECTION_SETTINGS.offscreenLeftPx + 1}px` }) },
  { name: 'an on-screen positioned parent inside an off-screen positioned box',
    place: (table) => afBox([afBox([table], {}, { position: 'relative', left: '0px' })], {},
      { position: 'absolute', left: AF_OFFSCREEN_LEFT }) },
];

// Whether two lists hold the same elements in the same order. eq compares
// through JSON, which cannot serialize a model element.
function afSame(actual, expected) {
  return actual.length === expected.length && actual.every((el, i) => el === expected[i]);
}

// ---------------------------------------------------------------------------
// Sealed files and the seal check
// ---------------------------------------------------------------------------

// Reads a sealed file: its package object's name, null when it declares none,
// and the names that object holds. Returns null for a file that is not sealed.
// The Sheets entry source may also declare ROUND_DYNAMIC; the rule "Each file
// is sealed" in docs/design.md holds the reason.
function readSealedFile(file, source) {
  const tokens = tokenize(source);
  let outline = tokens.filter((token) => token.depth === 0).map((token) => token.value).join(' ');
  if (file === 'js/src/entry.js') {
    outline = outline.replace(/ ?\bfunction ROUND_DYNAMIC \( \) \{ \} ?/, '');
  }
  const oneCall = outline.match(/^(?:const ([\w$]+) = )?\( \) \( \) ;$/);
  const opensInStrictMode =
    /^(?:const [\w$]+ = )?\((?:function \(\)|\(\) =>) \{\n {2}(['"])use strict\1;$/m.test(source);
  if (!oneCall || !opensInStrictMode) return null;
  return { objectName: oneCall[1] || null, heldNames: returnedNames(tokens) };
}

// The keys of the object literal a sealed file's function returns last. A key
// that is not a plain word, such as a spread, throws, because this read cannot
// list its names.
function returnedNames(tokens) {
  const start = tokens.findLastIndex((token, i) =>
    token.depth === 2 && token.value === 'return' && tokens[i + 1].value === '{');
  if (start === -1) return [];
  const names = [];
  for (let i = start + 2; tokens[i].depth > 2; i++) {
    const opensEntry = i === start + 2 || (tokens[i - 1].depth === 3 && tokens[i - 1].value === ',');
    if (!opensEntry) continue;
    const isAccessor = ['get', 'set'].includes(tokens[i].value) && tokens[i + 1].type === 'word';
    const key = isAccessor ? tokens[i + 1] : tokens[i];
    if (key.type !== 'word') throw new Error('a package object key this read cannot list');
    names.push(key.value);
  }
  return names;
}

// Makes each name the package objects hold a key of the scope. A read or a
// write of the key reaches the package object, so a variable behind a getter
// shows its current value, and a test that replaces a function replaces it for
// every caller that reads it through the package object. A caller inside the
// function's own file keeps the original. A name two package objects hold
// throws, because the bare name could mean either.
function bindPackageObjectNames(scope, packageObjects) {
  for (const packageObject of packageObjects) {
    for (const name of Object.keys(packageObject)) {
      Object.defineProperty(scope, name, {
        get: () => packageObject[name],
        set: (value) => { packageObject[name] = value; },
      });
    }
  }
}

// Every file the seal check reads, by its path from the repository root.
// loadLists holds the files that load together, each list read from the place
// that defines it, and pluginFiles the plugin's own files.
function readSealCheckFiles() {
  const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const inExtension = (files) => files.map((file) => 'chrome-extension/' + file);
  const matches = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

  const worker = manifest.background.service_worker;
  const importCall = matches(read('chrome-extension/' + worker), /^\s*importScripts\(([^)]*)\)/gm).join();
  const imported = matches(importCall, /['"]([^'"]+)['"]/g);
  const pluginFolder = 'claude-code-plugin/hooks/';
  const pluginLibrary = pluginFolder + 'library.js';
  const loadLists = {
    'content scripts': inExtension(contentScriptFiles),
    'sidebar page': inExtension(sidebarPageFiles),
    // With no import found, the list stays empty, so the check fails. A list
    // of the service worker's own file alone would hide a missed import call.
    'service worker': imported.length === 0 ? [] : inExtension([...imported, worker]),
    'Sheets library': sectionFiles(read('js/round_dynamic.js')),
    'plugin library': sectionFiles(read(pluginLibrary)),
  };
  const pluginFiles = fs.readdirSync(path.join(__dirname, '..', pluginFolder))
    .filter((name) => name.endsWith('.js')).map((name) => pluginFolder + name)
    .filter((file) => file !== pluginLibrary);
  const texts = new Map([...Object.values(loadLists), pluginFiles].flat().map((file) => [file, read(file)]));
  return { loadLists, pluginFiles, texts };
}

// The seal check: one message for each fault in the files that load together.
function sealFaults({ loadLists, pluginFiles, texts }) {
  const loaded = [...new Set(Object.values(loadLists).flat())];
  const sealedFiles = new Map(loaded.map((file) => [file, readSealedFile(file, texts.get(file))]));
  const emptyLists = Object.entries({ ...loadLists, 'plugin files': pluginFiles })
    .filter(([, files]) => files.length === 0).map(([listName]) => `${listName}: no file found`);
  return [
    ...emptyLists,
    ...Object.entries(loadLists).flatMap(([listName, files]) => repeatedNameFaults(listName, files, texts)),
    ...unsealedFileFaults(sealedFiles),
    ...constantsFileFaults(texts.get(CONSTANTS_FILE)),
    ...packageObjectReadFaults([...loaded, ...pluginFiles], texts, sealedFiles),
  ];
}

function repeatedNameFaults(listName, files, texts) {
  const declared = new Map(files.map((file) => [file, topLevelNames(texts.get(file))]));
  return repeats(files.flatMap((file) => declared.get(file))).map((name) => {
    const holders = files.filter((file) => declared.get(file).includes(name));
    return `${listName}: ${name} is declared more than once, in ${holders.join(', ')}`;
  });
}

// The one file that loads with others and is not sealed: it holds data alone.
const CONSTANTS_FILE = 'chrome-extension/constants.js';

function constantsFileFaults(text) {
  return topLevelNames(text)
    .filter((name) => !['DR_DEFAULTS', 'DR_DETECTION_SETTINGS'].includes(name))
    .map((name) => `${CONSTANTS_FILE}: declares ${name}, which is neither of its two constants`);
}

function unsealedFileFaults(sealedFiles) {
  return [...sealedFiles]
    .filter(([file, sealedFile]) => !sealedFile && file !== CONSTANTS_FILE)
    .map(([file]) => `${file}: not a sealed file`);
}

// Reads each name written after a package object's name. This read cannot see
// a name built while the code runs, such as DR_LOG[name], or a read through a
// local copy of a package object.
function packageObjectReadFaults(files, texts, sealedFiles) {
  const heldNames = new Map([...sealedFiles.values()].filter(Boolean)
    .map(({ objectName, heldNames: names }) => [objectName, names]));
  return files.flatMap((file) => {
    const tokens = tokenize(texts.get(file));
    const nameReadAt = (i) => {
      const dot = tokens[i + 1]?.value === '?' ? i + 2 : i + 1;
      return tokens[dot]?.value === '.' ? tokens[dot + 1].value : null;
    };
    return tokens
      .map(({ value }, i) => ({ objectName: value, name: heldNames.has(value) ? nameReadAt(i) : null }))
      .filter(({ objectName, name }) => name !== null && !heldNames.get(objectName).includes(name))
      .map(({ objectName, name }) => `${file}: reads ${objectName}.${name}, a name ${objectName} does not hold`);
  });
}

// ---------------------------------------------------------------------------
// collectCaptureState: stand-ins for its deps object
// ---------------------------------------------------------------------------

// A cell element whose class list holds the marker class when marked is true.
function makeCaptureCellEl(marked) {
  return { classList: { contains: (c) => marked && c === SIMPLIFIED_CLASS } };
}

// An application model for the capture state serializer. Each option is
// optional: errorState, and three Maps: tableSettings and maxMags keyed by
// table, originals keyed by cell element. A table with no settings of its
// own reads the shipped defaults, as in the real model.
function makeCaptureModel(opts = {}) {
  return {
    getErrorState: () => opts.errorState || { hasError: false, count: 0, rows: [] },
    getTableSettings: (t) => opts.tableSettings?.get(t) || Object.assign({}, DR_DEFAULTS),
    getTableMaxMagnitude: (t) => opts.maxMags?.get(t) ?? null,
    hasTableOriginal: (t, cellEl) => !!opts.originals?.has(cellEl),
  };
}

// The table adapter for a table object that carries its own row spec:
// _isGrid, and _rows, each row { isOutside, cells: [{ el, text, original, isHeaderCell }] }.
// The spec declares no merge, so each cell sits at its read position and
// covers one column (see assignGridColumns).
function captureAdapterFor(table) {
  return {
    getKind: () => (table._isGrid ? 'grid' : 'native'),
    getRows: () => table._rows.map((row) => ({
      isOutside: !!row.isOutside,
      getCells: () => row.cells.map((cell, c) => ({
        el: cell.el,
        isHeaderCell: cell.isHeaderCell === true,
        columnIndex: c,
        columnSpan: 1,
        getText: () => cell.original,
        getDisplayedText: () => cell.text,
      })),
    })),
  };
}

// ---------------------------------------------------------------------------
// The service worker: background.js evaluated against a capturing stub
// ---------------------------------------------------------------------------

// The tab ID of every worker harness click and of the stub's tab-in-front lookup.
const WORKER_HARNESS_TAB = 7;
const WORKER_HARNESS_ORIGIN = 'chrome-extension://worker-harness/';

// The worker runs on the bus and the log module, so their sources go into the
// same function scope ahead of it, standing in for the importScripts the
// browser runs. The stub's chrome interfaces follow Chrome's callback
// contract, which is the one the bus calls: chrome.tabs.query must exist even
// though every publish here names its tab, because a tab-routed send with no
// query interface throws.
//
// sidePanel stands in for chrome.sidePanel. localConfig is the text of the
// local configuration file, or null for no file. answerTab returns the content
// script's answer to one tab message. The fetch stand-in serves the
// extension's own files and records any other call in remoteCalls, with its
// address and options. remoteAnswer returns the response to one remote call,
// or an error to fail the call with. The result holds each tab send, each
// listener the worker registered (listeners.installed among them), each menu
// item the install listener created, each remote call, each console call, each
// upload time limit, and askFromSidebar, which sends the worker a sidebar message.
//
// The Promise stand-in runs its executor at once and holds the value the
// executor resolves with in the call, so the suite reads a submit's outcome
// in the call, as it does through the fetch stand-in.
function loadBackground({
  sidePanel = { open: () => Promise.resolve() },
  localConfig = null,
  answerTab = () => undefined,
  remoteAnswer = () => new TypeError('remote call in the worker harness'),
} = {}) {
  const bgSrc = fs.readFileSync(path.join(__dirname, 'background.js'), 'utf8');
  const tabSends = [];
  const listeners = {};
  const created = [];
  const remoteCalls = [];
  const consoleCalls = [];
  const fetchStub = (url, init) => {
    if (!String(url).startsWith(WORKER_HARNESS_ORIGIN)) {
      remoteCalls.push({ url, init });
      const response = remoteAnswer(url, init);
      return settledThenable(!(response instanceof Error), response);
    }
    if (url !== WORKER_HARNESS_ORIGIN + 'config.local.json' || localConfig === null) {
      return settledThenable(false, new TypeError('Failed to fetch'));
    }
    return settledThenable(true, {
      ok: true,
      json: () => settledThenable(true, null).then(() => JSON.parse(localConfig)),
    });
  };
  const chromeStub = {
    runtime: {
      lastError: null,
      getURL: (file) => WORKER_HARNESS_ORIGIN + file,
      getManifest: () => ({ version: '1.2.3' }),
      onInstalled: { addListener: (fn) => { listeners.installed = fn; } },
      onMessage: { addListener: (fn) => { listeners.message = fn; } },
      sendMessage: (msg, cb) => { if (cb) cb(undefined); },
    },
    contextMenus: {
      create: (item) => { created.push({ id: item.id, title: item.title, contexts: item.contexts }); },
      onClicked: { addListener: (fn) => { listeners.menuClicked = fn; } },
    },
    action: { onClicked: { addListener: (fn) => { listeners.iconClicked = fn; } } },
    sidePanel,
    tabs: {
      query: (q, cb) => { cb([{ id: WORKER_HARNESS_TAB }]); },
      sendMessage: (tabId, msg, cb) => {
        tabSends.push({ tabId, msg });
        if (cb) cb(answerTab(msg));
      },
      onUpdated:   { addListener: (fn) => { listeners.updated = fn; } },
      onRemoved:   { addListener: (fn) => { listeners.removed = fn; } },
      onActivated: { addListener: (fn) => { listeners.activated = fn; } },
    },
  };
  const record = (level) => (...args) => { consoleCalls.push({ level, text: args.join(' ') }); };
  const consoleStub = { warn: record('warn'), debug: record('debug'), info: record('info'),
    error: record('error'), log: record('log') };
  // The delay of each time limit the worker sets on a call to the inbox.
  const uploadTimeLimits = [];
  const abortSignal = Object.assign(Object.create(AbortSignal), {
    timeout: (ms) => { uploadTimeLimits.push(ms); return AbortSignal.timeout(ms); },
  });
  const settledPromise = function (executor) {
    let value;
    executor((resolved) => { value = resolved; });
    return settledThenable(true, value);
  };
  // The sandbox starts empty, so Node's own versions stand in for the browser
  // globals the upload reads. The suite's own Error goes in too, so the log
  // module's instanceof check matches the errors the fetch stand-in fails with.
  isolatedFunction('chrome', 'console', 'importScripts', 'fetch', 'crypto', 'TextEncoder', 'btoa',
    'AbortSignal', 'Error', 'Promise', sourceByName('lib/dr-log/index.js') + '\n' + busCode + '\n' + bgSrc)(
    chromeStub, consoleStub, importScripts, fetchStub, crypto, TextEncoder, btoa, abortSignal, Error, settledPromise);
  // Send the worker one request from the sidebar, as Chrome would, and
  // return its answer: undefined when the worker answers nothing in the call.
  const askFromSidebar = (message, sender) => {
    let answer;
    listeners.message(message, sender || {}, (value) => { answer = value; });
    return answer;
  };
  return { tabSends, listeners, created, remoteCalls, consoleCalls, askFromSidebar, uploadTimeLimits };
}


// The worked datasets of the lens choice rule (docs/design.md), each with the
// starting lens the rule sets and each value's text at that lens.
const LC_WORKED_DATASETS = [
  { name: 'fewer distinct values and a lower rounding error', lens: -0.25,
    values: ['1,900,000', '2,050,000', '1,900,000', '3,400,000', '7,350,000', '7,150,000'],
    texts: ['2,000,000', '2,000,000', '2,000,000', '3,500,000', '7,250,000', '7,250,000'] },
  { name: 'one more distinct value and a lower rounding error', lens: -0.25,
    values: ['9,050,000', '1,350,000', '8,950,000', '8,750,000', '9,950,000'],
    texts: ['9,000,000', '1,250,000', '9,000,000', '8,750,000', '10,000,000'] },
  { name: 'fewer distinct values and a rounding error below three tenths', lens: -0.25,
    values: ['7,050,000', '6,250,000', '5,200,000', '5,300,000'],
    texts: ['7,000,000', '6,250,000', '5,250,000', '5,250,000'] },
  { name: 'significant digits above 2 and a rounding error above three tenths', lens: -0.5,
    values: ['4,236,000', '1,813,000', '962,000', '7,451,000', '3,120,000'],
    texts: ['4,000,000', '2,000,000', '950,000', '7,500,000', '3,000,000'] },
  { name: 'a rounding error at -0.5 of 0', lens: -0.5,
    values: ['1,000,000', '2,000,000', '3,000,000'],
    texts: ['1,000,000', '2,000,000', '3,000,000'] },
  { name: 'nine values in one order of magnitude', lens: -0.25,
    values: ['3,253,708', '3,336,949', '2,763,708', '2,817,035', '2,301,846', '2,229,385', '1,541,236', '1,521,116', '1,457,295'],
    texts: ['3,250,000', '3,250,000', '2,750,000', '2,750,000', '2,250,000', '2,250,000', '1,500,000', '1,500,000', '1,500,000'] },
];

// A table's offsets, as [offset_top, offset_other].
function lcLensOf(table) {
  const settings = DR_MODEL.getTableSettings(table);
  return [settings.offsetTop, settings.offsetOther];
}

function firstRowSwitchOf(table) {
  return DR_MODEL.getTableSettings(table).simplifyFirstRow;
}

// One kind's reading of one table after a single table pillbox press under
// the shipped defaults: the reading tkCompare reads, the lens the table holds,
// and each value cell's text and count of writes. The table holds a header
// row and one row per value, each value beside a letter, so the first column
// holds no number.
function lcPressRead(kind, values) {
  const savedActive = DR_MODEL.getActiveTable();
  let read = null;
  withRewritePage(() => {
    const built = rwBuildTable(kind, values.map((value, i) => [String.fromCharCode(65 + i), value]),
      { header: ['Item', 'Value'] });
    const { table } = built;
    try {
      const before = tkCellTexts(table);
      withTablePillboxDocumentMock(() => {
        registerDataTable(table);
        DR_BUS.publish('intent:toggleTable', { table });
      });
      read = {
        reading: { tables: [tkCellTexts(table).map((cell, c) => ({
          at: cell.at, text: cell.text, changed: !before[c] || before[c].text !== cell.text,
        }))] },
        lens: lcLensOf(table),
        texts: built.rowTexts().map((row) => row[1]),
        writes: values.map((value, r) => built.pieces(r, 1)[0].writes),
      };
    } finally {
      resetTable(table);
      forgetRegisteredTable(table);
      DR_MODEL.setActiveTable(savedActive);
    }
  });
  return read;
}

// =============================================================================
// Stacked table fixtures: a minimized synthetic copy of a page that draws one
// table as an outer table holding one inner table per group. Invented names and
// values.
// =============================================================================

// The kinds of the outer table and its inner tables, in every combination.
const ST_KINDS = [
  { name: 'native tables in a native table', outer: 'native', inner: 'native' },
  { name: 'grids in a grid', outer: 'grid', inner: 'grid' },
  { name: 'grids in a native table', outer: 'native', inner: 'grid' },
  { name: 'native tables in a grid', outer: 'grid', inner: 'native' },
];

const stInner = (rows) => [{ part: 'body', grouped: true, rows }];
const stHeaderRow = (texts) => texts.map((pieces) => ({ pieces, header: 'col' }));
const ST_HEADER = stInner([stHeaderRow(['Series', 'Films', 'Gross'])]);
const stGroup = (name, count, gross, films) => stInner([[name, count, gross]]
  .concat(films.map((cells) => ({ cells, hidden: true }))));
const ST_GROUPS = [
  stGroup('Tidewater', '14', '$4,318.72', [['Tidewater Rising', '1', '$1,207.35'], ['Low Tide', '2', '$3,111.37']]),
  stGroup('Ember Road', '23', '$2,761', [['Ember Road', '1', '$912.40']]),
  stGroup('Paper Moons', '12', '$1,834.16', [['Paper Moons', '1', '$1,834.16']]),
  stGroup('Kestrel', '37', '$1,268', [['Kestrel', '1', '$655.90']]),
];
const ST_SERIES = [ST_HEADER].concat(ST_GROUPS);
const ST_HEADED_GROUP = stInner([stHeaderRow(['Series', 'Films', 'Gross']), ['Kestrel', '37', '$1,268']]);

// One outer cell spec: the inner table alone, or beside `pieces`.
function stCell(kinds, sections, pieces = []) {
  return { pieces, nested: { kind: kinds.inner, sections, opts: { gridRole: 'table' } } };
}

// The page's outer table with one row per entry of `rows`, each a list of cell
// specs, inside a body, with the inner tables in page order.
function stDraw(kinds, rows) {
  const { table: outer, sectionEls: [body] } = rwDrawTable(kinds.outer,
    [{ part: 'body', grouped: true, rows }], { gridRole: 'table' });
  return {
    outer, body, page: afPage([outer]),
    innerTables: () => afCandidates(outer),
    // The page adds outer rows, and the table observer receives one record.
    // Returns afObserve's count.
    addRow(...rows) {
      const added = rwDrawTable(kinds.outer, [{ part: 'bare', rows }]).table.children;
      rwSetChildren(body, body.childNodes.concat(added));
      return afObserve([{ type: 'childList', target: body, addedNodes: added, removedNodes: [] }]);
    },
  };
}

// One outer row per inner table.
function stStack(kinds, innerTables) {
  return stDraw(kinds, innerTables.map((sections) => [stCell(kinds, sections)]));
}

function stForget(page) {
  afForget(page);
  afCandidates(page).forEach(dropPendingTable);
}

// The table pillbox press on a table, as the view publishes it.
function stPress(table) {
  afWithPageMocks(function () { DR_BUS.publish('intent:toggleTable', { table }); });
}

// The text of every cell with no table in it, in page order.
function stTexts(root) {
  return root.querySelectorAll('td, th, ' + GRID_CELL_SELECTOR)
    .filter((cell) => afCandidates(cell).length === 0).map((cell) => cell.textContent);
}

// How many times a run of `fn` asks a row of the page for its cells.
function stCountRowReads(page, fn) {
  let reads = 0;
  for (const row of page.querySelectorAll('tr')) {
    const cells = Object.getOwnPropertyDescriptor(row, 'cells').get;
    Object.defineProperty(row, 'cells', { get() { reads++; return cells(); } });
  }
  for (const row of page.querySelectorAll('[role="row"]')) {
    const query = row.querySelectorAll;
    row.querySelectorAll = (selector) => { reads++; return query(selector); };
  }
  fn();
  return reads;
}

// ---------------------------------------------------------------------------
// Delimited blocks: a <pre> element in the page model
// ---------------------------------------------------------------------------

const DB_CSV = 'name,count\nalpha,1234\nbeta,56789\n';
const DB_CSV_WRITTEN = 'name,count\nalpha,1000\nbeta,55000\n';
const DB_TSV = 'name\tcount\tday\nalpha\t12345.67\t2024-03-15\nbeta\t1234567\t2023-01-02\n';

// An element of the page model holding text nodes (from strings) and elements.
function dbEl(tagName, children, attrs) {
  return rwEl(tagName, attrs || {}, children.map((child) => (typeof child === 'string' ? rwText(child) : child)));
}

// A DOM Range over one text node, on a page that draws each character 10
// pixels wide and each line 20 tall. `texts` gets the text of each box read.
function dbMakeRange(texts) {
  return {
    setStart(node, offset) { this.node = node; this.start = offset; },
    setEnd(node, offset) { this.end = offset; },
    getBoundingClientRect() {
      texts.push(this.node.nodeValue.slice(this.start, this.end));
      const lines = this.node.nodeValue.slice(0, this.start).split('\n');
      const left = lines[lines.length - 1].length * 10;
      const top = (lines.length - 1) * 20;
      return makeBoxRect(top, left, (this.end - this.start) * 10, 20);
    },
  };
}

// Run one case on a registered block of the page model with its clock:
// run({ pre, press, settle, apply, boxTexts }). press is the table
// pillbox press, settle lets every pass run, apply writes table settings, and
// boxTexts lists the text of each box the pulse read. The registry entry goes
// at the end.
function dbWithBlock(children, run) {
  const savedCreateRange = global.document.createRange;
  const boxTexts = [];
  global.document.createRange = () => dbMakeRange(boxTexts);
  withRewritePage((page) => {
    const pre = dbEl('pre', children);
    afPage([pre]);
    afWithPageMocks(() => registerDataTable(pre));
    try {
      run({
        pre, boxTexts,
        press: () => stPress(pre),
        settle: () => afWithPageMocks(() => page.settle()),
        apply: (settings) => afWithPageMocks(() => writeTableSettings(pre, settings, 'page')),
      });
    } finally {
      afWithPageMocks(() => { resetTable(pre); forgetRegisteredTable(pre); });
      global.document.createRange = savedCreateRange;
    }
  });
}
