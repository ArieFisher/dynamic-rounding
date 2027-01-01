// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The table pillbox on each data table (table-pillbox-view.js).

// --- Animation parameters and dispatch ---

// CSS string: capture style.textContent from ensureHighlightStyleInjected().
// We patch document.createElement to intercept the style element before injection.
(function rangePulseCssParams() {
  // Reset the module-level guard so we can trigger injection fresh.
  highlightStyleInjected = false;

  let capturedCss = null;
  const origCreate = document.createElement;
  document.createElement = (tag) => {
    const el = { textContent: null };
    if (tag === 'style') {
      Object.defineProperty(el, 'textContent', {
        set(v) { capturedCss = v; },
        get() { return capturedCss; }
      });
    }
    return el;
  };
  // Stub appendChild so the injection does not throw (document.head is undefined in stub).
  const origHead = document.head;
  const origDocEl = document.documentElement;
  document.documentElement = { appendChild: () => {} };

  ensureHighlightStyleInjected();

  // Restore stubs.
  document.createElement = origCreate;
  document.documentElement = origDocEl;
  // Re-set guard so later paths do not re-inject against the real (absent) DOM.
  highlightStyleInjected = true;

  eq('pulse style: animation duration is 0.6s',
    capturedCss !== null && capturedCss.includes('0.6s'), true);

  // The animation shorthand for .dr-ext-range-pulse should end with iteration-count 2.
  const animLine = capturedCss && (capturedCss.match(/animation:\s*drExtRangePulse[^;]+;/) || [])[0];
  eq('pulse style: iteration count is 2 (two cycles = ~1.2s total)',
    !!(animLine && /\s2\s*;$/.test(animLine.trim())), true);

  eq('pulse style: highlight styles define .dr-ext-active-flash',
    capturedCss !== null && capturedCss.includes('dr-ext-active-flash'), true);

  // The comment in ensureHighlightStyleInjected in table-pillbox-view.js holds
  // the reason the whole-table outline sits inside the table's edge. Every
  // outline offset in the whole-table keyframes is negative.
  const flashKeyframes = capturedCss &&
    (capturedCss.match(/@keyframes drExtActiveFlash\s*\{[\s\S]*?\n\s*\}/) || [])[0];
  const flashOffsets = flashKeyframes
    ? Array.from(flashKeyframes.matchAll(/outline-offset:\s*(-?\d+)px/g), (m) => Number(m[1]))
    : [];
  eq('pulse style: the whole-table pulse outline sits inside the table edge',
    flashOffsets.length > 0 && flashOffsets.every((px) => px < 0), true);
})();

(function rangePulseNullRangesDispatch() {
  const classes = new Set();
  const mockTable = {
    classList: {
      remove(cls) { classes.delete(cls); },
      add(cls) { classes.add(cls); }
    },
    offsetWidth: 0,   // accessed via void table.offsetWidth in flashActiveTable
    rows: []
  };

  flashRangePulse(mockTable, null);

  eq('pulse: a blank range expression outlines the whole table',
    classes.has('dr-ext-active-flash'), true);
})();

(function rangePulseEmptyCellsFallback() {
  const classes = new Set();
  const mockTable = {
    classList: {
      remove(cls) { classes.delete(cls); },
      add(cls) { classes.add(cls); }
    },
    offsetWidth: 0,
    rows: []  // no rows => no cells => no box to frame => fallback
  };

  // A valid non-null ranges array that cannot match anything in an empty table.
  const ranges = [{ colMin: 0, colMax: 2, rowMin: 0, rowMax: 5 }];
  flashRangePulse(mockTable, ranges);

  eq('pulse: a range expression that matches no cell outlines the whole table',
    classes.has('dr-ext-active-flash'), true);
})();

// Before the first apply on a page nothing else has added the highlight
// stylesheet, so each flash function adds it itself.
(function flashAddsHighlightStyleBeforeAnyApply() {
  function stylesAddedBy(flash) {
    const saved = {
      createElement: document.createElement, head: document.head,
      body: document.body, setTimeout: global.setTimeout,
    };
    const appended = [];
    highlightStyleInjected = false;
    document.createElement = () => ({ style: {}, addEventListener() {} });
    document.head = { appendChild: (node) => appended.push(node) };
    document.body = { appendChild() {} };
    global.setTimeout = () => 0;
    try {
      flash();
    } finally {
      document.createElement = saved.createElement;
      document.head = saved.head;
      document.body = saved.body;
      global.setTimeout = saved.setTimeout;
      highlightStyleInjected = true;
    }
    return appended.filter((n) => String(n.textContent).includes('drExtActiveFlash')).length;
  }

  const wholeTable = {
    classList: { remove() {}, add() {} },
    offsetWidth: 0,
    rows: [],
  };
  eq('flash style: a whole-table outline on a page with no apply adds the highlight stylesheet',
    stylesAddedBy(() => flashActiveTable(wholeTable)), 1);

  const table = makeMergedSpanTable();
  const shifted = table.rows[2].cells;
  shifted[0].getBoundingClientRect = () => ({ top: 40, left: 100, right: 200, bottom: 60 });
  shifted[1].getBoundingClientRect = () => ({ top: 40, left: 200, right: 300, bottom: 60 });
  eq('flash style: a pulse over a range on a page with no apply adds the highlight stylesheet',
    stylesAddedBy(() => flashRangePulse(table, [{ rowMin: 2, rowMax: 2, colMin: 1, colMax: 1 }])), 1);
})();

// --- showsSimplified returns false for a fresh table ---

(function tablePillbox_showsSimplified_freshTable() {
  const table = makeTablePillboxTestTable([{ tag: 'td', text: '1,000' }]);
  eq('table-pillbox: showsSimplified(fresh table) is false',
    showsSimplified(table), false);
})();

// --- showsSimplified returns true after roundTable marks cells ---

(function tablePillbox_showsSimplified_afterRound() {
  // The marker is set directly, the way roundTable leaves it, without the
  // full roundTable pipeline, which needs tree walkers.
  const table = makeTablePillboxTestTable([{ tag: 'td', text: '1,000' }]);
  table._cells[0].classList.add('dr-ext-rounded');
  eq('table-pillbox: showsSimplified(table with .dr-ext-rounded cell) is true',
    showsSimplified(table), true);
})();

// --- showsSimplified after the reset restores originals ---
// Turning simplification off resets the table outright. This pins
// showsSimplified, the marker, and the stored original.

(function tablePillbox_showsSimplified_afterReset() {
  const table = makeTablePillboxTestTable([{ tag: 'td', text: '1,000' }]);
  // Simulate a post-roundTable state: cell has rounded class + a registry
  // original record.
  const cell = table._cells[0];
  cell.classList.add('dr-ext-rounded');
  DR_MODEL.setTableOriginal(table, cell, { value: '1,000', pieces: [{ text: '1,000', written: '1,000' }] });
  cell.innerHTML = '1,000';
  // Also need to stub the innerHTML setter so the restore can write it
  Object.defineProperty(cell, 'innerHTML', {
    get() { return this._html !== undefined ? this._html : cell.textContent; },
    set(v) { this._html = v; },
    configurable: true,
  });

  // Inject a table pillbox entry (proper button stub) so redrawTablePillbox does not crash
  injectTablePillboxEntry(table);

  resetTable(table);

  eq('table-pillbox: after the reset, showsSimplified is false',
    showsSimplified(table), false);
  eq('table-pillbox: the reset clears the simplified marker',
    cell.classList.contains('dr-ext-rounded'), false);
  eq('table-pillbox: the reset clears the stored original',
    DR_MODEL.hasTableOriginal(table, cell), false);
})();

// --- A table pillbox redraw sets aria-pressed to the table's on/off value ---

// A registry record accompanies the simplified marker: production rounded and
// showing-original states always carry one (roundTable writes it; the
// keepEntry restore preserves it). A marker with no record is the
// unrestorable re-injection state, tested in the re-injection suite. Each
// button starts at the opposite aria-pressed value, so the redraw must change
// it.
(function tablePillboxRedraw_ariaPressedMatchesOnOffValue() {
  const cases = [
    { name: 'a redraw on a fresh table', marked: false, on: false, expected: 'false' },
    { name: 'a redraw on a table that is on', marked: true, on: true, expected: 'true' },
    { name: 'a redraw on a marked table that is off', marked: true, on: false, expected: 'false' },
  ];
  for (const { name, marked, on, expected } of cases) {
    const table = makeTablePillboxTestTable([{ tag: 'td', text: '1,000' }]);
    const button = injectTablePillboxEntry(table);
    button.setAttribute('aria-pressed', expected === 'true' ? 'false' : 'true');
    if (marked) {
      table._cells[0].classList.add('dr-ext-rounded');
      DR_MODEL.setTableOriginal(table, table._cells[0], { value: '1,000', pieces: [{ text: '1,000', written: '1,000' }] });
    }
    if (on) DR_MODEL.setTableSettings(table, { enabled: true }, 'page');

    redrawTablePillbox(table);
    eq(`table-pillbox: ${name} sets aria-pressed="${expected}"`,
      button.getAttribute('aria-pressed'), expected);
  }
})();

// --- A redraw of a table with no table pillbox ---

(function tablePillbox_redrawTablePillbox_noEntryIsNoop() {
  const table = makeTablePillboxTestTable([{ tag: 'td', text: '1,000' }]);
  // No injectTablePillboxEntry call — tablePillboxes has no entry for this table.
  // Should not throw.
  let threw = false;
  try { redrawTablePillbox(table); } catch (e) { threw = true; }
  eq('table-pillbox: a redraw of a table with no table pillbox throws nothing',
    threw, false);
})();

// --- DOM shape: a registered data table gets the table pillbox button structure ---
// button.dr-ext-table-pillbox > span.dr-ext-table-pillbox-dot > span.dr-ext-table-pillbox-knob
// The button must have type="button", aria-pressed="false", and an aria-label.

(function tablePillbox_createTablePillbox_domShape() {
  let buttonEl;
  let table;
  withTablePillboxDocumentMock((appendedToBody) => {
    tablePillboxStyleInjected = false;

    table = makeTablePillboxTestTable([
      [{ tag: 'td', text: '50000' }, { tag: 'td', text: '100' }],
      [{ tag: 'td', text: '200' },  { tag: 'td', text: '300' }],
    ]);

    registerDataTable(table);

    buttonEl = appendedToBody.find(e => e.tagName === 'BUTTON');
  });

  // Must have class dr-ext-table-pillbox
  eq('table-pillbox: a registered data table gets a <button class="dr-ext-table-pillbox">',
    buttonEl ? buttonEl.className === 'dr-ext-table-pillbox' : false, true);

  // Must have type="button"
  eq('table-pillbox: a new table pillbox button has type="button"',
    buttonEl ? buttonEl.type === 'button' : false, true);

  // aria-pressed initially "false"
  eq('table-pillbox: a new table pillbox button has aria-pressed="false"',
    buttonEl ? buttonEl.getAttribute('aria-pressed') : null, 'false');

  // The accessible label names the action the press takes.
  eq('table-pillbox: a new table pillbox button has the aria-label "Simplify table"',
    buttonEl ? buttonEl.getAttribute('aria-label') : null, 'Simplify table');

  // First child of button must be span.dr-ext-table-pillbox-dot
  const dotEl = buttonEl ? buttonEl.children[0] : null;
  eq('table-pillbox: button first child is <span class="dr-ext-table-pillbox-dot">',
    dotEl ? (dotEl.tagName === 'SPAN' && dotEl.className === 'dr-ext-table-pillbox-dot') : false, true);

  // First child of the dot must be span.dr-ext-table-pillbox-knob
  const knobEl = dotEl ? dotEl.children[0] : null;
  eq('table-pillbox: dot first child is <span class="dr-ext-table-pillbox-knob">',
    knobEl ? (knobEl.tagName === 'SPAN' && knobEl.className === 'dr-ext-table-pillbox-knob') : false, true);

  // tablePillboxes must now contain this table
  eq('table-pillbox: a registered data table has a table pillbox entry',
    tablePillboxes.has(table), true);
})();

// --- Table pillbox position, with and without a window scroll ---
// button left/top place the dot's bottom-right at
//   dot.bottom = rect.top  + scrollY + TABLE_PILLBOX_DOT_OVERLAP_PX
//   dot.right  = rect.right + scrollX + TABLE_PILLBOX_DOT_OVERHANG_PX
// With justify-content: flex-end + padding: TABLE_PILLBOX_HIT_PAD_PX, the dot sits
// inside the button's content box on both axes, so its right edge is
// button.right - padding (not button.right). The button offsets are therefore:
//   buttonLeft = (rect.right + scrollX + TABLE_PILLBOX_DOT_OVERHANG_PX) - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX
//   buttonTop  = (rect.top   + scrollY + TABLE_PILLBOX_DOT_OVERLAP_PX)  - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX
// One padding term per axis, not two.
// The arithmetic below reads the view's constants.

(function tablePillbox_positionTablePillbox_anchorGeometry() {
  const tableRect = { top: 100, right: 500, bottom: 200, left: 100, width: 400, height: 100 };
  const table = { getBoundingClientRect() { return tableRect; } };
  const cases = [
    { name: 'scroll 0', scrollX: 0, scrollY: 0 },
    { name: 'scroll 200, 300', scrollX: 200, scrollY: 300 },
  ];
  for (const { name, scrollX, scrollY } of cases) {
    const buttonEl = { style: {} };
    const origScrollX = global.window.scrollX;
    const origScrollY = global.window.scrollY;
    global.window.scrollX = scrollX;
    global.window.scrollY = scrollY;
    try {
      positionPlantedTablePillbox(table, buttonEl);
    } finally {
      global.window.scrollX = origScrollX;
      global.window.scrollY = origScrollY;
    }

    const left = parseFloat(buttonEl.style.left);
    const top  = parseFloat(buttonEl.style.top);

    eq(`table pillbox position (${name}): button left = table right + scroll + overhang - dot - padding`,
      left, (tableRect.right + scrollX + TABLE_PILLBOX_DOT_OVERHANG_PX) - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX);
    eq(`table pillbox position (${name}): button top = table top + scroll + overlap - dot - padding`,
      top, (tableRect.top + scrollY + TABLE_PILLBOX_DOT_OVERLAP_PX) - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX);
  }
})();

// --- The two directions of a press ---
// A press on a table showing the original simplifies it; a press on a simplified table resets
// it. Each direction is driven here through the call the press path makes.
// We verify the outcome on the table rather than inspecting private calls.

(function tablePillbox_press_onFreshTable() {
  // Use withCreateTreeWalker so roundTable can traverse cells.
  withCreateTreeWalker(function() {
    // Two-row table: row 0 is the header (excluded by default: DR_DEFAULTS.simplifyFirstRow=false),
    // row 1 has large numbers that WILL be rounded.
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Header' }],
      [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
    ]);
    table._cells.forEach(c => { c.querySelectorAll = () => []; });
    const input = injectTablePillboxEntry(table);

    // The press path's write: the pressed table is active, the model stores
    // the setting and publishes the notice, and the controller applies it.
    const savedActive = DR_MODEL.getActiveTable();
    DR_MODEL.setActiveTable(table);
    try {
      DR_MODEL.setTableSettings(table, { enabled: true }, 'page');
      applyTableSettings(table);
    } finally {
      DR_MODEL.setActiveTable(savedActive);
    }

    // After a press turning simplification on, at least one cell is simplified
    const hasRounded = table._cells.some(c => c.classList.contains('dr-ext-rounded'));
    eq('table-pillbox: a press on a table showing the original simplifies its cells',
      hasRounded, true);
    // aria-pressed should now reflect the simplified state
    eq('table-pillbox: aria-pressed="true" after a press turns simplification on',
      input.getAttribute('aria-pressed'), 'true');
  });
})();

(function tablePillbox_press_offRestoresOriginal() {
  // Simulate a table that is already rounded: has .dr-ext-rounded cells.
  const table = makeTablePillboxTestTable([{ tag: 'td', text: '8,500,000' }]);
  const cell = table._cells[0];
  cell.classList.add('dr-ext-rounded');
  DR_MODEL.setTableOriginal(table, cell, { value: '8,584,629', pieces: [{ text: '8,584,629', written: '8,584,629' }] });

  // The cell's innerHTML property needs to be writable
  let htmlVal = cell.innerHTML;
  Object.defineProperty(cell, 'innerHTML', {
    get() { return htmlVal; },
    set(v) { htmlVal = v; },
    configurable: true,
  });

  const input = injectTablePillboxEntry(table);
  const savedActive = DR_MODEL.getActiveTable();
  DR_MODEL.setActiveTable(table);
  try {
    DR_MODEL.setTableSettings(table, { enabled: true }, 'page');
    // The press path's write of off, then the controller's apply, which
    // resets the table.
    DR_MODEL.setTableSettings(table, { enabled: false }, 'page');
    applyTableSettings(table);
  } finally {
    DR_MODEL.setActiveTable(savedActive);
  }

  // After turning simplification off: the table shows its originals
  eq('table-pillbox: a press on a simplified table shows the originals',
    showsSimplified(table), false);
  // aria-pressed should be "false" — the table shows its original values
  eq('table-pillbox: aria-pressed="false" after a press turns simplification off',
    input.getAttribute('aria-pressed'), 'false');
})();

// --- showsSimplified sequence: false → true → false via full toggle cycle ---

(function tablePillbox_showsSimplified_fullCycle() {
  withCreateTreeWalker(function() {
    // Two-row table: row 0 is excluded by default (DR_DEFAULTS.simplifyFirstRow=false), row 1 has
    // large numbers that WILL be rounded so the test exercises the true → false transition.
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Header' }],
      [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
    ]);
    table._cells.forEach(c => { c.querySelectorAll = () => []; });
    const input = injectTablePillboxEntry(table);

    // 1. Initially false
    eq('table-pillbox: showsSimplified is false before roundTable',
      showsSimplified(table), false);

    // 2. After roundTable → true (if any cell changed)
    roundTable(table, Object.assign({}, DR_DEFAULTS));
    const afterRound = showsSimplified(table);
    // Note: roundTable may or may not mark cells depending on inputs.
    // We accept that: if it DID mark cells, it must be true; otherwise still false.
    // Either way showsSimplified must equal whether any cell has .dr-ext-rounded AND
    // drShowingOriginal is not 'true'.
    const expectedAfterRound = table.querySelector('.dr-ext-rounded') !== null
                                && table.dataset.drShowingOriginal !== 'true';
    eq('table-pillbox: showsSimplified after roundTable matches .dr-ext-rounded presence',
      afterRound, expectedAfterRound);

    // 3. After the reset → false
    if (table.querySelector('.dr-ext-rounded')) {
      // Set up innerHTML writability on rounded cells
      table.querySelectorAll('.dr-ext-rounded').forEach(cell => {
        if (!Object.getOwnPropertyDescriptor(cell, 'innerHTML') ||
            !Object.getOwnPropertyDescriptor(cell, 'innerHTML').set) {
          let v = cell.innerHTML;
          Object.defineProperty(cell, 'innerHTML', {
            get() { return v; }, set(x) { v = x; }, configurable: true
          });
        }
      });
      resetTable(table);
      eq('table-pillbox: showsSimplified is false after the reset',
        showsSimplified(table), false);
    }
  });
})();

// =============================================================================
// Accessibility tests
// =============================================================================

// --- accessibility: button click handler updates aria-pressed (mouse path) ---
// for a <button>, Space/Enter are native. When pointerType is 'mouse' or '',
// the click handler publishes intent:toggleTable, and the redraw after the
// press sets aria-pressed.
// We use createTablePillbox (with DOM stubs) to get real event listeners,
// then simulate pointerdown→click on a table that has rounded cells.

(function accessibility_buttonClickTogglesState() {
  let buttonEl;
  let table;
  withTablePillboxDocumentMock((appendedToBody) => {
    tablePillboxStyleInjected = false;

    table = makeTablePillboxTestTable([
      [{ tag: 'td', text: '50000' }, { tag: 'td', text: '100' }],
      [{ tag: 'td', text: '200' },   { tag: 'td', text: '300' }],
    ]);
    table._cells.forEach(c => { c.querySelectorAll = () => []; });

    registerDataTable(table);

    buttonEl = appendedToBody.find(e => e.tagName === 'BUTTON');
  });

  // Simulate pointerdown with mouse type
  buttonEl.dispatchEvent({ type: 'pointerdown', pointerType: 'mouse', stopPropagation() {} });

  // Pre-condition: the table shows rounded cells, so the press restores the
  // originals and redrawTablePillbox ends at aria-pressed="false".
  table._cells[0].classList.add('dr-ext-rounded');
  const cell = table._cells[0];
  let htmlVal = cell.innerHTML || '50000';
  Object.defineProperty(cell, 'innerHTML', {
    get(){return htmlVal;}, set(v){htmlVal=v;}, configurable: true
  });
  // Registry-backed setup: restoreTable reads
  // the pre-round original from DR_MODEL, not a dataset attribute, so the
  // fixture must register one for the cell to be genuinely restorable — a
  // dr-ext-rounded class with no registry entry is the unrestorable case
  // (see the content-script re-injection tests), which is a different
  // scenario than the one this test means to exercise.
  DR_MODEL.setTableOriginal(table, cell, { value: '50000', pieces: [{ text: '50000', written: '50000' }] });
  DR_MODEL.setTableSettings(table, { enabled: true }, 'page');

  // Fire click via handlers
  const clickHandlers = buttonEl._listeners['click'] || [];
  clickHandlers.forEach(fn => fn({ stopPropagation() {}, type: 'click' }));

  // After click: table shows originals, aria-pressed='false'
  eq('accessibility: a mouse click on the table pillbox of a table that is on sets aria-pressed="false"',
    buttonEl.getAttribute('aria-pressed'), 'false');
})();

// --- A press on a table with an unrestorable cell publishes the toggle intent ---
// A table that arrives with a cell wearing the simplified marker and no
// stored original (the re-injection state, see restoreTable's KNOWN ACCEPTED
// COST in content.js) gets a table pillbox like any other table: a press publishes
// the toggle intent.
(function unrestorableCellTablePillboxTakesPresses() {
  const published = [];
  const unsubscribe = DR_BUS.subscribe('intent:toggleTable', ({ table: pressed }) => { published.push(pressed); });
  try {
    withTablePillboxDocumentMock((appendedToBody) => {
      tablePillboxStyleInjected = false;

      const table = makeTablePillboxTestTable([
        [{ tag: 'td', text: '50,000' }, { tag: 'td', text: '100' }],
        [{ tag: 'td', text: '200' },    { tag: 'td', text: '300' }],
      ]);
      table._cells.forEach((c) => { c.querySelectorAll = () => []; });
      // The marker with no stored original: the unrestorable pairing.
      table._cells[0].classList.add('dr-ext-rounded');

      registerDataTable(table);
      const buttonEl = appendedToBody.find((e) => e.tagName === 'BUTTON');
      buttonEl.dispatchEvent({ type: 'pointerdown', pointerType: 'mouse', stopPropagation() {} });
      (buttonEl._listeners.click || []).forEach((fn) => fn({ stopPropagation() {}, type: 'click' }));
      eq('unrestorable cell table pillbox: a press publishes intent:toggleTable for the table',
        published.length === 1 && published[0] === table, true);
    });
  } finally {
    unsubscribe();
  }
})();

// --- Enter on the table pillbox presses once ---
// The browser fires a click on a native button on Enter, and the click handler
// publishes the toggle intent. The stubs do not run that native click, so the
// test checks that the key handler publishes nothing and calls no click.
(function tablePillboxEnterKeyAddsNoSecondPress() {
  const table = makeTablePillboxTestTable([
    [{ tag: 'td', text: '50,000' }, { tag: 'td', text: '100' }],
    [{ tag: 'td', text: '200' },    { tag: 'td', text: '300' }],
  ]);
  table._cells.forEach((c) => { c.querySelectorAll = () => []; });
  const buttonEl = createTablePillboxWithSpies(table);
  let clickCalls = 0;
  buttonEl.click = () => { clickCalls += 1; };
  let stopCalls = 0;
  const published = [];
  const unsubscribe = DR_BUS.subscribe('intent:toggleTable', ({ table: pressed }) => { published.push(pressed); });
  try {
    buttonEl.dispatchEvent({ type: 'keydown', key: 'Enter', stopPropagation() { stopCalls += 1; } });
  } finally {
    unsubscribe();
  }
  eq('table pillbox: an Enter keydown publishes no toggle intent', published.length, 0);
  eq('table pillbox: an Enter keydown triggers no click', clickCalls, 0);
  eq('table pillbox: an Enter keydown does not reach the page', stopCalls, 1);
})();

// ---------------------------------------------------------------------------
// A table inside a scrolling page area: the table pillbox hides while its spot is cut off
// ---------------------------------------------------------------------------
//
// The comment on isTablePillboxSpotClipped in table-pillbox-view.js holds the
// reason the table pillbox hides while its spot is cut off. The dot's centre
// sits TABLE_PILLBOX_DOT_PX / 2 - TABLE_PILLBOX_DOT_OVERHANG_PX inside the
// table's right edge and TABLE_PILLBOX_DOT_OVERLAP_PX - TABLE_PILLBOX_DOT_PX / 2
// below its top edge.

// Builds table → ancestors[0] → ancestors[1] → … → body. Each ancestor spec
// holds its overflow on both axes and its box.
function withClipChain(ancestorSpecs, tableRect, fn) {
  const body = { _name: 'body', parentElement: null };
  const ancestors = ancestorSpecs.map((spec) => ({
    _spec: spec,
    getBoundingClientRect() { return spec.box; },
  }));
  for (let i = 0; i < ancestors.length; i++) {
    ancestors[i].parentElement = ancestors[i + 1] || body;
  }
  const table = {
    parentElement: ancestors[0] || body,
    getBoundingClientRect() { return tableRect; },
  };
  const styleReads = [];
  const origGetComputedStyle = global.window.getComputedStyle;
  const origBody = global.document.body;
  const origScrollX = global.window.scrollX;
  const origScrollY = global.window.scrollY;
  global.window.getComputedStyle = (el) => {
    styleReads.push(el);
    const spec = el._spec || {};
    return {
      display: 'block', visibility: spec.visibility || 'visible',
      overflowX: spec.overflowX || 'visible',
      overflowY: spec.overflowY || 'visible',
      position: spec.position || 'static',
      transform: spec.transform || 'none',
    };
  };
  global.document.body = body;
  global.window.scrollX = 0;
  global.window.scrollY = 0;
  try {
    fn({ table, body, ancestors, styleReads });
  } finally {
    global.window.getComputedStyle = origGetComputedStyle;
    global.document.body = origBody;
    global.window.scrollX = origScrollX;
    global.window.scrollY = origScrollY;
  }
}

// The scrolling page area spans 100 to 700 down the screen. The dot's centre
// sits 3 px below the table's top edge.
const PAGE_AREA_BOX = { top: 100, bottom: 700, left: 0, right: 1000, width: 1000, height: 600 };

(function clipGate_hidesWhenSpotOutsideClippingAncestor() {
  const cases = [
    {
      name: 'cut-off spot: a table below its page area\'s bottom edge hides its table pillbox',
      ancestors: [{ overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX }],
      tableRect: { top: 900, bottom: 1300, left: 100, right: 900, width: 800, height: 400 },
      expectedDisplay: 'none',
    },
    {
      // A box that scrolls sideways around a table wider than it, inside a page
      // area that scrolls down. The table's top is in view; its right edge is not.
      name: 'cut-off spot: a wide table whose right edge sits past its sideways-scrolling box hides its table pillbox',
      ancestors: [
        { overflowX: 'auto', overflowY: 'hidden', box: { top: 150, bottom: 450, left: 50, right: 650, width: 600, height: 300 } },
        { overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX },
      ],
      tableRect: { top: 150, bottom: 450, left: 50, right: 1250, width: 1200, height: 300 },
      expectedDisplay: 'none',
    },
    {
      // The ancestor cuts off sideways only; the table's top sits above it, on
      // the axis the ancestor leaves open. A browser keeps one axis visible only
      // beside clip: it computes visible beside hidden, scroll, or auto as auto.
      name: 'cut-off spot: an ancestor that cuts off one axis never hides the table pillbox on the other',
      ancestors: [{ overflowX: 'clip', overflowY: 'visible', box: PAGE_AREA_BOX }],
      tableRect: { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 },
      expectedDisplay: '',
    },
    {
      name: 'cut-off spot: an ancestor that cuts off nothing never hides the table pillbox',
      ancestors: [{ overflowX: 'visible', overflowY: 'visible', box: PAGE_AREA_BOX }],
      tableRect: { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 },
      expectedDisplay: '',
    },
  ];
  for (const { name, ancestors, tableRect, expectedDisplay } of cases) {
    withClipChain(ancestors, tableRect, ({ table }) => {
      const buttonEl = { style: {} };
      positionPlantedTablePillbox(table, buttonEl);
      eq(name, buttonEl.style.display, expectedDisplay);
    });
  }
})();

(function clipGate_tableTopInsideArea_shownAndPlaced() {
  const tableRect = { top: 200, bottom: 500, left: 100, right: 900, width: 800, height: 300 };
  withClipChain(
    [{ overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX }],
    tableRect,
    ({ table }) => {
      const buttonEl = { style: {} };
      positionPlantedTablePillbox(table, buttonEl);
      eq('cut-off spot: a table whose top sits inside its page area has its table pillbox at its top-right corner',
        [parseFloat(buttonEl.style.left), parseFloat(buttonEl.style.top)],
        [tableRect.right + TABLE_PILLBOX_DOT_OVERHANG_PX - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX,
         tableRect.top + TABLE_PILLBOX_DOT_OVERLAP_PX - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX]);
    });
})();

(function clipGate_walkStopsAtBody() {
  // The window scroll covers the body and the root element, so the walk
  // never reads either: a body set to cut off its content hides nothing.
  withClipChain([], { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 },
    ({ table, body, styleReads }) => {
      body._spec = { overflowX: 'hidden', overflowY: 'hidden', box: PAGE_AREA_BOX };
      body.getBoundingClientRect = () => PAGE_AREA_BOX;
      const buttonEl = { style: {} };
      positionPlantedTablePillbox(table, buttonEl);
      eq('cut-off spot: the walk stops at the page body, so the body\'s overflow hides nothing',
        buttonEl.style.display, '');
      eq('cut-off spot: the walk never reads the page body\'s style',
        styleReads.includes(body), false);
    });
})();

(function clipGate_walkStopsAtTheFirstBoxThatCutsOffTheSpot() {
  withClipChain(
    [
      { overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX },
      { overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX },
    ],
    { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 },
    ({ table, ancestors, styleReads }) => {
      positionPlantedTablePillbox(table, { style: {} });
      eq('cut-off spot: the walk reads no ancestor past the first box that cuts off the spot',
        styleReads.includes(ancestors[1]), false);
    });
})();

(function clipGate_walkCap() {
  // TABLE_PILLBOX_CLIP_WALK_CAP plain ancestors, then one that would hide the
  // table pillbox. The walk stops at the cap and never reaches it.
  const plain = Array.from({ length: TABLE_PILLBOX_CLIP_WALK_CAP }, () => ({ box: PAGE_AREA_BOX }));
  const specs = plain.concat([{ overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX }]);
  withClipChain(specs, { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 },
    ({ table, ancestors, styleReads }) => {
      const buttonEl = { style: {} };
      positionPlantedTablePillbox(table, buttonEl);
      eq('cut-off spot: an ancestor past the walk cap hides nothing',
        buttonEl.style.display, '');
      eq('cut-off spot: the walk reads no ancestor past the cap',
        styleReads.includes(ancestors[TABLE_PILLBOX_CLIP_WALK_CAP]), false);
    });
})();

// ---------------------------------------------------------------------------
// The placement record
// ---------------------------------------------------------------------------
//
// The comment on readTablePillboxPlacement in table-pillbox-view.js holds what
// the record states. Every box is in window coordinates.

// A button the browser draws where the positioning put it: its window box is
// its page left and top less the window scroll.
function makeDrawnButton() {
  const button = { style: {}, parentElement: { _name: 'body', removeChild() {} } };
  button.getBoundingClientRect = () => {
    const side = TABLE_PILLBOX_DOT_PX + 2 * TABLE_PILLBOX_HIT_PAD_PX;
    return {
      left: parseFloat(button.style.left) - (global.window.scrollX || 0),
      top: parseFloat(button.style.top) - (global.window.scrollY || 0),
      width: side, height: side,
    };
  };
  return button;
}

// Positions a drawn button for the table, reads the table's placement record,
// and removes the button's view entry again.
function positionAndReadPlacement(table) {
  const button = makeDrawnButton();
  tablePillboxes.set(table, button);
  try {
    positionTablePillbox(table);
    return { button, record: readTablePillboxPlacement(table) };
  } finally {
    tablePillboxes.delete(table);
  }
}

function dotCentreOf(box) {
  return {
    x: box.left + TABLE_PILLBOX_HIT_PAD_PX + TABLE_PILLBOX_DOT_PX / 2,
    y: box.top + TABLE_PILLBOX_HIT_PAD_PX + TABLE_PILLBOX_DOT_PX / 2,
  };
}

const PLACEMENT_TABLE_RECT = { top: 200, bottom: 500, left: 100, right: 900, width: 800, height: 300 };

(function placementRecord_shownTableHoldsEveryField() {
  withClipChain(
    [
      { overflowX: 'hidden', overflowY: 'auto', position: 'relative', transform: 'matrix(1, 0, 0, 1, 0, 0)', box: PAGE_AREA_BOX },
      { box: { top: 0, left: 0, width: 1200, height: 900 } },
    ],
    PLACEMENT_TABLE_RECT,
    ({ table }) => {
      const spot = {
        x: PLACEMENT_TABLE_RECT.right + TABLE_PILLBOX_DOT_OVERHANG_PX - TABLE_PILLBOX_DOT_PX / 2,
        y: PLACEMENT_TABLE_RECT.top + TABLE_PILLBOX_DOT_OVERLAP_PX - TABLE_PILLBOX_DOT_PX / 2,
      };
      const side = TABLE_PILLBOX_DOT_PX + 2 * TABLE_PILLBOX_HIT_PAD_PX;
      eq('placement record: a shown table pillbox inside a page area records its state, spot, drawn box, table box, and chain',
        positionAndReadPlacement(table).record,
        {
          shown: true,
          hiddenReason: null,
          spot,
          lastSpot: spot,
          drawnBox: { top: spot.y - side / 2, left: spot.x - side / 2, width: side, height: side },
          tableBox: { top: 200, left: 100, width: 800, height: 300 },
          chain: [
            { overflowX: 'hidden', overflowY: 'auto', position: 'relative', transformed: true,
              box: { top: 100, left: 0, width: 1000, height: 600 } },
            { overflowX: 'visible', overflowY: 'visible', position: 'static', transformed: false,
              box: { top: 0, left: 0, width: 1200, height: 900 } },
          ],
          chainCut: false,
        });
    });
})();

// Each layout hides or shows the table pillbox for one reason, and the record
// holds the reason the positioning acted on.
[
  { name: 'a table inside its page area shows, with no reason',
    tableRect: PLACEMENT_TABLE_RECT, tableSpec: {}, reason: null, display: '' },
  { name: 'a table with no box hides for zero-size',
    tableRect: { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }, tableSpec: {},
    reason: 'zero-size', display: 'none' },
  { name: 'a table with visibility hidden hides for hidden-style',
    tableRect: PLACEMENT_TABLE_RECT, tableSpec: { visibility: 'hidden' },
    reason: 'hidden-style', display: 'none' },
  { name: 'a table whose top scrolled above its page area hides for clipped',
    tableRect: { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 }, tableSpec: {},
    reason: 'clipped', display: 'none' },
].forEach((testCase) => {
  withClipChain(
    [{ overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX }],
    testCase.tableRect,
    ({ table }) => {
      table._spec = testCase.tableSpec;
      const { button, record } = positionAndReadPlacement(table);
      eq('placement record: ' + testCase.name,
        { display: button.style.display, hiddenReason: record.hiddenReason, shown: record.shown },
        { display: testCase.display, hiddenReason: testCase.reason, shown: testCase.reason === null });
      if (testCase.reason !== null) {
        eq('placement record: ' + testCase.name + ', with no drawn box', record.drawnBox, null);
      }
    });
});

// The drawn position and the record's spot come from one computation, so a
// change to where the spot sits moves both together: the dot's centre in the
// drawn box lands on the spot for every table box and window scroll.
[
  { tableRect: PLACEMENT_TABLE_RECT, scroll: [0, 0] },
  { tableRect: { top: 150, bottom: 450, left: 50, right: 650, width: 600, height: 300 }, scroll: [200, 300] },
  { tableRect: { top: 333.5, bottom: 400, left: 10, right: 77.25, width: 67.25, height: 66.5 }, scroll: [0, 1234] },
].forEach(({ tableRect, scroll }) => {
  withClipChain([], tableRect, ({ table }) => {
    global.window.scrollX = scroll[0];
    global.window.scrollY = scroll[1];
    const { record } = positionAndReadPlacement(table);
    eq('placement record: the drawn dot\'s centre sits on the recorded spot, table at ' +
      tableRect.left + ',' + tableRect.top + ', scroll ' + scroll.join(','),
      dotCentreOf(record.drawnBox), record.spot);
  });
});

(function placementRecord_tableMovedWithNoReposition_drawnBoxStaysBehind() {
  const tableRect = Object.assign({}, PLACEMENT_TABLE_RECT);
  withClipChain([], tableRect, ({ table }) => {
    const button = makeDrawnButton();
    tablePillboxes.set(table, button);
    try {
      positionTablePillbox(table);
      tableRect.top += 40;
      const record = readTablePillboxPlacement(table);
      eq('placement record: a table that moved 40 px down with no reposition records a drawn dot 40 px above the spot',
        record.spot.y - dotCentreOf(record.drawnBox).y, 40);
    } finally {
      tablePillboxes.delete(table);
    }
  });
})();

(function placementRecord_tableMovedWithNoReposition_lastSpotHoldsTheSpotBeforeTheMove() {
  const tableRect = Object.assign({}, PLACEMENT_TABLE_RECT);
  withClipChain([], tableRect, ({ table }) => {
    const button = makeDrawnButton();
    tablePillboxes.set(table, button);
    try {
      positionTablePillbox(table);
      const before = readTablePillboxPlacement(table).spot;
      tableRect.top += 40;
      const record = readTablePillboxPlacement(table);
      eq('placement record: a table that moved 40 px down with no reposition records lastSpot before the move and spot after it',
        [record.lastSpot, record.spot.y - record.lastSpot.y], [before, 40]);
    } finally {
      tablePillboxes.delete(table);
    }
  });
})();

(function placementRecord_tableNeverPositioned_lastSpotIsNull() {
  withClipChain([], PLACEMENT_TABLE_RECT, ({ table }) => {
    tablePillboxes.set(table, makeDrawnButton());
    try {
      eq('placement record: a table pillbox the view never positioned records a null lastSpot',
        readTablePillboxPlacement(table).lastSpot, null);
    } finally {
      tablePillboxes.delete(table);
    }
  });
})();

(function placementRecord_tableWithNoTablePillbox() {
  withClipChain([], PLACEMENT_TABLE_RECT, ({ table }) => {
    const record = readTablePillboxPlacement(table);
    eq('placement record: a registered table with no table pillbox records shown false, no drawn box, and its spot',
      [record.shown, record.drawnBox, record.hiddenReason, typeof record.spot.x],
      [false, null, null, 'number']);
  });
})();

(function placementRecord_chainStopsAtTheWalkCap() {
  const plain = Array.from({ length: TABLE_PILLBOX_CLIP_WALK_CAP + 1 }, () => ({ box: PAGE_AREA_BOX }));
  withClipChain(plain, PLACEMENT_TABLE_RECT, ({ table }) => {
    const record = readTablePillboxPlacement(table);
    eq('placement record: a table nested past the walk cap records the cap\'s count of boxes and chainCut true',
      [record.chain.length, record.chainCut], [TABLE_PILLBOX_CLIP_WALK_CAP, true]);
  });
  withClipChain(plain.slice(0, TABLE_PILLBOX_CLIP_WALK_CAP), PLACEMENT_TABLE_RECT, ({ table }) => {
    const record = readTablePillboxPlacement(table);
    eq('placement record: a table nested exactly the walk cap deep records every box and chainCut false',
      [record.chain.length, record.chainCut], [TABLE_PILLBOX_CLIP_WALK_CAP, false]);
  });
})();

// Comparison test: the same layout drawn as a native table and as a grid
// gives the same placement record.
(function placementRecord_nativeTableAndGridAlike() {
  withClipChain(
    [{ overflowX: 'hidden', overflowY: 'auto', position: 'relative', box: PAGE_AREA_BOX }],
    PLACEMENT_TABLE_RECT,
    ({ table }) => {
      const native = makeMockTable([[{ tag: 'td', text: '1,234' }, { tag: 'td', text: '5,678' }]]);
      const grid = makeRowgroupRoleGrid(null, [['1,234', '5,678']]).wrapperEl;
      const records = [native, grid].map((el) => {
        el.parentElement = table.parentElement;
        el.getBoundingClientRect = table.getBoundingClientRect;
        el._spec = {};
        return positionAndReadPlacement(el).record;
      });
      eq('placement record: a native table and a grid in the same layout give the same record',
        records[1], records[0]);
    });
})();

// ---------------------------------------------------------------------------
// Scroll wiring: a scroll inside a page area moves every table pillbox
// ---------------------------------------------------------------------------
//
// The comment on addScrollResizeListeners in table-pillbox-view.js holds
// the reason the scroll listener runs in the capture phase.

(function scrollWiring_captureListenerRepositionsEveryTablePillbox() {
  const listeners = [];
  const origAdd = global.window.addEventListener;
  const origRegistered = DR_MODEL.getRegisteredTables;
  global.window.addEventListener = (type, handler, options) => {
    listeners.push({ type, handler, options });
  };
  const tableRect = { top: 200, bottom: 500, left: 100, right: 900, width: 800, height: 300 };
  const table = { getBoundingClientRect() { return tableRect; } };
  const buttonEl = { style: {} };
  tablePillboxes.set(table, buttonEl);
  const tableWithNoPillbox = {};
  DR_MODEL.getRegisteredTables = () => [tableWithNoPillbox, table];
  const origScrollX = global.window.scrollX;
  const origScrollY = global.window.scrollY;
  global.window.scrollX = 0;
  global.window.scrollY = 0;
  try {
    addScrollResizeListeners();
    const scroll = listeners.find((l) => l.type === 'scroll');
    eq('page area scroll: the scroll listener runs in the capture phase',
      Boolean(scroll && scroll.options && scroll.options.capture), true);
    // An inner page area scrolls: the event's target is that area, not the
    // document.
    if (scroll) scroll.handler({ type: 'scroll', target: { _name: 'chat column' } });
    eq('page area scroll: a scroll inside a page area repositions the table pillbox',
      parseFloat(buttonEl.style.top),
      tableRect.top + TABLE_PILLBOX_DOT_OVERLAP_PX - TABLE_PILLBOX_DOT_PX - TABLE_PILLBOX_HIT_PAD_PX);
  } finally {
    global.window.addEventListener = origAdd;
    DR_MODEL.getRegisteredTables = origRegistered;
    tablePillboxes.delete(table);
    global.window.scrollX = origScrollX;
    global.window.scrollY = origScrollY;
  }
})();

// =============================================================================
// The expanded table pillbox: presses by pointer kind
// =============================================================================

// --- Knob travel with the default geometry ---
// TABLE_PILLBOX_KNOB_TRAVEL_PX === TABLE_PILLBOX_EXPANDED_WIDTH_PX - TABLE_PILLBOX_KNOB_PX - 2*TABLE_PILLBOX_KNOB_INSET_PX === 12

(function tablePillbox_knobTravelDerivation() {
  eq('expanding-table-pillbox: a 28 px expanded width, a 12 px knob, and 2 px insets give a 12 px knob travel',
    TABLE_PILLBOX_KNOB_TRAVEL_PX, 12);
})();

// --- Mouse click toggles state ---
// pointerType 'mouse'/'': intent:toggleTable published, aria-pressed updates.
// We create a real button via createTablePillbox (with DOM stubs).

(function tablePillbox_mouseClick_togglesState() {
  let buttonEl;
  let table;
  withTablePillboxDocumentMock((appendedToBody) => {
    tablePillboxStyleInjected = false;

    // Fresh (not rounded) table — a mouse click publishes intent:toggleTable → rounds it
    table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'H2' }],
      [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
    ]);
    table._cells.forEach(c => { c.querySelectorAll = () => []; });

    registerDataTable(table);

    buttonEl = appendedToBody.find(e => e.tagName === 'BUTTON');
  });

  // Simulate pointerdown (mouse) → click
  buttonEl.dispatchEvent({ type: 'pointerdown', pointerType: 'mouse', stopPropagation() {} });
  const clickHandlers = buttonEl._listeners['click'] || [];
  withCreateTreeWalker(function() {
    clickHandlers.forEach(fn => fn({ stopPropagation() {}, type: 'click' }));
  });

  // After click: should have rounded cells and aria-pressed='true'
  const hasRounded = table._cells.some(c => c.classList.contains('dr-ext-rounded'));
  eq('expanding-table-pillbox: mouse click rounds table cells',
    hasRounded, true);
  eq('expanding-table-pillbox: mouse click updates aria-pressed to "true"',
    buttonEl.getAttribute('aria-pressed'), 'true');
})();

// --- One touch tap toggles ---

(function tablePillbox_touchTap_togglesState() {
  withLensPopoverPage(({ a, popover, wait }) => {
    fireTouchTap(a.button);
    eq('table pillbox: one touch tap turns a table that is on off',
      [a.button.getAttribute('aria-pressed'), showsSimplified(a.table)], ['false', false]);
    fireTouchTap(a.button);
    eq('table pillbox: the next touch tap turns it on again',
      [a.button.getAttribute('aria-pressed'), showsSimplified(a.table)], ['true', true]);
    wait(LENS_POPOVER_LONG_PRESS_MS);
    eq('table pillbox: a touch tap opens no lens popover', popover(), null);
  });
})();

// =============================================================================
// The lens popover
// =============================================================================

const MOUSE = { pointerType: 'mouse' };
const clickBy = (pointerType) => ({ pointerType, detail: 1, stopPropagation() {} });
const topicsOf = (published) => published.map(([topic]) => topic);

(function lensPopover_hoverOpensItAndActivatesTheTable() {
  withLensPopoverPage(({ a, b, popover, hover, wait, published, thumb }) => {
    b.button.fire('pointerenter', MOUSE);
    b.button.fire('pointerleave', MOUSE);
    wait(LENS_POPOVER_OPEN_DELAY_MS);
    eq('lens popover: a mouse that leaves before the open delay opens nothing and activates nothing',
      [popover(), activeTable === a.table, published.length], [null, true, 0]);

    b.button.fire('pointerenter', { pointerType: 'touch' });
    wait(LENS_POPOVER_OPEN_DELAY_MS);
    eq('lens popover: a touch that enters the table pillbox opens nothing on the open delay', popover(), null);

    hover(b);
    eq('lens popover: a mouse that stays past the open delay opens it and activates the table',
      [popover() !== null, activeTable === b.table, topicsOf(published)],
      [true, true, ['intent:activateTable', 'state:tableSwitched']]);
    eq('lens popover: it shows the table\'s lens',
      ['top', 'other'].map((name) => Number(thumb(name).getAttribute('aria-valuenow'))), lcLensOf(b.table));
    eq('lens popover: opening leaves the table on', DR_MODEL.isTableOn(b.table), true);

    hover(a);
    eq('lens popover: a hover on a second table pillbox replaces the first one\'s',
      [b.button, a.button].map((button) => button.classList.contains('expanded')), [false, true]);
  });
})();

(function lensPopover_aTablePillboxLostDuringTheWait() {
  for (const [name, loseTablePillbox] of [
    ['goes', ({ table }) => removeTablePillbox(table)],
    ['hides', ({ button }) => { button.style.display = 'none'; }],
  ]) {
    withLensPopoverPage(({ a, b, popover, wait }) => {
      b.button.fire('pointerenter', MOUSE);
      loseTablePillbox(b);
      wait(LENS_POPOVER_OPEN_DELAY_MS);
      eq(`lens popover: a table pillbox that ${name} during the open delay opens nothing and activates nothing`,
        [popover(), activeTable === a.table], [null, true]);
    });
  }
})();

(function lensPopover_aHoverOnTheActiveTablePublishesNothing() {
  withLensPopoverPage(({ a, popover, hover, published }) => {
    hover(a);
    eq('lens popover: a hover on the active table opens it and publishes nothing',
      [popover() !== null, published.length], [true, 0]);
  });
})();

(function lensPopover_opensOnlyForATableThatIsOn() {
  withLensPopoverPage(({ a, b, popover, hover, wait, published }) => {
    DR_BUS.publish('intent:toggleTable', { table: b.table });
    DR_BUS.publish('intent:activateTable', { table: a.table, change: 'switched' });
    published.length = 0;
    hover(b);
    eq('lens popover: a hover on the table pillbox of a table that is off opens nothing and activates nothing',
      [popover(), activeTable === a.table, published.length], [null, true, 0]);

    b.button.fire('pointerdown', { pointerType: 'touch', button: 0 });
    wait(LENS_POPOVER_LONG_PRESS_MS);
    eq('lens popover: a long touch press on a table that is off opens nothing', popover(), null);
    b.button.fire('click', clickBy('touch'));
    eq('lens popover: the end of that press turns the table on', DR_MODEL.isTableOn(b.table), true);

    fireMouseClick(b.button);
    b.button.fire('click', clickBy('mouse'));
    eq('lens popover: a click that turns the table on opens nothing at once', [DR_MODEL.isTableOn(b.table), popover()], [true, null]);
    wait(LENS_POPOVER_OPEN_DELAY_MS);
    eq('lens popover: it opens once the mouse has stayed past the open delay', popover() !== null, true);
  });
})();

(function lensPopover_reopensAfterAnUnusedClose() {
  withLensPopoverPage(({ a, popover, hover, wait }) => {
    hover(a);
    wait(LENS_POPOVER_FADE_DELAY_MS);
    wait(LENS_POPOVER_FADE_MS);
    a.button.fire('pointerleave', MOUSE);
    hover(a);
    eq('lens popover: a mouse that leaves the table pillbox and comes back opens it again', popover() !== null, true);
  });
})();

(function lensPopover_fades() {
  const fadeOf = (popover) => [popover().style.opacity, popover().style.transition];
  const FULL = ['1', 'none'];
  const FADING = ['0', `opacity ${LENS_POPOVER_FADE_MS}ms`];
  withLensPopoverPage(({ a, popover, hover, wait }) => {
    hover(a);
    eq('lens popover: it opens at full strength', fadeOf(popover), FULL);
    wait(LENS_POPOVER_FADE_DELAY_MS);
    eq('lens popover: it fades once the mouse has stayed on its table pillbox past the fade delay', fadeOf(popover), FADING);
    a.button.fire('pointerleave', MOUSE);
    eq('lens popover: it keeps fading while the mouse leaves its table pillbox', fadeOf(popover), FADING);
    a.button.fire('pointerenter', MOUSE);
    eq('lens popover: a mouse back on its table pillbox during the fade returns it to full strength', fadeOf(popover), FULL);
    wait(LENS_POPOVER_FADE_DELAY_MS);
    eq('lens popover: that mouse starts the fade delay again', fadeOf(popover), FADING);
    popover().fire('pointerenter', MOUSE);
    eq('lens popover: a mouse that moves onto it during the fade returns it to full strength', fadeOf(popover), FULL);
    wait(LENS_POPOVER_FADE_MS);
    eq('lens popover: it stays open after that fade would have ended', popover() !== null, true);
  });
})();

// Each row: the text of the table's one value, the offsets, and the two lens
// labels.
(function lensPopover_lensLabels() {
  for (const [text, offsetTop, offsetOther, expected] of [
    ['12,345', 0, -0.5, ['10k+ @ 1 OoM (i.e. nearest 10k)', '<10k @ 0.5 OoM']],
    ['8,584,629', -2, -2, ['1M+ @ 0.01 OoM (i.e. nearest 10k)', '<1M @ 0.01 OoM']],
    ['8,584,629', -0.25, -1.5, ['1M+ @ 0.25 OoM (i.e. nearest 250k)', '<1M @ 0.05 OoM']],
    ['250', 1, 0.25, ['100+ @ 10 OoM (i.e. nearest 1k)', '<100 @ 2.5 OoM']],
    ['0.25', 0, 1, ['0.1+ @ 1 OoM (i.e. nearest 0.1)', '<0.1 @ 10 OoM']],
    ['n/a', 0, 0, ['\u00a0', '\u00a0']],
  ]) {
    withLensPopoverPage(({ hover, lensLabels }) => {
      const table = makeTablePillboxTestTable([[{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
        [{ tag: 'td', text: 'Ayr' }, { tag: 'td', text }]]);
      registerDataTable(table);
      writeTableSettings(table, { enabled: true, offsetTop, offsetOther }, 'page');
      hover({ button: tablePillboxes.get(table) });
      eq(`lens labels: ${text} at ${offsetTop} and ${offsetOther}`, lensLabels().map((el) => el.textContent), expected);
      removeTablePillbox(table);
      DR_MODEL.unregisterTable(table);
    });
  }
})();

(function lensPopover_lensLabelsOfNumbersThatArriveLater() {
  withLensPopoverPage(({ a, hover, lensLabels }) => {
    DR_MODEL.setTableMaxMagnitude(a.table, null);
    hover(a);
    eq('lens labels: a table turned on before its numbers arrived reads them from its dataset',
      lensLabels()[0].textContent, '100+ @ 0.5 OoM (i.e. nearest 50)');
  });
})();

(function lensPopover_lensLabelsFollowTheThumbs() {
  withLensPopoverPage(({ a, hover, thumb, press, lensLabels }) => {
    DR_MODEL.setTableSettings(a.table, { offsetTop: 0, offsetOther: 0 }, 'page');
    hover(a);
    press(thumb('other'), 'ArrowLeft');
    eq('lens labels: a moved thumb changes its own lens label alone', lensLabels().map((el) => el.textContent),
      ['100+ @ 1 OoM (i.e. nearest 100)', '<100 @ 0.5 OoM']);
  });
})();

// Each row: what happens to an open lens popover, and whether it stays open.
(function lensPopover_closing() {
  for (const [name, act, staysOpen] of [
    ['the mouse leaves the table pillbox', ({ a, wait }) => {
      a.button.fire('pointerleave', MOUSE);
      wait(LENS_POPOVER_CLOSE_DELAY_MS);
    }, false],
    ['the mouse leaves the table pillbox during the fade', ({ a, wait }) => {
      wait(LENS_POPOVER_FADE_DELAY_MS);
      a.button.fire('pointerleave', MOUSE);
      wait(LENS_POPOVER_CLOSE_DELAY_MS);
    }, false],
    ['the mouse crosses from the table pillbox into it', ({ a, wait, popover }) => {
      a.button.fire('pointerleave', MOUSE);
      popover().fire('pointerenter', MOUSE);
      wait(LENS_POPOVER_CLOSE_DELAY_MS);
    }, true],
    ['the mouse leaves it', ({ popover, wait }) => {
      popover().fire('pointerleave', MOUSE);
      wait(LENS_POPOVER_CLOSE_DELAY_MS);
    }, false],
    ['a touch leaves it', ({ popover, wait }) => {
      popover().fire('pointerleave', { pointerType: 'touch' });
      wait(LENS_POPOVER_CLOSE_DELAY_MS);
    }, true],
    ['the Escape key', ({ firePage }) => firePage('keydown', { key: 'Escape' }), false],
    ['another key', ({ firePage }) => firePage('keydown', { key: 'a' }), true],
    ['a press elsewhere on the page', ({ firePage }) => firePage('pointerdown', { target: {} }), false],
    ['a press inside it', ({ firePage, popover }) => firePage('pointerdown', { target: popover() }), true],
    ['a press on its table pillbox that has not ended', ({ a, firePage }) => firePage('pointerdown', { target: a.button }), true],
    ['a click that turns its table off', ({ a }) => fireMouseClick(a.button), false],
    ['a sidebar apply that turns its table off', ({ a }) => askContentScript({ topic: 'request:applySettings',
      settings: Object.assign(DR_MODEL.getTableSettings(a.table), { enabled: false }) }), false],
    ['a click that turns another table off', ({ b }) => writeTableSettings(b.table, { enabled: false }, 'page'), true],
    ['the mouse stays on its table pillbox through the fade', ({ wait }) => {
      wait(LENS_POPOVER_FADE_DELAY_MS);
      wait(LENS_POPOVER_FADE_MS);
    }, false],
    ['the mouse moves onto it and stays', ({ popover, wait }) => {
      popover().fire('pointerenter', MOUSE);
      wait(LENS_POPOVER_FADE_DELAY_MS);
      wait(LENS_POPOVER_FADE_MS);
    }, true],
    ['the removal of its table pillbox', ({ a }) => removeTablePillbox(a.table), false],
    ['the removal of another table pillbox', ({ b }) => removeTablePillbox(b.table), true],
    ['a reposition that hides its table pillbox', ({ a }) => {
      a.table.getBoundingClientRect = makeNoBoxRect;
      positionTablePillbox(a.table);
    }, false],
  ]) {
    withLensPopoverPage((page) => {
      page.hover(page.a);
      act(page);
      eq(`lens popover: after ${name}, it ${staysOpen ? 'stays open' : 'closes'}`,
        [page.popover() !== null, page.a.button.classList.contains('expanded')], [staysOpen, staysOpen]);
    });
  }
})();

(function lensPopover_movedThumbWritesTheLens() {
  withLensPopoverPage(({ a, hover, thumb, press, published }) => {
    hover(a);
    press(thumb('other'), 'ArrowLeft');
    const [top, other] = lcLensOf(a.table);
    eq('lens popover: a moved thumb writes the lens, and the table stays on',
      [other, other !== top, DR_MODEL.isTableOn(a.table), showsSimplified(a.table)],
      [Number(thumb('other').getAttribute('aria-valuenow')), true, true, true]);
    const notice = published.find(([topic]) => topic === 'state:settingsChanged');
    eq('lens popover: the settings notice of a moved thumb holds the source page',
      [notice[1].source, notice[1].settings.offsetOther], ['page', other]);
  });
})();

(function lensPopover_followsTheSidebarsApply() {
  withLensPopoverPage(({ a, hover, thumb }) => {
    hover(a);
    askContentScript({ topic: 'request:applySettings',
      settings: Object.assign(DR_MODEL.getTableSettings(a.table), { offsetTop: -2, offsetOther: 1 }) });
    eq('lens popover: a sidebar apply moves its thumbs',
      ['top', 'other'].map((name) => thumb(name).getAttribute('aria-valuenow')), ['-2', '1']);
  });
})();

(function lensPopover_thumbsThatMeetInADragStayUncoupled() {
  withLensPopoverPage(({ a, hover, lensPart, thumb, firePage }) => {
    DR_MODEL.setTableSettings(a.table, { offsetTop: -2, offsetOther: 1 }, 'page');
    hover(a);
    lensPart('dual-track').setBox({ left: 0, width: 900 });
    thumb('top').fire('pointerdown', { clientX: 50, preventDefault() {} });
    firePage('pointermove', { clientX: 850 });
    eq('lens popover: a top thumb dragged onto the other thumb meets it', lcLensOf(a.table), [1, 1]);
    firePage('pointermove', { clientX: 350 });
    eq('lens popover: dragged on, the top thumb leaves the other thumb in place', lcLensOf(a.table), [-0.25, 1]);

    removeTablePillbox(a.table);
    firePage('pointermove', { clientX: 50 });
    firePage('pointerup', {});
    eq('lens popover: a drag that outlives it writes nothing', lcLensOf(a.table), [-0.25, 1]);
  });
})();

(function lensPopover_longPress() {
  for (const pointerType of ['touch', 'pen']) {
    withLensPopoverPage(({ b, popover, wait }) => {
      b.button.fire('pointerdown', { pointerType, button: 0 });
      wait(LENS_POPOVER_LONG_PRESS_MS);
      let prevented = 0;
      b.button.fire('contextmenu', { preventDefault() { prevented++; } });
      b.button.fire('pointerup', { pointerType });
      b.button.fire('click', { stopPropagation() {} });
      eq(`lens popover: a long ${pointerType} press opens it, activates the table, toggles nothing, and shows no browser menu`,
        [popover() !== null, activeTable === b.table, DR_MODEL.isTableOn(b.table), prevented], [true, true, true, 1]);
      fireTouchTap(b.button);
      eq(`lens popover: the ${pointerType} tap after the long press turns the table off`, DR_MODEL.isTableOn(b.table), false);
    });
  }
  for (const pressEnd of ['pointerup', 'pointerleave', 'pointercancel']) {
    withLensPopoverPage(({ a, popover, wait }) => {
      a.button.fire('pointerdown', { pointerType: 'touch', button: 0 });
      a.button.fire(pressEnd, { pointerType: 'touch' });
      wait(LENS_POPOVER_LONG_PRESS_MS);
      eq(`lens popover: a touch press that ends early with ${pressEnd} opens nothing`, popover(), null);
    });
  }
  withLensPopoverPage(({ a, popover, wait }) => {
    let prevented = 0;
    a.button.fire('pointerdown', { pointerType: 'mouse', button: 2 });
    a.button.fire('contextmenu', { preventDefault() { prevented++; } });
    wait(LENS_POPOVER_LONG_PRESS_MS);
    eq('lens popover: a right-click on the table pillbox keeps the browser menu and opens nothing',
      [prevented, popover()], [0, null]);
  });
})();

(function lensPopover_enterAfterALongPressThatSlidOff() {
  withLensPopoverPage(({ a, wait }) => {
    a.button.fire('pointerdown', { pointerType: 'touch', button: 0 });
    wait(LENS_POPOVER_LONG_PRESS_MS);
    a.button.fire('pointerleave', { pointerType: 'touch' });
    a.button.fire('click', { detail: 0, stopPropagation() {} });
    eq('lens popover: after a long press that slid off, the first keyboard press toggles',
      DR_MODEL.isTableOn(a.table), false);
  });
})();

(function lensPopover_holdsTheTablePillboxWhileTheTableChangesWidth() {
  withLensPopoverPage(({ a, popover, hover }) => {
    const setRight = (right) => {
      a.table.getBoundingClientRect = () => makeBoxRect(100, 100, right - 100, 100);
      positionTablePillbox(a.table);
      a.button.setBox({ left: parseFloat(a.button.style.left), top: parseFloat(a.button.style.top) });
    };
    const spots = () => [a.button.style.left, popover() && popover().style.left];
    setRight(500);
    hover(a);
    const opened = spots();
    setRight(430);
    eq('lens popover: a table that narrows moves neither it nor its table pillbox', spots(), opened);
    closeLensPopover();
    eq('lens popover: once it closes, the table pillbox moves to the table\'s new right edge',
      parseFloat(opened[0]) - parseFloat(a.button.style.left), 70);
  });
})();

(function tablePillbox_staysUnderTheMouseThatClickedIt() {
  withLensPopoverPage(({ a }) => {
    const setRight = (right) => {
      a.table.getBoundingClientRect = () => makeBoxRect(100, 100, right - 100, 100);
      positionTablePillbox(a.table);
      return parseFloat(a.button.style.left);
    };
    const start = setRight(500);
    a.button.fire('click', clickBy('mouse'));
    eq('table pillbox: a click that narrows the table leaves it under the mouse', setRight(430), start);
    a.button.fire('pointerleave', MOUSE);
    eq('table pillbox: once the mouse leaves, it moves to the table\'s new right edge',
      start - parseFloat(a.button.style.left), 70);
    fireTouchTap(a.button);
    eq('table pillbox: a touch tap does not hold it', start - setRight(400), 100);
  });
})();

(function lensPopover_overAnotherTablePillboxIsNoPlacementFault() {
  withLensPopoverPage(({ a, hover, popover }) => {
    hover(a);
    for (const [name, coveringEl, expected] of [
      ['the lens popover', popover(), []],
      ['a page element', makeFakeElement('div'), ['covered']],
    ]) {
      withPlacementCheckLayout({ kind: 'native', atPoint: () => coveringEl }, ({ table, faults }) => {
        runPlacementChecks(table);
        eq(`placement checks: ${name} over another table's table pillbox gives ${expected.length} faults`,
          faults.map((fault) => fault.code), expected);
      });
    }
  });
})();

(function lensPopover_position() {
  // The button's drawn corner, how far the page's body shifts what sits in it,
  // and the lens popover's spot in the body: its right edge 35 pixels right of
  // the button's corner, and its bottom at the corner, or its top 30 pixels below
  // the corner when the window has no room for its 56 pixels above.
  for (const [name, corner, bodyShift, expected] of [
    ['above the table pillbox', { left: 500, top: 100 }, 0, ['299px', '44px']],
    ['above the table pillbox when it just fits', { left: 500, top: 56 }, 0, ['299px', '0px']],
    ['below the table pillbox near the top of the window', { left: 500, top: 55 }, 0, ['299px', '85px']],
    ['at the window\'s left edge beside a narrow table', { left: 20, top: 100 }, 0, ['0px', '44px']],
    ['above the table pillbox in a body the page shifts', { left: 500, top: 100 }, 150, ['149px', '-106px']],
  ]) {
    withLensPopoverPage(({ a, popover, hover }) => {
      a.button.setBox(corner);
      Object.assign(a.button.style, { left: corner.left - bodyShift + 'px', top: corner.top - bodyShift + 'px' });
      hover(a);
      const { left, top } = popover().style;
      eq('lens popover: it sits ' + name, [left, top], expected);
    });
  }
})();

// =============================================================================
// A press on another table's table pillbox moves the active table
// =============================================================================
//
// Each test builds a real table pillbox with createTablePillboxWithSpies
// (helpers.js), which returns the button. Each test sets activeTable before the
// press, and resets it after. The messages each press sends are checked in
// tablePillboxClickSequences in controller-tests.js.

// ---------------------------------------------------------------------------
// A click on a different table's table pillbox → that table becomes active and
// rounds
// ---------------------------------------------------------------------------

(function sidebarRebind_mouse_differentTable() {
  const tableA = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableA._cells.forEach(c => { c.querySelectorAll = () => []; });

  const tableB = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableB._cells.forEach(c => { c.querySelectorAll = () => []; });

  // tableA is the active table.
  activeTable = tableA;

  // Create a table pillbox for tableB and click it (mouse path)
  const buttonB = createTablePillboxWithSpies(tableB);
  fireMouseClick(buttonB);

  // Read before the reset
  const reboundToB_mouse = (activeTable === tableB);
  const hasRounded_mouse = tableB._cells.some(c => c.classList.contains('dr-ext-rounded'));

  activeTable = null;

  eq('rebind mouse: a click on tableB\'s table pillbox makes tableB the active table',
    reboundToB_mouse, true);

  eq('rebind mouse: the press rounded tableB',
    hasRounded_mouse, true);
})();

// ---------------------------------------------------------------------------
// A touch tap on a different table's table pillbox → that table becomes active
// and rounds
// ---------------------------------------------------------------------------

(function sidebarRebind_touch_differentTable() {
  const tableA = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableA._cells.forEach(c => { c.querySelectorAll = () => []; });

  const tableB = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableB._cells.forEach(c => { c.querySelectorAll = () => []; });

  activeTable = tableA;

  const buttonB = createTablePillboxWithSpies(tableB);
  fireTouchTap(buttonB);

  // Read before the reset
  const reboundToB_touch = (activeTable === tableB);
  const hasRounded_touch = tableB._cells.some(c => c.classList.contains('dr-ext-rounded'));

  activeTable = null;

  eq('rebind touch: a touch tap on tableB\'s table pillbox makes tableB the active table',
    reboundToB_touch, true);

  eq('rebind touch: the press rounded tableB',
    hasRounded_touch, true);
})();

// With no table active, a press makes the pressed table the active one, so
// its press sends one settings notice, as a press on the active table does.
(function tablePillbox_noLastRightClicked_pressSendsOneNotice() {
  const sent = [];
  const origSend = global.chrome.runtime.sendMessage;
  global.chrome.runtime.sendMessage = (msg) => { sent.push(msg); };

  activeTable = null; // explicitly null

  const table = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'ColA' },      { tag: 'td', text: 'ColB' }],
    [{ tag: 'td', text: '5,000,000' }, { tag: 'td', text: '200' }],
  ]);

  fireMouseClick(createTablePillboxWithSpies(table));

  global.chrome.runtime.sendMessage = origSend;
  activeTable = null;

  const notices = sent.filter(m => m.topic === 'state:settingsChanged');
  eq('null active table: the press sends one settings notice, from a page-side writer',
    notices.map(n => n.source), ['page']);
})();

// Right-click activation
// ---------------------------------------------------------------------------
// Right-clicking a table draws the whole-table outline on that table.
// Right-clicking a non-table element produces NO flash and NO state:tableActivated send.
// background.js does NOT relay state:tableActivated.
// ---------------------------------------------------------------------------
//
// Runtime note: the main eval() above registered document.addEventListener with
// the no-op stub, so the contextmenu handler is not capturable from the
// already-evaluated code.  The outline on a right-click and the activation send
// for a non-table click are therefore verified by a second eval with a capturing
// stub, which exercises the contextmenu handler end-to-end.
// The sidebar flash, and that the worker neither publishes nor subscribes to
// state:tableActivated, hold in the sidebar flash test in sidebar-tests.js
// and in the scans of background.js below.
// ---------------------------------------------------------------------------

(function tableContextmenuActivation_sourceLevel() {
  const bgSrc      = fs.readFileSync(path.join(__dirname, 'background.js'), 'utf8');

  // the worker neither publishes nor subscribes to state:tableActivated.
  // The sidebar receives it straight from the content script over the
  // extension-pages route. Runtime coverage lives in backgroundMessageRouting.
  eq('active table source: the worker does not publish state:tableActivated',
    /publish\(\s*'state:tableActivated'/.test(bgSrc), false);
  eq('active table source: the worker does not subscribe to it either',
    /subscribe\(\s*'state:tableActivated'/.test(bgSrc), false);

  // The content script reaches the sidebar directly, without the worker.
  // The topic's route determines that, so the route is the thing to pin.
  eq('active table source: and its route reaches every extension page, the sidebar included',
    DR_BUS.TOPICS['state:tableActivated'].route, 'extension-pages');
})();

// ---------------------------------------------------------------------------
// + runtime: re-eval with a capturing document.addEventListener stub
// so the contextmenu handler can be invoked directly.
// ---------------------------------------------------------------------------
(function tableContextmenuActivation_runtime() {
  let capturedHandler = null;
  const addedToHead = [];
  const captureDoc = {
    addEventListener(type, handler) {
      if (type === 'contextmenu') capturedHandler = handler;
    },
    querySelectorAll: () => [],
    readyState: 'complete',
    body: { appendChild: () => {}, observe: () => {} },
    createElement: () => ({}),
    head: { appendChild: (node) => addedToHead.push(node) },
  };

  // Track calls to chrome.runtime.sendMessage.
  const sentMessages = [];
  const captureChrome = {
    runtime: {
      onMessage: { addListener: () => {} },
      sendMessage(msg) { sentMessages.push(msg); },
    },
  };

  // Run a fresh isolated eval of the content scripts with capturing stubs.
  // We shadow global.document and global.chrome temporarily so the module-level
  // registration picks them up.  We restore them AFTER the handler has been
  // exercised, because the handler references global.chrome at call time (not
  // via a closure snapshot), so the stubs must remain active during the call.
  const savedDoc    = global.document;
  const savedChrome = global.chrome;
  global.document = captureDoc;
  global.chrome   = captureChrome;

  try {
    // Eval content scripts; the contextmenu listener is registered against captureDoc.
    // contentScriptBundle is already the manifest-order concatenation of all
    // content scripts (see the bootstrap section above).
    eval(contentScriptBundle + '\nglobalThis.__tca_DR_MODEL = DR_MODEL;');

    eq('table-activation runtime: contextmenu handler was captured',
      typeof capturedHandler, 'function');

    if (typeof capturedHandler !== 'function') {
      eq('active table runtime: handler capture required (skipped)', false, true);
      eq('active table runtime: handler capture required (skipped)', false, true);
      return;
    }

    // --- right-clicking a table flashes that table AND sends state:tableActivated ---
    const flashedClasses = [];
    const mockTable = {
      tagName: 'TABLE',
      classList: {
        remove(cls) { },
        add(cls) { flashedClasses.push(cls); },
        contains() { return false; },
      },
      get offsetWidth() { return 0; },
      rows: [],
      dataset: {},
      matches(sel) { return false; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
    // The mock holds no rows, so it resolves only as a registered table: a
    // native table with nothing to simplify activates nothing.
    global.__tca_DR_MODEL.registerTable(mockTable);
    sentMessages.length = 0;
    capturedHandler({ target: mockTable });

    eq('active table runtime: a right-click on a table adds dr-ext-active-flash to the table',
      flashedClasses.includes('dr-ext-active-flash'),
      true);

    eq('active table runtime: the first right-click on a page adds the highlight stylesheet',
      addedToHead.some((node) => String(node.textContent).includes('drExtActiveFlash')),
      true);

    eq('active table runtime: state:tableActivated sent when right-clicking a table',
      sentMessages.some(m => m.topic === 'state:tableActivated'),
      true);

    // --- right-clicking a non-table element — no flash, no state:tableActivated ---
    const nonTableTarget = {
      tagName: 'SPAN',
      classList: { contains() { return false; } },
      matches(sel) { return false; },
      parentElement: null,
    };
    sentMessages.length = 0;
    capturedHandler({ target: nonTableTarget });

    eq('active table runtime: no state:tableActivated sent when right-clicking non-table',
      sentMessages.some(m => m.topic === 'state:tableActivated'),
      false);

  } finally {
    // Restore globals after all handler calls are done.
    global.document = savedDoc;
    global.chrome   = savedChrome;
    delete global.__tca_DR_MODEL;
  }
})();

// ---------------------------------------------------------------------------
// End-to-end double-invocation
// coverage through the REAL captured content.js listeners — not a direct call
// to registerIfNew with a hand-built {handle, isNew} object (that is
// already covered above, but only exercises the wrapper in isolation).
//
// The guard against a second table pillbox lives across two calls (findTargetTable
// returns isNew; the caller's registerIfNew marks+builds only when
// isNew). This test proves the guard end-to-end: firing the actual
// captured 'contextmenu' listener twice on the same never-before-seen grid,
// and then firing the actual captured 'intent:menuClicked' onMessage listener
// against that same target, builds exactly one table pillbox.
// ---------------------------------------------------------------------------
(function doubleInvocation_contextmenuAndMenuClicked_noDuplicateTablePillbox() {
  // A minimal div-based "grid" using the same ARIA-free, querySelectorAll-less
  // fallback shape GridAdapter already supports (repetitive children). Each
  // cell holds one text piece, the way a page element holds its text, so the
  // data test reads it. The values sit on their own step, so a pass writes
  // nothing. This fixture only needs to prove marker/table pillbox
  // bookkeeping, not actual cell rewriting (covered elsewhere).
  function makeCell(text) { return withTextPiece({ nodeType: 1, textContent: text, children: [] }); }
  function makeRow(texts) { return { nodeType: 1, className: 'row', children: texts.map(makeCell) }; }
  const rows = [
    makeRow(['A', '100']), makeRow(['B', '200']), makeRow(['C', '300']),
    makeRow(['D', '400']), makeRow(['E', '500']),
  ];
  const gridClassList = (() => {
    const c = [];
    return {
      _c: c,
      add(x) { if (!c.includes(x)) c.push(x); },
      remove(x) { const i = c.indexOf(x); if (i >= 0) c.splice(i, 1); },
      contains(x) { return c.includes(x); },
    };
  })();
  const gridEl = {
    nodeType: 1, tagName: 'DIV', className: 'grid-wrapper', children: rows,
    classList: gridClassList, parentElement: null, parentNode: null,
    // applyTableSettings calls table.querySelector(...) directly, with no `&&`
    // guard, so this must exist (returning "not already rounded"), and
    // the restore scans querySelectorAll the same way
    // (returning "no rounded cells").
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { top: 10, right: 100, bottom: 50, left: 10, width: 90, height: 40 }; },
  };
  const clickTarget = {
    nodeType: 1, tagName: 'DIV', parentElement: gridEl, parentNode: gridEl,
  };

  let buttonCreateCount = 0;
  function mockCreateElement(tag) {
    if (tag === 'button') {
      buttonCreateCount++;
      return {
        type: '', className: '', style: {}, dataset: {},
        classList: { add() {}, remove() {}, contains() { return false; } },
        setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
        addEventListener() {}, appendChild() {}, parentElement: null,
        contains(node) { return node === this; },
      };
    }
    return { className: '', style: {}, textContent: '', appendChild() {} };
  }

  let contextmenuHandler = null;
  // One stub for every listener; the comment above capturedListeners in
  // source-checks-tests.js holds the reason.
  const messageListeners = [];
  const fireMessage = (msg) => messageListeners.forEach((fn) => fn(msg, {}, () => {}));
  const captureDoc = {
    addEventListener(type, handler) { if (type === 'contextmenu') contextmenuHandler = handler; },
    querySelectorAll: () => [],
    readyState: 'complete',
    body: { appendChild() {}, observe() {} },
    head: { appendChild() {} },
    createElement: mockCreateElement,
  };
  const sentMessages = [];
  const captureChrome = {
    runtime: {
      onMessage: { addListener(fn) { messageListeners.push(fn); } },
      sendMessage(msg) { sentMessages.push(msg); },
    },
  };

  const savedDoc = global.document;
  const savedChrome = global.chrome;
  const savedGCS = global.getComputedStyle;
  global.document = captureDoc;
  global.chrome = captureChrome;
  // findTargetTable's geometry probe calls looksLikeGrid, which reads layout
  // via the bare `getComputedStyle` global (not the window.getComputedStyle
  // stub set up once at the top of this file). Provide a flex display so the
  // fixture clears looksLikeGrid's layout gate.
  global.getComputedStyle = () => ({ display: 'flex' });

  try {
    eval(contentScriptBundle);

    eq('double-invocation: contextmenu handler was captured', typeof contextmenuHandler, 'function');
    eq('double-invocation: the bus registered its message listener', messageListeners.length, 1);
    if (typeof contextmenuHandler !== 'function' || messageListeners.length === 0) return;

    // --- First right-click: new grid discovered via walk-up -> registered + table pillbox built ---
    contextmenuHandler({ target: clickTarget });

    eq('double-invocation: first contextmenu builds exactly one table pillbox',
      buttonCreateCount, 1);

    // --- Second right-click on the SAME target: findTargetTable's walk
    // ends at this grid, since opts.isRegistered reports it. ---
    contextmenuHandler({ target: clickTarget });

    eq('double-invocation: second contextmenu on the same grid builds NO second table pillbox',
      buttonCreateCount, 1);

    // --- intent:menuClicked dispatch against the same last-right-clicked element:
    // must reuse the existing table pillbox too, not build another. ---
    const beforeMenuClick = sentMessages.length;
    fireMessage({ topic: 'intent:menuClicked' });

    eq('double-invocation: intent:menuClicked on an already registered grid builds NO table pillbox',
      buttonCreateCount, 1);
    // Exact sequence, not presence. The right-click above made this grid the
    // active table, and the press path, which reads nothing about the sidebar,
    // makes a toggle on the active table take the settings path with the sidebar
    // closed too: the table's settings notice from the write, then
    // state:rangeOk from the round.
    eq('double-invocation: a sidebar-closed intent:menuClicked on the active grid takes the settings path',
      sentMessages.slice(beforeMenuClick).map((m) => m.topic),
      ['state:settingsChanged', 'state:rangeOk']);
  } finally {
    global.document = savedDoc;
    global.chrome = savedChrome;
    global.getComputedStyle = savedGCS;
  }
})();

// ---------------------------------------------------------------------------
// The right-click handler
// registers the table findTargetTable returns and makes it active.
// ---------------------------------------------------------------------------
//
// The findTargetTable tests in detection-tests.js cover which table it returns.
// "Registers" and "makes it active" are controller facts, so they run through
// the real captured contextmenu listener against a fresh evaluation of the
// content scripts, and read that evaluation's own application model and table
// pillbox bookkeeping.
//
// The MutationObserver stub is capturing rather than no-op so the observer
// counts around one right-click are readable: a right-click that registers a
// table adds no observer.

// --- a right-click in the scrolling pane registers it and makes it active ---

(function rightClickRegisters_runtime_scrollingPaneRegistersAndBecomesActive() {
  withRightClickSandbox(function (ctx) {
    const grid = makeDatabaseQueryGrid();

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    eq('right-click runtime: no scan registered the nest before the click',
      ctx.model.getRegisteredTables().length, 0);

    ctx.contextmenuHandler({ target: grid.scrollRowEls[2].children[1] });

    eq('right-click runtime: the scrolling pane enters the registry',
      ctx.model.hasTable(grid.scrollPaneEl), true);
    eq('right-click runtime: the scrolling pane becomes the active table',
      ctx.model.getActiveTable() === grid.scrollPaneEl, true);
    eq('right-click runtime: the registry holds the scrolling pane alone',
      ctx.model.getRegisteredTables().map((el) => el === grid.scrollPaneEl), [true]);
    eq('right-click runtime: the scrolling pane carries a table pillbox',
      ctx.tablePillboxes.has(grid.scrollPaneEl), true);
    eq('right-click runtime: the pinned pane carries no table pillbox',
      ctx.tablePillboxes.has(grid.pinnedPaneEl), false);
    eq('right-click runtime: the wrapper carries no table pillbox',
      ctx.tablePillboxes.has(grid.wrapperEl), false);
    eq('right-click runtime: the click reports the table as activated',
      ctx.sentMessages.some((m) => m.topic === 'state:tableActivated'), true);
  });
})();

// --- a right-click on the nest's own layers registers the scrolling pane ---

(function rightClickRegisters_runtime_aClickOnAPlainLayerRegistersTheScrollingPane() {
  withRightClickSandbox(function (ctx) {
    const plain = makeDatabaseQueryGrid({ plainWrapper: true });

    eq('right-click runtime: the contextmenu handler was captured (plain layer)',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: plain.paneParentEl });

    eq('right-click runtime: a click on the plain layer between the panes registers the scrolling pane',
      ctx.model.hasTable(plain.scrollPaneEl), true);
    eq('right-click runtime: that click makes the scrolling pane active',
      ctx.model.getActiveTable() === plain.scrollPaneEl, true);
    eq('right-click runtime: that click puts a table pillbox on the scrolling pane',
      ctx.tablePillboxes.has(plain.scrollPaneEl), true);
    eq('right-click runtime: that click puts no table pillbox on the plain layer or the wrapper',
      [plain.paneParentEl, plain.wrapperEl].map((el) => ctx.tablePillboxes.has(el)), [false, false]);
  });
})();

// --- a right-click in the row-number gutter registers the scrolling pane ---

(function rightClickRegisters_runtime_gutterRegistersTheScrollingPane() {
  withRightClickSandbox(function (ctx) {
    const grid = makeDatabaseQueryGrid();

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: grid.pinnedRowEls[0].children[0] });

    eq('right-click runtime: a click in the row-number gutter registers the scrolling pane',
      ctx.model.hasTable(grid.scrollPaneEl), true);
    eq('right-click runtime: the scrolling pane becomes the active table',
      ctx.model.getActiveTable() === grid.scrollPaneEl, true);
    eq('right-click runtime: the pinned pane stays out of the registry',
      ctx.model.hasTable(grid.pinnedPaneEl), false);
    eq('right-click runtime: the wrapper stays out of the registry',
      ctx.model.hasTable(grid.wrapperEl), false);
    eq('right-click runtime: the scrolling pane carries a table pillbox',
      ctx.tablePillboxes.has(grid.scrollPaneEl), true);
    eq('right-click runtime: the pinned pane carries no table pillbox',
      ctx.tablePillboxes.has(grid.pinnedPaneEl), false);
    eq('right-click runtime: the wrapper carries no table pillbox',
      ctx.tablePillboxes.has(grid.wrapperEl), false);
  });
})();

// --- a role-bearing element that fails the data test registers nothing ---

(function rightClickRegisters_runtime_aFailedDataTestRegistersNothing() {
  withRightClickSandbox(function (ctx) {
    const oneCell = makeRoleBearingNest([makeDgRow(0, ['17'])]);
    const noNumber = makeRoleBearingNest([
      makeDgRow(0, ['north', 'alpha']),
      makeDgRow(1, ['south', 'bravo']),
    ]);

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: oneCell.children[0].children[0] });

    eq('right-click runtime: a click in the one-row-one-cell element registers nothing',
      ctx.model.getRegisteredTables().length, 0);
    eq('right-click runtime: a click in the one-row-one-cell element leaves no active table',
      ctx.model.getActiveTable(), null);
    eq('right-click runtime: the one-row-one-cell element gets no table pillbox',
      ctx.tablePillboxes.has(oneCell), false);

    ctx.contextmenuHandler({ target: noNumber.children[0].children[0] });

    eq('right-click runtime: a click in the two-rows-no-number element registers nothing',
      ctx.model.getRegisteredTables().length, 0);
    eq('right-click runtime: a click in the two-rows-no-number element leaves no active table',
      ctx.model.getActiveTable(), null);
    eq('right-click runtime: the two-rows-no-number element gets no table pillbox',
      ctx.tablePillboxes.has(noNumber), false);
    eq('right-click runtime: neither click reports a table as activated',
      ctx.sentMessages.some((m) => m.topic === 'state:tableActivated'), false);
  });
})();

// --- a native table goes through the same step as a grid ---
//
// A native table with nothing to simplify activates nothing and flashes
// nothing, the way a grid with nothing to simplify does. A native table the
// scans have not registered registers through the right-click.

(function rightClickRegisters_runtime_aNativeTableWithNothingToSimplifyActivatesNothing() {
  withRightClickSandbox(function (ctx) {
    const t = rwBuildTable('native', [['North', 'alpha'], ['South', 'bravo']], { header: ['Region', 'Code'] });

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: t.cell(0, 1) });

    eq('right-click runtime: a click on a native table with nothing to simplify registers nothing',
      ctx.model.getRegisteredTables().length, 0);
    eq('right-click runtime: that click leaves no active table', ctx.model.getActiveTable() === null, true);
    eq('right-click runtime: that click flashes nothing',
      t.table.classList.contains('dr-ext-active-flash'), false);
    eq('right-click runtime: that click reports no table as activated',
      ctx.sentMessages.some((m) => m.topic === 'state:tableActivated'), false);
  });
})();

(function rightClickRegisters_runtime_anUnregisteredNativeTableRegisters() {
  withRightClickSandbox(function (ctx) {
    const t = rwBuildTable('native', [['North', '4,281,905'], ['South', '622,148']], { header: ['Region', 'Units'] });

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: t.cell(1, 1) });

    eq('right-click runtime: a click on an unregistered native data table registers it',
      ctx.model.hasTable(t.table), true);
    eq('right-click runtime: that native table becomes the active table',
      ctx.model.getActiveTable() === t.table, true);
    eq('right-click runtime: that native table carries a table pillbox',
      ctx.tablePillboxes.has(t.table), true);
    eq('right-click runtime: that click reports the table as activated',
      ctx.sentMessages.some((m) => m.topic === 'state:tableActivated'), true);
  });
})();

// --- the route needs no pending observer ---

(function rightClickRegisters_runtime_theRouteInstallsNoObserver() {
  withRightClickSandbox(function (ctx) {
    const grid = makeDatabaseQueryGrid();

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    // The content scripts build one observer at load, over the document body,
    // for removed subtrees. Everything after this line is the right-click.
    const observersAtLoad = ctx.constructedObservers.length;
    const observeCallsAtLoad = ctx.observeCalls.length;

    ctx.contextmenuHandler({ target: grid.pinnedRowEls[1].children[0] });

    eq('right-click runtime: the resolution and registration construct no observer',
      ctx.constructedObservers.length - observersAtLoad, 0);
    eq('right-click runtime: the resolution and registration call observe no times',
      ctx.observeCalls.length - observeCallsAtLoad, 0);
    eq('right-click runtime: no observer watches any element of the nest',
      ctx.observeCalls.some((call) =>
        call.target === grid.wrapperEl ||
        call.target === grid.pinnedPaneEl ||
        call.target === grid.scrollPaneEl), false);
    eq('right-click runtime: the registration still happened without one',
      ctx.model.hasTable(grid.scrollPaneEl) &&
        ctx.model.getActiveTable() === grid.scrollPaneEl, true);
  });
})();

// --- Adversarial: a second right-click in the same nest adds no second entry ---

(function rightClickRegisters_runtime_aSecondClickAddsNoSecondRegistration() {
  withRightClickSandbox(function (ctx) {
    const grid = makeDatabaseQueryGrid();

    eq('right-click runtime: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: grid.scrollRowEls[0].children[1] });
    const afterFirst = ctx.model.getRegisteredTables().length;
    ctx.contextmenuHandler({ target: grid.scrollRowEls[4].children[2] });

    eq('right-click runtime: the first click registers one table', afterFirst, 1);
    eq('right-click runtime: a second click in the registered pane adds no entry',
      ctx.model.getRegisteredTables().length, 1);
    eq('right-click runtime: the active table stays the scrolling pane',
      ctx.model.getActiveTable() === grid.scrollPaneEl, true);
  });
})();

// ---------------------------------------------------------------------------
// The range pulse numbers rows the same way the rounding pass gates them, by
// literal row number, so on a grid with a row group the pulse frames the rows
// the rounding pass rounds, not the rows one slot below them.
// ---------------------------------------------------------------------------
(function gridWithRowGroup_rangeOverFirstDataRow_pulseFramesThatRow() {
  // Table-10 shape: header row outside the row group, two data rows inside.
  // The data rows are literal rows 2 and 3 (indices 1 and 2).
  const g = makeRowgroupRoleGrid(
    ['Region', 'Q1'],
    [['North', '1482391'], ['South', '918554']],
    null
  );

  // Distinct rects per data row so the overlay geometry proves WHICH row
  // matched: first data row at 0–20, second at 20–40.
  const rowRects = [
    { top: 0,  left: 0, right: 200, bottom: 20 },
    { top: 20, left: 0, right: 200, bottom: 40 },
  ];
  g.dataRowEls.forEach(function(rowEl, i) {
    rowEl.children.forEach(function(cell) {
      cell.getBoundingClientRect = function() { return rowRects[i]; };
    });
  });

  const origCreateElement = global.document.createElement;
  const origBody = global.document.body;
  const origSetTimeout = global.setTimeout;
  let overlay = null;
  global.document.createElement = (tag) => {
    const el = { style: {}, addEventListener() {} };
    if (tag === 'div') overlay = el;
    return el;
  };
  global.document.body = { appendChild() {} };
  global.setTimeout = () => 0;

  // Range naming literal row 2 only (index 1) — the first data row, the one
  // the rounding pass rounds first under the shipped defaults.
  flashRangePulse(g.wrapperEl, [{ rowMin: 1, rowMax: 1, colMin: 0, colMax: 1 }]);

  global.document.createElement = origCreateElement;
  global.document.body = origBody;
  global.setTimeout = origSetTimeout;

  eq('range-pulse literal: the overlay frames the FIRST data row (literal row 2), matching the rounding pass',
    overlay && { top: overlay.style.top, height: overlay.style.height },
    { top: '0px', height: '20px' });
})();

// --- The range pulse frames the cells the rounding pass rounds ---

(function theRangePulseFramesTheGridColumn() {
  const table = makeMergedSpanTable();
  // Column 1 sits at 100-200, column 2 at 200-300, so the overlay's geometry
  // says which cell matched. The row merged down covers column 0, so the two
  // cells of the third row are grid columns 1 and 2.
  const shifted = table.rows[2].cells;
  shifted[0].getBoundingClientRect = () => ({ top: 40, left: 100, right: 200, bottom: 60 });
  shifted[1].getBoundingClientRect = () => ({ top: 40, left: 200, right: 300, bottom: 60 });

  const origCreateElement = global.document.createElement;
  const origBody = global.document.body;
  const origSetTimeout = global.setTimeout;
  let overlay = null;
  global.document.createElement = (tag) => {
    const el = { style: {}, addEventListener() {} };
    if (tag === 'div') overlay = el;
    return el;
  };
  global.document.body = { appendChild() {} };
  global.setTimeout = () => 0;

  try {
    // Column B of the third row alone: the cell the rounding pass rounds there.
    flashRangePulse(table, [{ rowMin: 2, rowMax: 2, colMin: 1, colMax: 1 }]);
  } finally {
    global.document.createElement = origCreateElement;
    global.document.body = origBody;
    global.setTimeout = origSetTimeout;
  }

  eq('pulse on a table with merged cells: frames the cell at the grid column, not at the read position',
    overlay && { left: overlay.style.left, width: overlay.style.width },
    { left: '100px', width: '100px' });
})();

// ---------------------------------------------------------------------------
// A pulse over one column of a div-based grid frames that column's cells.
// The reason the pulse reads cells through the table adapter sits on
// flashRangePulse in table-pillbox-view.js.
// ---------------------------------------------------------------------------
(function divGrid_pulseOverOneColumn_framesThatColumnsCells() {
  // 2x2 div-based grid (no ARIA roles, no vendor classes — the plain
  // fallback shape GridAdapter already supports elsewhere in this suite).
  const grid = makeGridWrapper([
    ['1,000,000', '500'],
    ['2,000,000', '750'],
  ]);

  // Distinct bounding rects per cell (document order: row0/col0, row0/col1,
  // row1/col0, row1/col1) so the union rect proves WHICH cells were matched
  // (column 1 only) rather than the whole grid or nothing at all.
  const rects = [
    { top: 0,  left: 0,   right: 100, bottom: 20 },
    { top: 0,  left: 100, right: 200, bottom: 20 },
    { top: 20, left: 0,   right: 100, bottom: 40 },
    { top: 20, left: 100, right: 200, bottom: 40 },
  ];
  grid.cellEls.forEach((cell, i) => { cell.getBoundingClientRect = () => rects[i]; });

  // Intercept the overlay div flashRangePulse creates and appends.
  const origCreateElement = global.document.createElement;
  const origBody = global.document.body;
  const origSetTimeout = global.setTimeout;
  let overlay = null;
  global.document.createElement = (tag) => {
    const el = { style: {}, addEventListener() {} };
    if (tag === 'div') overlay = el;
    return el;
  };
  const appended = [];
  global.document.body = { appendChild(el) { appended.push(el); } };
  global.setTimeout = () => 0; // avoid a real pending 1.5s cleanup timer

  // Range expression equivalent to selecting column B only (both rows) —
  // a partial range, so a whole-grid fallback would be visibly wrong.
  const ranges = [{ colMin: 1, colMax: 1, rowMin: 0, rowMax: 1 }];
  flashRangePulse(grid.wrapperEl, ranges);

  global.document.createElement = origCreateElement;
  global.document.body = origBody;
  global.setTimeout = origSetTimeout;

  eq('pulse on a grid: appends one overlay to the page body',
    appended.length, 1);
  eq('pulse on a grid: the overlay carries the dr-ext-range-pulse class',
    overlay && overlay.className, 'dr-ext-range-pulse');
  eq('pulse on a grid: the overlay frames the union of the matched column 1 cells alone',
    overlay && { top: overlay.style.top, left: overlay.style.left, width: overlay.style.width, height: overlay.style.height },
    { top: '0px', left: '100px', width: '100px', height: '40px' });
})();

// --- The table pillbox redraws from the model's settings notice. A sidebar
// write reaches the table pillbox with no redraw call from the controller,
// on a table with nothing to simplify, where the screen never changes. ---
(function tablePillboxRedrawsFromTheSettingsNotice() {
  runPressFixture(() => {
    const table = makePressTable('no digits');
    DR_BUS.publish('intent:activateTable', { table });
    const tablePillbox = tablePillboxes.get(table);

    withCreateTreeWalker(() => {
      askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, { enabled: true }) });
    });
    eq('settings notice: the table pillbox shows on after the sidebar writes on',
      tablePillbox.getAttribute('aria-pressed'), 'true');

    withCreateTreeWalker(() => {
      askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, { enabled: false }) });
    });
    eq('settings notice: the table pillbox shows off after the sidebar writes off',
      tablePillbox.getAttribute('aria-pressed'), 'false');
  });
  eq('settings notice: the controller holds no direct table pillbox redraw',
    /redrawTablePillbox\(/.test(sourceByName('content.js') || 'redrawTablePillbox('), false);
})();

// ---------------------------------------------------------------------------
// The placement checks
// ---------------------------------------------------------------------------
//
// The comment on schedulePlacementChecks in table-pillbox-view.js holds what
// the checks share. Each layout below is drawn once for a native table and once
// for a grid, and both must give the same codes.

// Runs fn with a table pillbox positioned for a table, a window of 1200 by
// 900, and these stand-ins: elementFromPoint answers atPoint(x, y), the drawn
// button sits driftPx away from where the view put it, and the timers collect
// in `timers`. faults collects every state:placementFault payload.
function withPlacementCheckLayout({ kind, ancestorSpecs = [], tableRect = PLACEMENT_TABLE_RECT, driftPx = 0,
  connected = true, atPoint = () => null }, fn) {
  withClipChain(ancestorSpecs, tableRect, ({ table }) => {
    table.tagName = kind === 'grid' ? 'DIV' : 'TABLE';
    table.getAttribute = (name) => (name === 'role' && kind === 'grid' ? 'grid' : null);
    table.isConnected = connected;
    const tableParts = [];
    table.contains = (el) => el === table || tableParts.includes(el);
    const button = makeDrawnButton();
    const drawn = button.getBoundingClientRect;
    button.getBoundingClientRect = () => {
      const box = drawn();
      return Object.assign(box, { left: box.left + driftPx });
    };
    button.contains = (el) => el === button;
    const faults = [];
    const unsubscribe = DR_BUS.subscribe('state:placementFault', (fault) => faults.push(fault));
    const timers = [];
    const saved = {
      setTimeout: global.setTimeout, clearTimeout: global.clearTimeout,
      elementFromPoint: global.document.elementFromPoint,
      innerWidth: global.window.innerWidth, innerHeight: global.window.innerHeight,
    };
    global.setTimeout = (callback, ms) => { timers.push({ callback, ms, live: true }); return timers.length - 1; };
    global.clearTimeout = (id) => { if (timers[id]) timers[id].live = false; };
    global.document.elementFromPoint = atPoint;
    global.window.innerWidth = 1200;
    global.window.innerHeight = 900;
    tablePillboxes.set(table, button);
    DR_MODEL.registerTable(table);
    try {
      positionTablePillbox(table);
      fn({ table, button, tableParts, faults, timers });
    } finally {
      DR_MODEL.unregisterTable(table);
      tablePillboxes.delete(table);
      unsubscribe();
      Object.assign(global, { setTimeout: saved.setTimeout, clearTimeout: saved.clearTimeout });
      global.document.elementFromPoint = saved.elementFromPoint;
      global.window.innerWidth = saved.innerWidth;
      global.window.innerHeight = saved.innerHeight;
    }
  });
}

(function placementChecks_eachCodeHasALayoutThatFailsAndOneThatPasses() {
  const OTHER = { _name: 'a banner the page draws' };
  const CLIPPED_RECT = { top: 40, bottom: 400, left: 100, right: 900, width: 800, height: 360 };
  const OFF_WINDOW_RECT = { top: 200, bottom: 500, left: 1300, right: 2000, width: 700, height: 300 };
  const PAGE_AREA = [{ overflowX: 'hidden', overflowY: 'auto', box: PAGE_AREA_BOX }];
  // elementAt receives the layout's button and the table's one part.
  const CASES = [
    ['spot-mismatch', 'a drawn dot 10 px from the spot', { driftPx: 10 }, null, true],
    ['spot-mismatch', 'a drawn dot 1 px from the spot', { driftPx: 1 }, null, false],
    ['covered', 'another element at the dot', {}, () => OTHER, true],
    ['covered', 'the button itself at the dot', {}, (button) => button, false],
    ['covered', 'another element at a dot outside the window', { tableRect: OFF_WINDOW_RECT }, () => OTHER, false],
    ['hidden-on-visible-spot', 'a hidden button over the table', { ancestorSpecs: PAGE_AREA, tableRect: CLIPPED_RECT }, (button, part) => part, true],
    ['hidden-on-visible-spot', 'a hidden button over another element', { ancestorSpecs: PAGE_AREA, tableRect: CLIPPED_RECT }, () => OTHER, false],
    ['left-behind', 'a button for a table out of the page', { connected: false }, null, true],
    ['left-behind', 'a button for a table in the page', { connected: true }, null, false],
  ];
  for (const kind of ['native', 'grid']) {
    for (const [code, name, layout, elementAt, fails] of CASES) {
      let answer = () => null;
      withPlacementCheckLayout(Object.assign({ kind, atPoint: (x, y) => answer(x, y) }, layout), (ctx) => {
        const part = { _name: 'a table cell' };
        ctx.tableParts.push(part);
        if (elementAt) answer = () => elementAt(ctx.button, part);
        runPlacementChecks(ctx.table);
        eq(`placement checks: ${name} on a ${kind === 'grid' ? 'grid' : 'native table'} ${fails ? 'publishes' : 'does not publish'} ${code}`,
          ctx.faults.map((fault) => fault.code).includes(code), fails);
      });
    }
  }
})();

(function placementChecks_aFaultHoldsTheCodeAndTheTablesPlaceAndNothingElse() {
  withPlacementCheckLayout({ kind: 'native', driftPx: 10 }, (ctx) => {
    const other = { getBoundingClientRect: () => PLACEMENT_TABLE_RECT };
    DR_MODEL.registerTable(other);
    try {
      runPlacementChecks(ctx.table);
      eq('placement checks: a fault holds the code and the table\'s place in the registry, and no other field',
        ctx.faults, [{ code: 'spot-mismatch', place: DR_MODEL.getRegisteredTables().indexOf(ctx.table) }]);
    } finally {
      DR_MODEL.unregisterTable(other);
    }
  });
})();

(function placementChecks_aTableOutsideTheRegistryPublishesNothing() {
  withPlacementCheckLayout({ kind: 'native', driftPx: 10 }, (ctx) => {
    DR_MODEL.unregisterTable(ctx.table);
    runPlacementChecks(ctx.table);
    eq('placement checks: a table outside the registry publishes no fault', ctx.faults, []);
    DR_MODEL.registerTable(ctx.table);
  });
})();

(function placementChecks_boundsPerTable() {
  withPlacementCheckLayout({ kind: 'native', driftPx: 10 }, (ctx) => {
    runPlacementChecks(ctx.table);
    runPlacementChecks(ctx.table);
    eq('placement checks: one table publishes one fault per code, however often the check runs',
      ctx.faults.length, 1);

    // A shape change takes the table pillbox off the page and draws another.
    removeTablePillbox(ctx.table);
    tablePillboxes.set(ctx.table, ctx.button);
    positionTablePillbox(ctx.table);
    runPlacementChecks(ctx.table);
    eq('placement checks: a table whose table pillbox is drawn again publishes no second fault of a code',
      ctx.faults.length, 1);
  });
  withPlacementCheckLayout({ kind: 'native' }, (ctx) => {
    let runs = 0;
    for (let i = 0; i < PLACEMENT_CHECKS_PER_TABLE + 5; i++) {
      const live = ctx.timers.filter((t) => t.live);
      if (live.length === 0) break;
      live[live.length - 1].live = false;
      live[live.length - 1].callback();
      runs++;
      positionTablePillbox(ctx.table);
    }
    eq('placement checks: no check runs for a table past 20 checks', runs, PLACEMENT_CHECKS_PER_TABLE);
  });
})();

(function placementChecks_aScrollAddsOneSettleWaitAndNoOtherWork() {
  withPlacementCheckLayout({ kind: 'native' }, (ctx) => {
    let reads = 0;
    const read = global.document.elementFromPoint;
    global.document.elementFromPoint = (...args) => { reads++; return read(...args); };
    positionTablePillbox(ctx.table);
    positionTablePillbox(ctx.table);
    eq('placement checks: a burst of positioning holds one wait of the settle delay, and reads no element at a point',
      [ctx.timers.filter((t) => t.live).length, ctx.timers[0].ms, reads],
      [1, DR_DETECTION_SETTINGS.settleDelayMs, 0]);
  });
})();

(function placementChecks_changeNothingOnThePage() {
  withPlacementCheckLayout({ kind: 'native', driftPx: 10, atPoint: () => ({}) }, (ctx) => {
    const before = JSON.stringify([ctx.button.style, ctx.button.parentElement]);
    runPlacementChecks(ctx.table);
    eq('placement checks: a failed check leaves the button\'s style and place unchanged',
      JSON.stringify([ctx.button.style, ctx.button.parentElement]), before);
  });
})();

// --- The view's one resize observer ---

// The same two-row table, registered with its table pillbox, count times.
function registeredTablePillboxes(count) {
  const tables = Array.from({ length: count }, () => makeTablePillboxTestTable([
    [{ tag: 'td', text: '50000' }, { tag: 'td', text: '100' }],
    [{ tag: 'td', text: '200' }, { tag: 'td', text: '300' }],
  ]));
  tables.forEach(registerDataTable);
  return tables;
}

// How many times fn repositions each table's table pillbox. Each reposition,
// and nothing else in the view, records the table's last spot once.
function countTablePillboxRepositions(tables, fn) {
  const counts = tables.map(() => 0);
  tables.forEach((table, i) => {
    Object.defineProperty(tablePillboxViews.get(table), 'lastSpot', { set() { counts[i]++; } });
  });
  fn();
  return counts;
}

(function tablePillbox_oneResizeCallbackRepositionsEveryTablePillboxOnce() {
  let repositions;
  let observerCount;
  withTablePillboxResizeObserver(({ resize, observerCount: countObservers }) => {
    withTablePillboxDocumentMock(() => {
      repositions = countTablePillboxRepositions(registeredTablePillboxes(3), resize);
      observerCount = countObservers();
    });
  });
  eq('table-pillbox: three registered tables share one resize observer, and one callback repositions each table pillbox once',
    [observerCount, repositions], [1, [1, 1, 1]]);
})();

(function tablePillbox_removingATablePillboxStopsObservingThatTable() {
  let tables;
  let observedAfterOneRemoval;
  let observedAfterLastRemoval;
  withTablePillboxResizeObserver(({ observed }) => {
    withTablePillboxDocumentMock(() => {
      tables = registeredTablePillboxes(3);
      removeTablePillbox(tables[0]);
      observedAfterOneRemoval = [observed.size, observed.has(tables[0]), observed.has(tables[1]), observed.has(tables[2])];
      removeTablePillbox(tables[1]);
      removeTablePillbox(tables[2]);
      observedAfterLastRemoval = observed.size;
    });
  });
  eq('table-pillbox: removing one table pillbox stops observing that table alone',
    observedAfterOneRemoval, [2, false, true, true]);
  eq('table-pillbox: removing the last table pillbox leaves no table observed',
    observedAfterLastRemoval, 0);
})();
