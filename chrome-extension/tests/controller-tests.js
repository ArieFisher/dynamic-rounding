// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The controller and the application model it writes.

// ---------------------------------------------------------------------------
// Settings read from the application model, and one simplification path
// ---------------------------------------------------------------------------

(function settingsFromTheModelAndOneSimplificationPath() {
  const contentSrc = sourceByName('content.js');
  if (contentSrc === null) {
    eq('settings source: source file content.js present in manifest', false, true);
    return;
  }

  // --- Settings live in DR_MODEL (content-script context), so content.js
  // applies from its own model, and the sidebar asks content.js for the
  // current value. ---

  eq('settings source: the apply reads the table\'s own settings',
    /function applyTableSettings\(table\)\s*\{\s*const opts = DR_MODEL\.getTableSettings\(table\)/.test(contentSrc),
    true);

  eq('settings source: content.js answers request:activeTable with the active table\'s settings',
    /respond\('request:activeTable'[\s\S]{0,400}const active = current && revalidateTableShape\(current\)\.table;\s*const settings = DR_MODEL\.getTableSettings\(active\)/.test(contentSrc), true);

  // --- Unified rounding path ---

  // Both kinds record one shape through the registry port, with no markup
  // copy.
  eq('registry: every cell\'s originals are recorded via DR_MODEL.setTableOriginal, through the registry port',
    /set\(cellEl, record\)\s*\{\s*DR_MODEL\.setTableOriginal\(table, cellEl, record\);/.test(contentSrc) &&
      !/html:\s*cell\.innerHTML/.test(contentSrc), true);

  eq('registry: the table settings are recorded via DR_MODEL.setTableSettings, in the controller\'s one write',
    /function writeTableSettings\([\s\S]{0,400}DR_MODEL\.setTableSettings\(table,/.test(contentSrc), true);
  eq('registry: the first simplification writes no table settings (issue #328)',
    /function roundTable\([\s\S]{0,300}setTableSettings/.test(contentSrc), false);

  eq('unified: an apply simplifies the table again rather than replaying a cached value',
    /function applyTableSettings[\s\S]{0,600}roundTable\(/.test(contentSrc), true);

  // --- Display simplification: "35.0" → "35" when value unchanged but format would ---

  withCreateTreeWalker(function() {
    // Row contains a large number to anchor max_mag=3 so 35 does not get rounded
    // away from itself (35 with offset -0.5 → 35), AND a "35.0" cell that should
    // be re-formatted to "35".
    const table = makeMockTable([[
      { tag: 'td', text: '7984' },
      { tag: 'td', text: '35.0' },
    ]]);
    const opts = roundTableOpts();
    roundTable(table, opts);
    const cell = table.rows[0].cells[1];
    eq('simplify: "35.0" cell marked as rounded',
      cell.classList.contains('dr-ext-rounded'), true);
    eq('simplify: "35.0" cell text rewritten to "35"',
      cell.innerText, '35');
  });

  // Negative: a cell whose format already matches (e.g. "35" with same opts)
  // should NOT be marked as rounded.
  withCreateTreeWalker(function() {
    const table = makeMockTable([[
      { tag: 'td', text: '7984' },
      { tag: 'td', text: '35' },
    ]]);
    const opts = roundTableOpts();
    roundTable(table, opts);
    const cell = table.rows[0].cells[1];
    eq('simplify: cell with no format or value change stays unmarked',
      cell.classList.contains('dr-ext-rounded'), false);
  });
})();

// ---------------------------------------------------------------------------
// Sync on switch: a switch with the sidebar open applies the
// clicked table's own settings in the model — the sidebar then
// mirrors them, and the table matches what the sidebar shows. Two cells: a
// non-default offset reaches the new table's rounding pass, and a table
// holding enabled:false still simplifies on a press, which reads the screen.
// ---------------------------------------------------------------------------

(function issue251_switchAppliesModelToNewTable() {
  const tableA = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableA._cells.forEach(c => { c.querySelectorAll = () => []; });
  // The value that must visibly round under offsetTop -2 sits in the SECOND
  // column: the shipped defaults leave the first column alone, and 286 at
  // offset -2 rounds to itself, so a first-column 8,584,629 would let a
  // defaults-run pass hide.
  const tableB = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '286' }, { tag: 'td', text: '8,584,629' }],
  ]);
  tableB._cells.forEach(c => { c.querySelectorAll = () => []; });
  DR_MODEL.setTableSettings(tableB, { offsetTop: -2, offsetOther: -2 }, 'page');

  const origSendMessage = global.chrome.runtime.sendMessage;
  global.chrome.runtime.sendMessage = () => {};

  activeTable = tableA;

  const buttonB = createTablePillboxWithSpies(tableB);
  fireMouseClick(buttonB);

  const rounded = tableB._cells.some(c => c.classList.contains('dr-ext-rounded'));
  const roundedText = tableB._cells[3].innerText;

  global.chrome.runtime.sendMessage = origSendMessage;
  activeTable = null;

  eq('sync-on-switch: the clicked table is rounded (its settings hold enabled on)',
    rounded, true);
  eq('sync-on-switch: the rounding pass ran with the table\'s offset, not the shipped default',
    roundedText, '8,580,000');
})();

(function issue251_switchRespectsModelEnabledOff() {
  const tableA = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableA._cells.forEach(c => { c.querySelectorAll = () => []; });
  // Values that visibly change under the shipped default offset (see the
  // wire-message test's note: 1,000,000-style values round to themselves
  // and would let a wrongly-run rounding pass hide).
  const tableB = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
    [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
  ]);
  tableB._cells.forEach(c => { c.querySelectorAll = () => []; });
  DR_MODEL.setTableSettings(tableB, { enabled: false }, 'page');

  const origSendMessage = global.chrome.runtime.sendMessage;
  global.chrome.runtime.sendMessage = () => {};

  activeTable = tableA;

  const buttonB = createTablePillboxWithSpies(tableB);
  fireMouseClick(buttonB);

  const rounded = tableB._cells.some(c => c.classList.contains('dr-ext-rounded'));

  global.chrome.runtime.sendMessage = origSendMessage;
  activeTable = null;

  eq('press on a different table simplifies it even where its settings stand at off (part one: the flip reads the screen)',
    rounded, true);
})();
// ---------------------------------------------------------------------------
// The application model (app/model.js, DR_MODEL)
// and the typed event bus (app/bus.js, DR_BUS): the topic list, an intent
// publish that sets the active table, the active table surviving a sidebar
// reconnect, and no file writing the model's fields.
// ---------------------------------------------------------------------------
(function applicationModelAndBus() {
  const modelSrc = sourceByName('app/model.js');
  if (modelSrc === null) {
    eq('application model and bus: app/model.js is present in the manifest', false, true);
    return;
  }

  // --- (a) discipline: DR_BUS.TOPICS enumerates every topic with a family,
  // and no topic falls outside the three families. ---
  const KNOWN_FAMILIES = ['intent', 'state-change', 'request'];
  const topics = DR_BUS.TOPICS;
  const topicNames = Object.keys(topics);
  eq('DR_BUS.TOPICS: at least one topic is registered',
    topicNames.length > 0, true);
  eq('DR_BUS.TOPICS: every topic belongs to one of the three known families',
    topicNames.every((t) => KNOWN_FAMILIES.includes(topics[t].family)), true);
  eq('DR_BUS.TOPICS: enumerates exactly the expected topics',
    topicNames.slice().sort(),
    ['intent:activateTable', 'intent:toggleTable',
     // The model's error state, published to the toast view in the same context.
     'state:errorRecorded',
     // The sidebar's two requests to the tab's content script, and its two
     // to the service worker.
     'request:applySettings', 'request:activeTable',
     'request:submitsOn', 'request:submitCapture',
     // The service worker's two: a click on the menu toggle or the menu
     // toggle with sidebar, and the pull of a capture, answered by
     // the tab's content script.
     'intent:menuClicked', 'request:capture',
     // The content script's seven state-change topics for the sidebar, the
     // settings notice and the lens metrics notice among them, and its
     // placement fault for the service worker.
     'state:placementFault',
     'state:settingsChanged', 'state:lensMetricsChanged',
     'state:tableActivated', 'state:tableSwitched',
     'state:rangeError', 'state:rangeOk',
     'state:activeTableDiscarded'].sort());

  // Cross-context topics, each with the family and route the topic list states.
  // A route is the one fact that determines which contexts a publish reaches,
  // so a wrong one here delivers to the wrong audience in silence.
  const WORKER_TOPICS = {
    'intent:menuClicked': ['intent', 'tab'],
    'request:capture': ['request', 'tab'],
    'request:submitsOn': ['request', 'extension-pages'],
    'request:submitCapture': ['request', 'extension-pages'],
    // The content script's seven state-change topics for the sidebar. Every
    // one broadcasts: the content script holds no tabs interface, and the
    // sidebar is an extension page.
    'state:settingsChanged': ['state-change', 'extension-pages'],
    'state:lensMetricsChanged': ['state-change', 'extension-pages'],
    'state:tableActivated': ['state-change', 'extension-pages'],
    'state:tableSwitched': ['state-change', 'extension-pages'],
    'state:rangeError': ['state-change', 'extension-pages'],
    'state:rangeOk': ['state-change', 'extension-pages'],
    'state:activeTableDiscarded': ['state-change', 'extension-pages'],
  };
  for (const name of Object.keys(WORKER_TOPICS)) {
    const [family, route] = WORKER_TOPICS[name];
    eq('DR_BUS.TOPICS: ' + name + ' is in the ' + family + ' family',
      topics[name] && topics[name].family, family);
    eq('DR_BUS.TOPICS: ' + name + ' carries the ' + route + ' route',
      topics[name] && topics[name].route, route);
  }
  eq('DR_BUS.TOPICS: intent:activateTable is in the intent family',
    topics['intent:activateTable'].family, 'intent');
  // The table pillbox view's click handler changes no table
  // itself — it publishes intent:toggleTable, and content.js (the sole
  // subscriber) determines what a committed toggle does.
  eq('DR_BUS.TOPICS: intent:toggleTable is in the intent family',
    topics['intent:toggleTable'].family, 'intent');
  // The sidebar's settings apply. The content script answers it, and the
  // sidebar reads whether anyone answered to determine bound versus unbound,
  // so it is a request.
  eq('DR_BUS.TOPICS: request:applySettings is in the request family',
    topics['request:applySettings'].family, 'request');
  eq('DR_BUS.TOPICS: request:applySettings routes to one tab\'s content script (cross-context: sidebar page -> content script)',
    topics['request:applySettings'].route, 'tab');

  // Publishing to an unregistered topic is rejected rather than silently
  // dropped, so the topic list always holds every topic in use.
  let unknownTopicThrew = null;
  try {
    DR_BUS.publish('not:a:real:topic', {});
  } catch (e) {
    unknownTopicThrew = e.message;
  }
  eq('DR_BUS.publish: an unregistered topic throws instead of publishing silently',
    typeof unknownTopicThrew, 'string');

  // --- (b) publishing the intent changes the model. ---
  const originalActive = DR_MODEL.getActiveTable();
  try {
    const fakeTable = { __fake: 'table-A' };
    DR_BUS.publish('intent:activateTable', { table: fakeTable });
    eq('intent:activateTable: publishing the intent updates DR_MODEL.getActiveTable()',
      DR_MODEL.getActiveTable(), fakeTable);
  } finally {
    DR_MODEL.setActiveTable(originalActive);
  }

  // --- (c) reconnect: closing and reopening the sidebar must pull the
  // model's current values, not depend on a state-change message the
  // sidebar could have missed while it was gone (the bus keeps no history). ---
  const savedActive = DR_MODEL.getActiveTable();
  try {
    const reconnectTable = { __fake: 'table-B' };
    DR_MODEL.setActiveTable(reconnectTable);

    // No message is replayed here on purpose — a reconnecting view pulls,
    // it does not listen for what it missed. What a reopen pulls is the
    // active table.
    eq('reconnect: the model exposes no reader for a sidebar-open value',
      typeof DR_MODEL.isSidebarOpen, 'undefined');
    eq('reconnect: the model exposes no writer for a sidebar-open value',
      typeof DR_MODEL.setSidebarOpen, 'undefined');
    eq('reconnect: activeTable survives for the reopening view to pull',
      DR_MODEL.getActiveTable(), reconnectTable);
  } finally {
    DR_MODEL.setActiveTable(savedActive);
  }

  // --- (d) the model's fields: neither content.js nor table-pillbox-view.js
  // assigns one of DR_MODEL's private field names, read from app/model.js. A
  // file's variables sit one level inside its function; anchoring on that
  // 2-space indent skips the locals of the functions inside it. ---
  const contentSrcForScan = sourceByName('content.js');
  const tablePillboxViewSrcForScan = sourceByName('table-pillbox-view.js');
  const fileVariableNames = (src) => {
    const names = [];
    const re = /^ {2}(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm;
    let match;
    while ((match = re.exec(src))) names.push(match[1]);
    return names;
  };
  const modelFieldNames = fileVariableNames(modelSrc);
  eq('static scan: app/model.js declares its seven private fields (sanity check on the scan itself)',
    modelFieldNames.slice().sort(),
    ['ACTIVE_TABLE_NOTICES', 'ERROR_ROW_LIMIT', 'errorCount', 'errorRows',
     'activeTable', 'activeLensMetrics', 'tableRegistry'].sort());
  const modelFieldWrites = modelFieldNames.filter((name) => {
    const assignRe = new RegExp('\\b' + name + '\\s*=[^=]');
    return assignRe.test(tablePillboxViewSrcForScan) || assignRe.test(contentSrcForScan);
  });
  eq("static scan: neither table-pillbox-view.js nor content.js assigns DR_MODEL's private field names directly",
    modelFieldWrites, []);
})();

// ---------------------------------------------------------------------------
// Settings survive a sidebar close and reopen — pulled from the model
// (request:activeTable), not reset to DR_DEFAULTS.
// The settings live on the active table, so the reopen's read
// answers that table's settings.
// ---------------------------------------------------------------------------
(function appModelSettings_settingsSurviveSidebarReconnect() {
  runPressFixture(() => {
    const table = makePressTable('12,345');
    DR_MODEL.setActiveTable(table);

    // The sidebar sets a custom value (an "open" session), then — simulated by
    // nothing happening in between — closes and reopens, pulling the model.
    const customSettings = {
      enabled: true, simplifyMixedCurrency: false,
      simplifyMixedPercent: true, simplifyFirstRow: false, simplifyFirstColumn: false,
      simplifyDates: true, simplifyTimes: false, dateGranularity: 'year', timeGranularity: 'hour',
      offsetTop: 0.25, offsetOther: -1.5, numTop: 1, rangeExpr: 'B2:E8',
    };
    let applyResponse = null;
    withCreateTreeWalker(() => {
      applyResponse = askContentScript({ topic: 'request:applySettings', settings: customSettings });
    });
    eq('reconnect: request:applySettings was acknowledged before the (simulated) close',
      applyResponse && applyResponse.ok, true);

    const getResponse = askContentScript({ topic: 'request:activeTable' });
    const pulled = (getResponse && getResponse.settings) || {};

    eq('reconnect: request:activeTable returns a settings object',
      !!(getResponse && getResponse.settings), true);
    eq('reconnect: offsetTop survives the close/reopen', pulled.offsetTop, 0.25);
    eq('reconnect: offsetOther survives the close/reopen', pulled.offsetOther, -1.5);
    eq('reconnect: rangeExpr survives the close/reopen', pulled.rangeExpr, 'B2:E8');
    eq('reconnect: a changed boolean flag survives the close/reopen', pulled.simplifyMixedCurrency, false);
  });
})();

// ---------------------------------------------------------------------------
// Settings live in DR_MODEL, one set per table: a table with none
// reads as the shipped defaults, setTableSettings writes the keys it is given
// over the stored settings (the defaults when none are stored), keeps every
// other key, and publishes the whole new value, and getTableSettings reads
// back a copy.
// ---------------------------------------------------------------------------
(function appModelSettings_storeTableSettings() {
  const table = { tagName: 'TABLE' };
  eq('DR_MODEL.getTableSettings: a table with no settings reads as the shipped defaults',
    DR_MODEL.getTableSettings(table), Object.assign({}, DR_DEFAULTS));

  let stateChangePayload = 'NOT_CALLED';
  const unsubscribe = DR_BUS.subscribe('state:settingsChanged', (payload) => {
    stateChangePayload = payload;
  });
  try {
    DR_MODEL.setTableSettings(table, { offsetTop: 0.25, rangeExpr: 'A1:C9' }, 'page');
  } finally {
    unsubscribe();
  }
  eq('DR_MODEL.setTableSettings: getTableSettings reflects the new value',
    DR_MODEL.getTableSettings(table).offsetTop, 0.25);
  eq('DR_MODEL.setTableSettings: the stored settings carry the shipped defaults for every key not written',
    DR_MODEL.getTableSettings(table).simplifyDates, DR_DEFAULTS.simplifyDates);
  eq('DR_MODEL.setTableSettings: the settings notice carries the whole stored settings, not only the written keys',
    stateChangePayload && stateChangePayload.settings,
    Object.assign({}, DR_DEFAULTS, { offsetTop: 0.25, rangeExpr: 'A1:C9' }));

  const read = DR_MODEL.getTableSettings(table);
  read.offsetTop = 999;
  eq('DR_MODEL.getTableSettings: mutating the settings it returns does not affect the application model',
    DR_MODEL.getTableSettings(table).offsetTop, 0.25);
  DR_MODEL.unregisterTable(table);
})();

(function appModelSettings_secondPartialWriteKeepsFirst() {
  const table = { tagName: 'TABLE' };
  DR_MODEL.setTableSettings(table, { offsetTop: 0.25 }, 'page');
  DR_MODEL.setTableSettings(table, { rangeExpr: 'A1:C9' }, 'page');
  eq('DR_MODEL.setTableSettings: a second partial write keeps the first write\'s key',
    DR_MODEL.getTableSettings(table).offsetTop, 0.25);
  eq('DR_MODEL.setTableSettings: a second partial write stores its own key',
    DR_MODEL.getTableSettings(table).rangeExpr, 'A1:C9');
  eq('DR_MODEL.setTableSettings: a key neither write holds keeps the shipped default',
    DR_MODEL.getTableSettings(table).simplifyDates, DR_DEFAULTS.simplifyDates);
  DR_MODEL.unregisterTable(table);
})();

// ---------------------------------------------------------------------------
// A published intent:toggleTable runs the press, end to end.
// ---------------------------------------------------------------------------
(function intentToggleTableRunsThePress() {
  // DR_DEFAULTS excludes row 0 (firstRow) and col 0 (firstColumn) — use a
  // 2x2 table so [row1, col1] is processed.
  const table = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'Label' }, { tag: 'td', text: 'Values' }],
    [{ tag: 'td', text: 'Row' },   { tag: 'td', text: '12,345' }],
  ]);
  injectTablePillboxEntry(table);

  // The press writes the table's settings. The active table is shared model
  // state, so this test saves and restores it rather than leaving it for
  // whatever runs next.
  const savedActive = DR_MODEL.getActiveTable();
  try {
    DR_MODEL.setTableSettings(table, { enabled: false }, 'page');
    DR_MODEL.setActiveTable(table);

    const wasRounded = showsSimplified(table);
    withCreateTreeWalker(function () {
      DR_BUS.publish('intent:toggleTable', { table });
    });
    const isNowRounded = showsSimplified(table);

    eq('toggle intent: publishing intent:toggleTable on a table that is off simplifies the table',
      !wasRounded && isNowRounded, true);

    // A second press takes it back off, through the same path and the same
    // intent.
    withCreateTreeWalker(function () {
      DR_BUS.publish('intent:toggleTable', { table });
    });
    eq('toggle intent: publishing intent:toggleTable again takes the table back to its original values',
      showsSimplified(table), false);
  } finally {
    DR_MODEL.setActiveTable(null);
    DR_MODEL.setActiveTable(savedActive);
  }
})();

// ---------------------------------------------------------------------------
// The messages a table pillbox click sends, in order, for a press on the
// active table and on a table that is not active, by mouse and by touch.
// table-pillbox-view.js sends mouse and keyboard clicks and touch second-taps
// through one else branch that calls
// `DR_BUS.publish('intent:toggleTable', { table })`, and content.js's
// intent:toggleTable subscriber runs the press. The rebind tests above check
// which table ends up active; these check the order and full contents of
// every message sent.
//
// The expected sequences below are literals, so they hold in a shallow
// checkout or CI runner.
// ---------------------------------------------------------------------------
(function tablePillboxClickSequences() {
  // Keyed by sameTable — mouse and touch second-tap produce the identical
  // sequence per cell, since both reach the same publish call. That
  // equality is itself part of what this case checks: see the per-mode
  // assertions below, which check mouse and touch against the same literal.
  //
  // A press reads nothing about the sidebar, so these two cells are the
  // whole matrix.
  const EXPECTED_SEQUENCES = {
    // A press on the ACTIVE table. The settings write comes first and lands
    // on the pressed table: the write's settings notice leads the sequence, carrying the flipped
    // enabled to the sidebar, and the apply that follows sends the range
    // status.
    'true': [
      { topic: 'state:settingsChanged', source: 'page',
        settings: Object.assign({}, DR_DEFAULTS, { enabled: true }) },
      { topic: 'state:rangeOk' },
    ],
    // A press on a table that is NOT the active one applies the pressed
    // table's own settings to it, whatever the sidebar is doing.
    //
    // state:tableSwitched leads, so the settings notice after it describes the
    // newly active table. No state:activeTableDiscarded: the press discards
    // no table.
    'false': [
      { topic: 'state:tableSwitched' },
      { topic: 'state:settingsChanged', source: 'page',
        settings: Object.assign({}, DR_DEFAULTS, { enabled: true }) },
      { topic: 'state:rangeOk' },
    ],
  };

  // sameTable=true reuses the SAME table object for both "which table is
  // active" and "which table gets pressed" — a press on the active table. sameTable=
  // false makes a different table active than the one pressed — the press
  // that moves the active table, which must publish the switch.
  function runTablePillboxClickFixture(mode, sameTable) {
    const clicked = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
      [{ tag: 'td', text: '8,584,629' }, { tag: 'td', text: '286' }],
    ]);
    clicked._cells.forEach(c => { c.querySelectorAll = () => []; });

    let selected = clicked;
    if (!sameTable) {
      selected = makeTablePillboxTestTable([
        [{ tag: 'td', text: 'H1' }, { tag: 'td', text: 'Col2' }],
        [{ tag: 'td', text: '1,000,000' }, { tag: 'td', text: '500' }],
      ]);
      selected._cells.forEach(c => { c.querySelectorAll = () => []; });
    }

    const sentMessages = [];
    const origSendMessage = global.chrome.runtime.sendMessage;
    global.chrome.runtime.sendMessage = (msg) => { sentMessages.push(msg); };

    activeTable = selected;

    const buttonEl = createTablePillboxWithSpies(clicked);
    if (mode === 'mouse') fireMouseClick(buttonEl);
    else fireTouchSecondTap(buttonEl);

    global.chrome.runtime.sendMessage = origSendMessage;
    activeTable = null;

    return sentMessages;
  }

  for (const sameTable of [true, false]) {
    const expected = EXPECTED_SEQUENCES[String(sameTable)];
    for (const mode of ['mouse', 'touch']) {
      const seq = runTablePillboxClickFixture(mode, sameTable);
      eq(`table pillbox click sequence (${mode}, sameTable=${sameTable}): sendMessage sequence matches the frozen literal`,
        seq, expected);
    }
  }
})();

// =============================================================================
// The registry of found tables, per-cell originals,
// and the simplified/original flag live in DR_MODEL.
// =============================================================================

// --- (a) One restore path: a native table and a grid restore through the
// same restoreTable() call. ---
(function registrySprint_oneRestorePathForBothKinds() {
  withCreateTreeWalker(function () {
    // Native table: header row (excluded) + one data row.
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Header' }],
      [{ tag: 'td', text: '8,584,629' }],
    ]);
    table._cells.forEach(c => { c.querySelectorAll = () => []; });
    roundTable(table, Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: false, simplifyFirstColumn: true }));
    const nativeCell = table._cells[1];
    eq('registry restore: native cell is rounded before restore',
      nativeCell.classList.contains('dr-ext-rounded'), true);

    restoreTable(table, false);
    eq('registry restore: a native cell holds its original HTML after the restore',
      nativeCell.innerHTML, '8,584,629');
    eq('registry restore: native cell no longer carries dr-ext-rounded',
      nativeCell.classList.contains('dr-ext-rounded'), false);
  });

  // Grid: the SAME restoreTable() function, dispatching internally on kind.
  const grid = makeE2EGridWrapper([['8584629', '286']]);
  roundTable(grid.wrapperEl, Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true, simplifyFirstColumn: true }));
  const gridCell = grid.cellEls[0];
  eq('registry restore: grid cell is rounded before restore',
    gridCell.classList.contains('dr-ext-rounded'), true);

  restoreTable(grid.wrapperEl, false);
  eq('registry restore: a grid cell\'s text node holds its original text after the restore',
    gridCell.childNodes[0].nodeValue, '8584629');
  eq('registry restore: grid cell no longer carries dr-ext-rounded',
    gridCell.classList.contains('dr-ext-rounded'), false);
})();

// --- (b) The re-apply observer works from model state: a simulated grid
// redraw re-applies rounding correctly with every page attribute this cell
// might have carried stripped away first. ---
(function registrySprint_reapplyFromModelStateOnly() {
  let ctx;
  try {
    ctx = setupVirtGrid([
      ['8584629', '100'],
      ['1234567', '200'],
    ]);
    const { grid, pendingTimers } = ctx;
    const cell0 = grid.cellEls[0];
    const roundedValue = cell0.childNodes[0].nodeValue;
    const originalValue = DR_MODEL.getTableOriginalText(grid.wrapperEl, cell0);

    // Strip every page attribute a pre-registry build would have relied on —
    // the re-apply must work from DR_MODEL alone.
    cell0.dataset = {};
    grid.wrapperEl.dataset = {};

    // Simulate a redraw reverting the sort (framework rewrites the text node
    // back to the original; node identity and the dr-ext-rounded class survive).
    cell0.childNodes[0].nodeValue = originalValue;

    const obs = ctx.capturedObserver;
    obs.trigger([{ type: 'characterData', target: cell0.childNodes[0] }]);
    flushTimers(pendingTimers);

    eq('registry reapply: cell re-rounded after redraw with no page attributes present',
      cell0.childNodes[0].nodeValue, roundedValue);
  } finally {
    if (ctx) {
      global.MutationObserver = ctx.origMO;
      global.setTimeout = ctx.origSetTimeout;
      global.clearTimeout = ctx.origClearTimeout;
    }
  }
})();

// --- (e) A full simplify → off → simplify cycle returns the cell to the
// exact original text and then to the exact same simplified text.
//
// Off resets, which clears the record, and the re-simplify reads the
// restored cell and writes a fresh record. The assertions read what the user
// sees. ---
(function registrySprint_originalsSurviveOffAndOnCycle() {
  withCreateTreeWalker(function () {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Header' }],
      [{ tag: 'td', text: '8,584,629' }],
    ]);
    table._cells.forEach(c => { c.querySelectorAll = () => []; });
    injectTablePillboxEntry(table);
    const opts = Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: false, simplifyFirstColumn: true });
    const cell = table._cells[1];
    // A simplification and a restore both write the text piece, and
    // withCreateTreeWalker's fake text piece passes the write to innerText and
    // textContent alone. Link innerHTML to the same value, so the mock cell
    // keeps all three in step, as a real <td> does.
    let _text = cell.innerHTML;
    Object.defineProperties(cell, {
      innerHTML: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
      innerText: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
      textContent: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
    });

    roundTable(table, opts);
    const roundedText = cell.textContent;
    eq('registry cycle: cell rounds away from the original text',
      roundedText !== '8,584,629', true);

    resetTable(table); // the press that turns simplification off
    eq('registry cycle: cell shows the exact original text after the off press',
      cell.textContent, '8,584,629');
    eq('registry cycle: showsSimplified is false while the original text shows',
      showsSimplified(table), false);
    eq('registry cycle: the off press clears the stored original',
      DR_MODEL.hasTableOriginal(table, cell), false);

    roundTable(table, opts); // the press that turns it back on
    eq('registry cycle: cell is simplified again after the on press',
      cell.textContent, roundedText);
    eq('registry cycle: showsSimplified is true again after the on press',
      showsSimplified(table), true);
    eq('registry cycle: the on press writes a fresh stored original from the restored text',
      DR_MODEL.getTableOriginalText(table, cell), '8,584,629');
  });
})();

// --- (f) The magnitude freeze: roundTable stores the max magnitude at the
// first simplification, and every later re-apply pass reads it (see the
// comment above runReapplyPass in content.js).
// offsetTop and offsetOther differ, so a change of band shows in the written
// text, not just in the stored number. ---
(function gridMaxMagnitudeHeldAfterLargerRowScrollsIn() {
  let ctx;
  try {
    const opts = { offsetTop: -1, offsetOther: 0, numTop: 1 };
    // The only row on the screen at the first simplification holds 555, of
    // magnitude 2.
    ctx = setupVirtGrid([['555']], opts);
    const { grid, pendingTimers } = ctx;
    const cell555 = grid.cellEls[0];

    eq('magnitude freeze: 555 rounds via offsetTop (max_mag=2, within numTop of itself)',
      cell555.childNodes[0].nodeValue, '560');
    eq('magnitude freeze: after the first simplification the max magnitude is 2',
      DR_MODEL.getTableMaxMagnitude(grid.wrapperEl), 2);

    // Simulate scroll bringing a magnitude-9 row into view alongside the
    // still-visible 555 row — appended to the wrapper's children, the
    // fallback _getRowEntries path this unmarked grid shape uses.
    const hugeCell = makeGridCellWithTextNode('5000000000');
    const hugeRow = makeElementNode('row', [hugeCell]);
    hugeRow.dataset = { row: '1' };
    hugeRow.children = [hugeCell];
    grid.wrapperEl.children.push(hugeRow);

    const obs = ctx.capturedObserver;
    obs.trigger([{ type: 'characterData', target: cell555.childNodes[0] }]);
    flushTimers(pendingTimers);

    // A max magnitude computed again from the magnitude-9 row would move 555
    // into the other band and round it to "600".
    eq('magnitude freeze: after a magnitude-9 row scrolls into view, 555 still shows "560"',
      cell555.childNodes[0].nodeValue, '560');
    eq('magnitude freeze: after the re-apply pass the max magnitude stays 2',
      DR_MODEL.getTableMaxMagnitude(grid.wrapperEl), 2);
  } finally {
    if (ctx) {
      global.MutationObserver = ctx.origMO;
      global.setTimeout = ctx.origSetTimeout;
      global.clearTimeout = ctx.origClearTimeout;
    }
  }
})();

// --- (f) continued: a toggle off and on computes the max magnitude again
// from the rows on the screen at the second press (see "magnitude freeze" in
// docs/vocabulary.md). ---
(function offAndOnComputesMaxMagnitudeFromRowsOnScreen() {
  let ctx;
  try {
    const opts = { offsetTop: -1, offsetOther: 0, numTop: 1 };
    ctx = setupVirtGrid([['555']], opts);
    const { grid } = ctx;
    const cell555 = grid.cellEls[0];

    eq('toggle round trip: before any toggle, 555 shows "560"',
      cell555.childNodes[0].nodeValue, '560');
    eq('toggle round trip: before any toggle the max magnitude is 2',
      DR_MODEL.getTableMaxMagnitude(grid.wrapperEl), 2);

    // A magnitude-9 row scrolls into view before the off press, so the on
    // press computes the max magnitude from both rows.
    const hugeCell = makeGridCellWithTextNode('5000000000');
    const hugeRow = makeElementNode('row', [hugeCell]);
    hugeRow.dataset = { row: '1' };
    hugeRow.children = [hugeCell];
    grid.wrapperEl.children.push(hugeRow);

    const applyOpts = Object.assign(
      {}, DR_DEFAULTS, { simplifyFirstRow: true, simplifyFirstColumn: true }, opts);

    DR_MODEL.setTableSettings(grid.wrapperEl, Object.assign({}, applyOpts, { enabled: false }), 'page');
    applyTableSettings(grid.wrapperEl);
    eq('round trip: the off press clears the display back to "555"',
      cell555.childNodes[0].nodeValue, '555');
    eq('round trip: after the off press the table holds no max magnitude',
      DR_MODEL.getTableMaxMagnitude(grid.wrapperEl), null);

    DR_MODEL.setTableSettings(grid.wrapperEl, Object.assign({}, applyOpts, { enabled: true }), 'page');
    applyTableSettings(grid.wrapperEl);
    eq('round trip: after the on press with a magnitude-9 row on the screen, the max magnitude is 9',
      DR_MODEL.getTableMaxMagnitude(grid.wrapperEl), 9);
    // With a max magnitude of 9, 555 sits 7 orders below it, past numTop (1),
    // so it rounds under offsetOther.
    eq('round trip: after the on press with a magnitude-9 row on the screen, 555 shows "600"',
      cell555.childNodes[0].nodeValue, '600');
  } finally {
    if (ctx) {
      global.MutationObserver = ctx.origMO;
      global.setTimeout = ctx.origSetTimeout;
      global.clearTimeout = ctx.origClearTimeout;
    }
  }
})();

// --- (g) settings notice sequence: showsSimplified (reading the cell
// markers) must report correctly to the sidebar across a full on -> off -> on
// cycle, not just a single toggle. The table pillbox test above pins one
// click; the guard matrix pins one intent:toggleTable dispatch. Neither
// exercises the 3-step cycle. ---
(function registrySprint_tableToggleStateAcrossOnOffOnCycle() {
  const savedActive = DR_MODEL.getActiveTable();
  const sent = [];
  const origSend = global.chrome.runtime.sendMessage;
  global.chrome.runtime.sendMessage = (msg) => { sent.push(msg); };

  try {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Label' }, { tag: 'td', text: 'Values' }],
      [{ tag: 'td', text: 'Row' },   { tag: 'td', text: '12,345' }],
    ]);
    injectTablePillboxEntry(table);
    DR_MODEL.setActiveTable(table);

    // Link the mock cell's three text properties, for the reason in
    // registrySprint_originalsSurviveOffAndOnCycle above.
    const dataCell = table._cells[3]; // row1/col1: 'Row' | '12,345'
    let _text = dataCell.innerHTML;
    Object.defineProperties(dataCell, {
      innerHTML: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
      innerText: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
      textContent: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
    });

    withCreateTreeWalker(function () {
      DR_BUS.publish('intent:toggleTable', { table }); // on
      DR_BUS.publish('intent:toggleTable', { table }); // off
      DR_BUS.publish('intent:toggleTable', { table }); // on
    });

    const toggleMsgs = sent.filter(m => m.topic === 'state:settingsChanged').map(m => m.settings);
    eq('toggle-state cycle: exactly one settings notice per dispatch (3 total)',
      toggleMsgs.length, 3);
    eq('toggle-state cycle: enabled sequence is true (on), false (off), true (on)',
      toggleMsgs.map(m => m.enabled), [true, false, true]);
    eq('toggle-state cycle: showsSimplified agrees with the last reported state',
      showsSimplified(table), true);
  } finally {
    global.chrome.runtime.sendMessage = origSend;
    DR_MODEL.setActiveTable(savedActive);
  }
})();

// --- (h) Registry, part 1: a table re-added after removal starts with an
// empty registry entry. No cell original, table settings, or frozen max
// magnitude from before the removal survives. The same element reference
// comes back, as a virtualized grid recycling a detached node does. ---
(function registrySprint_reregisterAfterUnregisterGetsFreshEntry() {
  const table = { tagName: 'TABLE' }; // identity is all that matters here
  const cell = { tagName: 'TD' };

  DR_MODEL.registerTable(table);
  DR_MODEL.setTableOriginal(table, cell, { value: '8,584,629', pieces: [{ text: '8,584,629', written: '8,584,629' }] });
  DR_MODEL.setTableSettings(table, { offsetTop: -1 }, 'page');
  DR_MODEL.setTableMaxMagnitude(table, 7);

  eq('re-register: a registered table holds its stored original before removal',
    DR_MODEL.hasTableOriginal(table, cell), true);

  // The registry write in the table observer's removal (teardownTableEntry
  // in content.js).
  DR_MODEL.unregisterTable(table);

  eq('re-register: a removed table holds no registry entry',
    DR_MODEL.hasTable(table), false);

  DR_MODEL.registerTable(table);

  eq('re-register: a re-added table holds no original for its old cell',
    DR_MODEL.hasTableOriginal(table, cell), false);
  eq('re-register: a re-added table reads back no record for its old cell',
    DR_MODEL.getTableOriginal(table, cell), undefined);
  eq('re-register: a re-added table holds the shipped default settings',
    DR_MODEL.getTableSettings(table), Object.assign({}, DR_DEFAULTS));
  eq('re-register: a re-added table holds no frozen max magnitude',
    DR_MODEL.getTableMaxMagnitude(table), null);
})();

// --- The registry's fingerprint field. The entry holds the shape the table
// had when it registered, and the controller's registration step is its one
// writer. The shape fingerprint row in docs/vocabulary.md defines the
// field. ---
(function shapeFingerprint_theRegistryHoldsAFingerprintPerTable() {
  const table = { tagName: 'TABLE' }; // identity is all that matters here

  eq('fingerprint registry: an unregistered table carries no fingerprint',
    DR_MODEL.getTableFingerprint(table), null);

  DR_MODEL.registerTable(table);
  eq('fingerprint registry: registerTable on its own records no fingerprint',
    DR_MODEL.getTableFingerprint(table), null);

  const recorded = { columnCount: 3, headerTexts: ['Region', 'Q1', 'Q2'], isStacked: false };
  DR_MODEL.setTableFingerprint(table, recorded);
  eq('fingerprint registry: the recorded fingerprint reads back whole',
    DR_MODEL.getTableFingerprint(table), recorded);
  eq('fingerprint registry: the recorded fingerprint is plain-value data',
    JSON.parse(JSON.stringify(DR_MODEL.getTableFingerprint(table))), recorded);

  DR_MODEL.unregisterTable(table);
  eq('fingerprint registry: unregisterTable drops the fingerprint with the entry',
    DR_MODEL.getTableFingerprint(table), null);

  DR_MODEL.registerTable(table);
  eq('fingerprint registry: a re-registration starts with no fingerprint',
    DR_MODEL.getTableFingerprint(table), null);
  DR_MODEL.unregisterTable(table);
})();

// The controller's registration step records the shape after it registers
// the table, on a grid and on a native table alike.
(function shapeFingerprint_registrationRecordsTheTablesShape() {
  const grouped = makeScrollingRowgroupGrid(['Region', 'Q1'], [
    ['North', '1,482,391'], ['South', '918,554'],
  ]);
  withTablePillboxDocumentMock(function () { registerDataTable(grouped.wrapperEl); });
  eq('fingerprint registry: registering a grid with a row group records its header row',
    DR_MODEL.getTableFingerprint(grouped.wrapperEl),
    { columnCount: 2, headerTexts: ['Region', 'Q1'], isStacked: false });
  forgetRegisteredTable(grouped.wrapperEl);

  const grid = makeDatabaseQueryGrid();
  withTablePillboxDocumentMock(function () { registerDataTable(grid.scrollPaneEl); });
  eq('fingerprint registry: registering a groupless grid records no header texts',
    DR_MODEL.getTableFingerprint(grid.scrollPaneEl),
    { columnCount: 3, headerTexts: null, isStacked: false });
  forgetRegisteredTable(grid.scrollPaneEl);

  const nativeTable = makeTablePillboxTestTable([
    [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Q1' }],
    [{ tag: 'td', text: 'North' }, { tag: 'td', text: '1,482,391' }],
  ]);
  withTablePillboxDocumentMock(function () { registerDataTable(nativeTable); });
  eq('fingerprint registry: registering a native table records its header row',
    DR_MODEL.getTableFingerprint(nativeTable),
    { columnCount: 2, headerTexts: ['Region', 'Q1'], isStacked: false });
  forgetRegisteredTable(nativeTable);
})();

// --- The teardown both the table observer and the
// mismatch path run. One function discards a table's registration and every
// per-table resource the extension holds beside it: the table pillbox and the
// view's observation of the table, a virtualized grid's re-apply observer and
// its settle wait, and the registry entry. The teardown writes no
// row: each caller writes its own. ---

(function shapeFingerprint_theTeardownDiscardsTheEntryAndEveryResourceBesideIt() {
  const grid = makeDatabaseQueryGrid();
  const clearedTimers = [];
  const savedClearTimeout = global.clearTimeout;
  let gridObserverDisconnects = 0;
  global.clearTimeout = function (id) { clearedTimers.push(id); return savedClearTimeout(id); };

  try {
    withTablePillboxResizeObserver(({ observed, disconnectCount }) => {
      const removedTablePillboxes = registerFingerprintedTable(grid.scrollPaneEl);
      reapplyObservers.set(grid.scrollPaneEl, { observer: { disconnect() { gridObserverDisconnects++; } }, target: grid.scrollPaneEl });
      const pendingTimer = setTimeout(function () {}, 10000);
      reapplyTimers.set(grid.scrollPaneEl, { id: pendingTimer, burstStartMs: Date.now() });

      eq('fingerprint teardown: the grid registers and gets a table pillbox before the teardown (precondition)',
        DR_MODEL.hasTable(grid.scrollPaneEl) && tablePillboxes.has(grid.scrollPaneEl), true);
      eq('fingerprint teardown: the view observes the table before the teardown (precondition)',
        observed.has(grid.scrollPaneEl), true);

      const rows = logRowsDuring(() => teardownTableEntry(grid.scrollPaneEl));

      eq('fingerprint teardown: the teardown writes no row', rows, []);
      eq('fingerprint teardown: the table pillbox comes off the page', removedTablePillboxes.length, 1);
      eq('fingerprint teardown: the resize observer stops observing the table',
        observed.has(grid.scrollPaneEl), false);
      eq('fingerprint teardown: the teardown disconnects no resize observer', disconnectCount(), 0);
      eq('fingerprint teardown: the re-apply settle wait is cleared',
        clearedTimers.includes(pendingTimer), true);
      eq('fingerprint teardown: the timer record goes with it',
        reapplyTimers.has(grid.scrollPaneEl), false);
      eq('fingerprint teardown: the re-apply observer disconnects', gridObserverDisconnects, 1);
      eq('fingerprint teardown: the re-apply observer record goes with it',
        reapplyObservers.has(grid.scrollPaneEl), false);
      eq('fingerprint teardown: the table pillbox view record goes with it',
        tablePillboxes.has(grid.scrollPaneEl), false);
      eq('fingerprint teardown: the registry entry is gone',
        DR_MODEL.hasTable(grid.scrollPaneEl), false);
      eq('fingerprint teardown: the fingerprint goes with the entry',
        DR_MODEL.getTableFingerprint(grid.scrollPaneEl), null);
    });
  } finally {
    global.clearTimeout = savedClearTimeout;
    forgetRegisteredTable(grid.scrollPaneEl);
  }
})();

// --- A right-click on a table pillbox stands for a right-click on its table,
// for every menu item. The table pillbox sits in the page body, outside its
// table; its button holds the dot, and the dot holds the knob. ---
(function rightClickOnATablePillboxActsOnItsTable() {
  const CASES = [
    ['native', 'the button', (button) => button],
    ['native', 'the knob', (button) => button.children[0].children[0]],
    ['grid', 'the button', (button) => button],
    ['grid', 'the knob', (button) => button.children[0].children[0]],
  ];
  for (const [kind, part, partOf] of CASES) {
    withRightClickSandbox((ctx) => {
      const built = rwBuildTable(kind, [['Tami', '4,236,000']], { header: ['Name', 'Sales'] });
      ctx.contextmenuHandler({ target: built.cell(0, 1) });
      const other = rwBuildTable(kind, [['Ravi', '81,200'], ['Ana', '9,100']]);
      ctx.contextmenuHandler({ target: other.cell(0, 1) });
      ctx.contextmenuHandler({ target: partOf(ctx.tablePillboxes.get(built.table)) });
      const capture = ctx.ask({ topic: 'request:capture' });
      // The menu topic also relays to the tab, which this evaluation lacks.
      global.chrome.tabs = { sendMessage() {}, query() {} };
      ctx.bus.publish('intent:menuClicked', {});
      eq(`right-click on a table pillbox: ${part} of the table pillbox on a ${kind === 'native' ? 'native table' : 'grid'} makes that table active, the menu toggle turns it on, and the capture's subject is that table`,
        [ctx.model.getActiveTable() === built.table, ctx.model.isTableOn(built.table), ctx.model.isTableOn(other.table),
          capture && capture.subject && capture.subject.kind, capture && capture.subject && capture.subject.rowCount],
        [true, true, false, kind, 2]);
    });
  }
})();

// --- Page rows for activation, registration, and removal. A fresh evaluation
// of the content scripts runs the production right-click handler and table
// observer, and the rows land in that evaluation's own log buffer. ---
(function pageRows_activationRegistrationAndRemoval() {
  withRightClickSandbox(function (ctx) {
    const rows = (fn) => logRowsDuring(fn, ctx.log);
    const tableObserver = ctx.constructedObservers[0];
    const grid = makeDatabaseQueryGrid();
    eq('page rows: a right-click on a table writes one activate row, and its registration writes none',
      rows(() => ctx.contextmenuHandler({ target: grid.scrollRowEls[2].children[1] })),
      ['Dynamic Rounding: activate']);

    ctx.contextmenuHandler({ target: { parentElement: null } });
    // The menu topic also relays to the tab, which this evaluation lacks.
    global.chrome.tabs = { sendMessage() {}, query() {} };
    eq('page rows: a menu click with no table at the right-click writes one no table found row',
      rows(() => ctx.bus.publish('intent:menuClicked', {})), ['Dynamic Rounding: no table found']);

    const tables = [{ tagName: 'DIV' }, { tagName: 'DIV' }];
    tables.forEach((table) => ctx.model.registerTable(table));
    const pendingRoots = [{ nodeType: 1, tagName: 'DIV' }, { nodeType: 1, tagName: 'DIV' }];
    pendingRoots.forEach((root) => ctx.holdPendingTable(root));
    const removed = { nodeType: 1, contains: (el) => tables.includes(el) || pendingRoots.includes(el) };
    eq('page rows: a removal writes one row per kind of record, with its count',
      rows(() => tableObserver._cb([{ addedNodes: [], removedNodes: [removed] }])),
      ['Dynamic Rounding: unregister · tables: 2',
        'Dynamic Rounding: pending table drop · reason: removed · tables: 2']);
  });
})();

// ---------------------------------------------------------------------------
// A table pillbox press on the active table writes the table's settings (its
// enabled), not just the table's cells and the sidebar pillbox. A press
// that changed the cells without writing the settings would leave any later
// pull (a sidebar reopen or a table switch) showing a stale enabled over the
// table's truth.
//
// One press path covers the sidebar open and the sidebar closed alike, so
// this one test covers both cases. The settings notice goes out either way: a
// closed sidebar has no page to receive it.
// ---------------------------------------------------------------------------
(function issue272_sameTablePillboxPressWritesTheTablesSettings() {
  const savedActive = DR_MODEL.getActiveTable();
  const sent = [];
  const origSend = global.chrome.runtime.sendMessage;
  global.chrome.runtime.sendMessage = (msg) => { sent.push(msg); };

  try {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Label' }, { tag: 'td', text: 'Values' }],
      [{ tag: 'td', text: 'Row' },   { tag: 'td', text: '12,345' }],
    ]);
    injectTablePillboxEntry(table);
    DR_MODEL.setActiveTable(table);

    // Same innerHTML/innerText/textContent link as the toggle-state cycle
    // test above — restoreTable writes innerHTML, the re-round reads
    // innerText, and a real <td> derives both from one child-node tree.
    const dataCell = table._cells[3]; // row1/col1: 'Row' | '12,345'
    let _text = dataCell.innerHTML;
    Object.defineProperties(dataCell, {
      innerHTML: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
      innerText: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
      textContent: { get() { return _text; }, set(v) { _text = v; }, configurable: true },
    });

    withCreateTreeWalker(function () {
      DR_BUS.publish('intent:toggleTable', { table }); // table pillbox: turn rounding on
    });
    eq('leak-1: the first table pillbox press rounds the connected table',
      showsSimplified(table), true);
    eq('leak-1: the table\'s settings follow the table pillbox — enabled true after toggle-on',
      DR_MODEL.getTableSettings(table).enabled, true);

    withCreateTreeWalker(function () {
      DR_BUS.publish('intent:toggleTable', { table }); // table pillbox: turn rounding off
    });
    eq('leak-1: the second table pillbox press restores the table to originals',
      showsSimplified(table), false);
    eq('leak-1: the table\'s settings follow the table pillbox — enabled false after toggle-off',
      DR_MODEL.getTableSettings(table).enabled, false);

    // A sidebar change runs this same apply, and it must honor the settings
    // the table pillbox just wrote — not silently re-round the table.
    withCreateTreeWalker(function () {
      applyTableSettings(table);
    });
    eq('leak-1: a later apply honors the table\'s settings — the table stays on originals',
      showsSimplified(table), false);

    const notices = sent.filter((m) => m.topic === 'state:settingsChanged');
    eq('leak-1: one settings notice per table pillbox toggle, carrying the table\'s enabled — true then false',
      notices.map((m) => m.settings.enabled), [true, false]);
  } finally {
    global.chrome.runtime.sendMessage = origSend;
    DR_MODEL.setActiveTable(savedActive);
  }
})();

// A press on a table that is NOT the active one moves the active table to it
// and writes the pressed table's settings. A press means one thing, so it
// makes the pressed table active and writes its settings, whatever the
// sidebar is doing.
(function pressOnInactiveTableMovesTheActiveTableAndWritesItsSettings() {
  runPressFixture(() => {
    const active = makePressTable('1,000,000');
    const other = makePressTable('12,345');
    DR_MODEL.setActiveTable(active);

    withCreateTreeWalker(function () {
      DR_BUS.publish('intent:toggleTable', { table: other });
    });
    eq('press on an inactive table: the pressed table simplifies',
      showsSimplified(other), true);
    eq('press on an inactive table: the pressed table\'s settings follow the press',
      DR_MODEL.getTableSettings(other).enabled, true);
    eq('press on an inactive table: the pressed table becomes the active one',
      DR_MODEL.getActiveTable(), other);
    eq('press on an inactive table: the table that was active is left as it was',
      showsSimplified(active), false);
  });
})();

// --- The pressed table's settings stand at off and the press lands on a
// table that is not the active one. The press must turn the table on: a press
// that only re-applied the settings at off would change no numbers, and the
// user would press an on/off control and see nothing move. ---
(function partOne_pressOnInactiveTableSimplifiesEvenWithItsSettingsOff() {
  runPressFixture(({ sent }) => {
    const active = makePressTable('1,000,000');
    const pressed = makePressTable('12,345');
    DR_MODEL.setTableSettings(pressed, { enabled: false }, 'page');
    DR_MODEL.setActiveTable(active);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table: pressed }); });

    eq('part one: a press on an inactive table simplifies it with its settings at off',
      showsSimplified(pressed), true);
    eq('part one: the pressed table\'s settings follow that press to on',
      DR_MODEL.getTableSettings(pressed).enabled, true);
    eq('part one: the press publishes the switch',
      sent.filter((m) => m.topic === 'state:tableSwitched').length, 1);
  });
})();

// --- Exactly one settings write per press, and the flip direction comes from
// the table's on/off value as it stood BEFORE that write. For a table showing the original
// whose settings already stand at on, the handler writes off: the
// table pillbox shows that table as on, the same as the sidebar pillbox. ---
(function partOne_onePressOneWriteReadingTheSettingFirst() {
  runPressFixture(({ resetWrites, writes }) => {
    const active = makePressTable('1,000,000');
    const pressed = makePressTable('12,345');
    DR_MODEL.setTableSettings(pressed, { enabled: true }, 'page');
    DR_MODEL.setActiveTable(active);
    resetWrites();

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table: pressed }); });

    eq('part one: a press makes exactly one settings write',
      writes(), 1);
    eq('part one: a table showing the original with its settings at on ends at off after one press',
      DR_MODEL.getTableSettings(pressed).enabled, false);
    eq('part one: the table shows the original after that press',
      showsSimplified(pressed), false);
  });
})();

// --- A table with nothing to simplify. The table pillbox and the sidebar
// pillbox show the one on/off value, so such a table stands at on after the
// first press and at off after the next, though no cell changes either way. ---
(function partOne_pressesOnATableWithNothingToSimplifyAlternate() {
  runPressFixture(() => {
    const table = makePressTable('no digits');
    DR_MODEL.setActiveTable(table);
    const tablePillbox = tablePillboxes.get(table);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('nothing to simplify: the settings stand at on after the first press',
      DR_MODEL.getTableSettings(table).enabled, true);
    eq('nothing to simplify: no cell changes on the first press',
      showsSimplified(table), false);
    eq('nothing to simplify: the table pillbox shows on after the first press',
      tablePillbox.getAttribute('aria-pressed'), 'true');

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('nothing to simplify: the settings stand at off after the second press',
      DR_MODEL.getTableSettings(table).enabled, false);
    eq('nothing to simplify: the table pillbox shows off after the second press',
      tablePillbox.getAttribute('aria-pressed'), 'false');
  });
})();

// --- The press applies the pressed table's own settings, and the values they
// carry are what the table gets. The offset seeded below differs from the
// shipped default, so a pass run against the defaults fails this. ---
(function partOne_pressAppliesTheTablesCurrentValues() {
  runPressFixture(() => {
    const active = makePressTable('1,000,000');
    const pressed = makePressTable('8,584,629');
    DR_MODEL.setTableSettings(pressed, { enabled: false, offsetTop: -2, offsetOther: -2 }, 'page');
    DR_MODEL.setActiveTable(active);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table: pressed }); });

    eq('part one: turning simplification on uses the table\'s own offset',
      pressed._cells[3].innerText, '8,580,000');
  });
})();

// --- Turning off resets: the press clears the marker class and the
// stored originals along with turning the settings off. ---
(function partOne_pressOffResetsTheTable() {
  runPressFixture(() => {
    const table = makePressTable('12,345');
    DR_MODEL.setTableSettings(table, { enabled: false }, 'page');
    DR_MODEL.setActiveTable(table);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('part one: the first press simplifies the active table (precondition)',
      showsSimplified(table), true);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });

    eq('part one: after an off press the table\'s settings stand at off',
      DR_MODEL.getTableSettings(table).enabled, false);
    eq('part one: after an off press no cell carries the simplified marker',
      table._cells.some((c) => c.classList.contains('dr-ext-rounded')), false);
    eq('part one: after an off press no cell has a stored original',
      table._cells.some((c) => DR_MODEL.hasTableOriginal(table, c)), false);
  });
})();

// --- A range expression the parser rejects stops the apply before any cell
// changes. Each table holds its own expression, so a press on a table that
// is not active applies the pressed table's own, and an unparsable expression
// on another table never reaches it. ---
(function partOne_aPressOnAnInactiveTableIgnoresAnotherTablesUnparsableRangeExpression() {
  runPressFixture(() => {
    const active = makePressTable('1,000,000');
    const pressed = makePressTable('12,345');
    DR_MODEL.setTableSettings(active, { enabled: false, rangeExpr: '1a' }, 'page');
    DR_MODEL.setActiveTable(active);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table: pressed }); });

    eq('part one: the pressed table keeps its own blank range expression',
      DR_MODEL.getTableSettings(pressed).rangeExpr, '');
    eq('part one: that press simplifies the whole pressed table',
      showsSimplified(pressed), true);
  });
})();

(function partOne_aPressOnTheActiveTableKeepsTheRangeExpression() {
  runPressFixture(() => {
    const table = makePressTable('12,345');
    DR_MODEL.setTableSettings(table, { enabled: false, rangeExpr: 'B2' }, 'page');
    DR_MODEL.setActiveTable(table);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });

    eq('part one: a press on the already-active table keeps the range expression',
      DR_MODEL.getTableSettings(table).rangeExpr, 'B2');
  });
})();

// --- A right-click activation writes no settings, so the numbers on a
// right-clicked table stay as they are. A settings write applies to its
// table, so a write on activation would change the numbers. ---
(function partOne_activationWritesNoSettings() {
  runPressFixture(({ resetWrites, writes }) => {
    const table = makePressTable('12,345');
    DR_MODEL.setTableSettings(table, { enabled: true, rangeExpr: 'B2' }, 'page');
    resetWrites();

    withCreateTreeWalker(() => { DR_BUS.publish('intent:activateTable', { table }); });

    eq('part one: a right-click activation makes no settings write',
      writes(), 0);
    eq('part one: a right-click activation leaves the range expression alone',
      DR_MODEL.getTableSettings(table).rangeExpr, 'B2');
    eq('part one: a right-click activation changes no numbers on the table',
      showsSimplified(table), false);
    eq('part one: the activation still moves the active table',
      DR_MODEL.getActiveTable(), table);
  });
})();

// ---------------------------------------------------------------------------
// Each table's own settings are the only settings.
//
// The rule: every
// sidebar change writes the active table's settings, the redraw read answers
// with them, and a table with none starts from the shipped defaults.
// ---------------------------------------------------------------------------

// 8,584,629 rounds to 10,000,000 at offset 1 (heavy), to 8,580,000 at offset
// -2 (light), and to 8,500,000 at the shipped default, so each cell shows
// which settings produced it.
const ISSUE328_HEAVY = { enabled: true, offsetTop: 1, offsetOther: 1 };
const ISSUE328_LIGHT = { enabled: true, offsetTop: -2, offsetOther: -2 };

// A table's settings, or an empty object where the model answers none, so a
// failed read reports as a failed assertion rather than a thrown error.
function issue328SettingsOf(table) {
  return DR_MODEL.getTableSettings(table) || {};
}

// Five steps: simplify A heavy, make B active and change it to
// light, make A active again, then change A.
(function issue328_twoTablesKeepTheirOwnSettings() {
  runPressFixture(() => {
    const tableA = makePressTable('8,584,629');
    const tableB = makePressTable('8,584,629');
    withCreateTreeWalker(() => {
      DR_BUS.publish('intent:activateTable', { table: tableA });
      askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, ISSUE328_HEAVY) });
      DR_BUS.publish('intent:activateTable', { table: tableB });
      askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, ISSUE328_LIGHT) });
      DR_BUS.publish('intent:activateTable', { table: tableA });
    });

    const answer = askContentScript({ topic: 'request:activeTable' });
    eq('per-table settings: the redraw read on A answers A\'s heavy rounding',
      answer && answer.settings && [answer.settings.offsetTop, answer.settings.offsetOther], [1, 1]);
    eq('per-table settings: A still shows its heavy rounding after B changed',
      tableA._cells[3].innerText, '10,000,000');
    eq('per-table settings: B shows its light rounding',
      tableB._cells[3].innerText, '8,580,000');

    withCreateTreeWalker(() => {
      askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, ISSUE328_HEAVY, { simplifyFirstColumn: true }) });
    });
    eq('per-table settings: a change on A writes A\'s settings',
      issue328SettingsOf(tableA).simplifyFirstColumn, true);
    eq('per-table settings: a change on A leaves B\'s settings light',
      [issue328SettingsOf(tableB).offsetTop, issue328SettingsOf(tableB).simplifyFirstColumn],
      [-2, DR_DEFAULTS.simplifyFirstColumn]);
    eq('per-table settings: a change on A leaves B\'s cells light',
      tableB._cells[3].innerText, '8,580,000');
  });
})();

// The redraw read answers the active table's settings, and the shipped
// defaults with no table active. The settings apply with no table active
// answers, so the sidebar stays bound, and writes nothing.
(function issue328_theSettingsRequestsReachTheActiveTable() {
  runPressFixture(() => {
    const noneActive = askContentScript({ topic: 'request:activeTable' });
    eq('per-table settings: with no table active the redraw read answers the shipped defaults',
      noneActive && noneActive.settings, Object.assign({}, DR_DEFAULTS));

    const table = makePressTable('12,345');
    DR_MODEL.setTableSettings(table, { rangeExpr: 'B2' }, 'page');
    DR_MODEL.setActiveTable(table);
    const active = askContentScript({ topic: 'request:activeTable' });
    eq('per-table settings: the redraw read answers the active table\'s range expression',
      active && active.settings && active.settings.rangeExpr, 'B2');

    DR_MODEL.setActiveTable(null);
    const applied = askContentScript({ topic: 'request:applySettings',
      settings: Object.assign({}, DR_DEFAULTS, { rangeExpr: 'A1' }) });
    eq('per-table settings: the settings apply with no table active still answers',
      applied, { ok: true });
    eq('per-table settings: the settings apply with no table active writes no table\'s settings',
      issue328SettingsOf(table).rangeExpr, 'B2');
  });
})();

// Each table keeps its own range expression, so a press that makes a
// different table active clears neither.
(function issue328_aPressOnAnInactiveTableKeepsBothRangeExpressions() {
  runPressFixture(() => {
    const active = makePressTable('1,000,000');
    const pressed = makePressTable('12,345');
    DR_MODEL.setTableSettings(active, { enabled: false, rangeExpr: 'B2' }, 'page');
    DR_MODEL.setTableSettings(pressed, { enabled: false, rangeExpr: 'B2' }, 'page');
    DR_MODEL.setActiveTable(active);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table: pressed }); });

    eq('per-table settings: a press on a table that is not active keeps the pressed table\'s range expression',
      issue328SettingsOf(pressed).rangeExpr, 'B2');
    eq('per-table settings: a press on a table that is not active keeps the previous table\'s range expression',
      issue328SettingsOf(active).rangeExpr, 'B2');
    eq('per-table settings: a press on a table that is not active flips the pressed table\'s on/off value alone',
      [issue328SettingsOf(pressed).enabled, issue328SettingsOf(active).enabled],
      [true, false]);
  });
})();

// Each path runs the shape check once, before its write or its apply. Only
// the first check can find a changed shape: it registers the fresh table, and
// a second check on that table compares it against the shape it registered a
// moment ago. The count reads the check's first step, the read of the
// recorded shape.
(function issue328_eachPathRunsTheShapeCheckOnce() {
  runPressFixture(() => {
    const table = makePressTable('8,584,629');
    DR_MODEL.setActiveTable(table);
    const origRead = DR_MODEL.getTableFingerprint;
    let checks = 0;
    DR_MODEL.getTableFingerprint = (t) => { checks++; return origRead(t); };
    const countChecks = (run) => {
      checks = 0;
      withCreateTreeWalker(run);
      return checks;
    };
    try {
      const press = countChecks(() => DR_BUS.publish('intent:toggleTable', { table }));
      const apply = countChecks(() => askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, ISSUE328_LIGHT) }));
      const read = countChecks(() => askContentScript({ topic: 'request:activeTable' }));
      eq('shape check: a table pillbox press, a sidebar change, and a redraw read each run it once',
        [press, apply, read], [1, 1, 1]);
    } finally {
      DR_MODEL.getTableFingerprint = origRead;
    }
  });
})();

// A table no one has turned on reads off: the shipped on/off value is off,
// so the sidebar pillbox matches a table showing the original, and the
// sidebar's redraw read on an untouched table leaves it showing the original.
// Only a toggle or the sidebar pillbox turns it on.
(function issue328_anUntouchedTableReadsOff() {
  runPressFixture(() => {
    const table = makePressTable('8,584,629');
    DR_MODEL.setActiveTable(table);
    eq('defaults: a table with no settings reads off',
      DR_MODEL.getTableSettings(table).enabled, false);
    withCreateTreeWalker(() => askContentScript({ topic: 'request:activeTable' }));
    eq('defaults: a redraw read on an untouched table leaves it showing the original',
      [showsSimplified(table), table._cells[3].innerText], [false, '8,584,629']);
  });
})();

// The redraw read runs no apply. The toggle already simplified the table
// under its own settings, and the read answers those settings, so an apply
// would rebuild cells that already match.
(function issue328_theRedrawReadRunsNoApply() {
  runPressFixture(({ sent }) => {
    const table = makePressTable('8,584,629');
    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    const simplified = table._cells[3].innerText;
    sent.length = 0;
    withCreateTreeWalker(() => askContentScript({ topic: 'request:activeTable' }));
    eq('redraw read: no apply runs on the simplified table',
      sent.filter((m) => ['state:rangeOk', 'state:rangeError'].includes(m.topic)).length, 0);
    eq('redraw read: the simplified cells stay as the toggle left them',
      [showsSimplified(table), table._cells[3].innerText], [true, simplified]);
  });
})();

// The settings a database query grid with a fourth column holds after its
// first activation, read from a twin grid, so a test of a fresh registration
// expects the starting lens the lens choice sets on those values.
function dqTwinSettings() {
  const twin = makeDatabaseQueryGrid();
  twin.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 101)));
  registerFingerprintedTable(twin.scrollPaneEl);
  withTablePillboxDocumentMock(() => {
    DR_BUS.publish('intent:activateTable', { table: twin.scrollPaneEl });
  });
  const settings = Object.assign({}, DR_MODEL.getTableSettings(twin.scrollPaneEl));
  forgetRegisteredTable(twin.scrollPaneEl);
  return settings;
}

// The redraw read runs the shape check before it answers, so a table the page
// gave a new column registers fresh and the answer reads the fresh entry. On
// this grid the fresh registration lands on the same element, so the fresh
// entry shows in its settings and its fingerprint. The check publishes a
// table switch, which makes the sidebar send a second read; that read finds
// the fresh fingerprint unchanged and publishes nothing.
(function issue328_theRedrawReadAnswersFromAFreshTable() {
  runPressFixture(({ sent }) => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setTableSettings(grid.scrollPaneEl,
      Object.assign({}, ISSUE328_LIGHT, { rangeExpr: 'B2' }), 'page');
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 101)));

    sent.length = 0;
    let answer = null;
    withTablePillboxDocumentMock(function () { answer = askContentScript({ topic: 'request:activeTable' }); });
    const fresh = DR_MODEL.getActiveTable();
    eq('redraw read: a changed shape registers fresh and leaves the fresh table active',
      [fresh === grid.scrollPaneEl, (DR_MODEL.getTableFingerprint(grid.scrollPaneEl) || {}).columnCount],
      [true, 4]);
    eq('redraw read: the answer holds the kept settings with a blank range expression',
      answer && answer.settings, Object.assign({}, DR_DEFAULTS, ISSUE328_LIGHT));
    eq('redraw read: the shape change sends the table switch to the sidebar',
      sent.some((m) => m.topic === 'state:tableSwitched'), true);

    sent.length = 0;
    withTablePillboxDocumentMock(function () { askContentScript({ topic: 'request:activeTable' }); });
    eq('redraw read: the next read finds the shape unchanged and sends nothing',
      [DR_MODEL.getActiveTable() === fresh, sent.map((m) => m.topic)], [true, []]);

    if (fresh) forgetRegisteredTable(fresh);
  });
})();

// Turning a table off resets its cells and keeps its settings, so the next
// press simplifies it again under the settings it had.
(function issue328_anOffPressKeepsTheTablesSettings() {
  runPressFixture(() => {
    const table = makePressTable('8,584,629');
    DR_MODEL.setTableSettings(table, Object.assign({}, ISSUE328_LIGHT, { enabled: false }), 'page');
    DR_MODEL.setActiveTable(table);

    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('per-table settings: a press simplifies under the table\'s own offsets',
      table._cells[3].innerText, '8,580,000');
    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('per-table settings: an off press keeps the table\'s offsets',
      [issue328SettingsOf(table).enabled, issue328SettingsOf(table).offsetTop], [false, -2]);
    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('per-table settings: the next on press simplifies under those offsets again',
      table._cells[3].innerText, '8,580,000');
  });
})();

// A shape change registers the table fresh and keeps its settings, except the
// range expression, so a table that was on simplifies its new columns.
(function issue328_aShapeChangeKeepsTheSettingsButTheRangeExpression() {
  runPressFixture(({ writes, resetWrites }) => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setTableSettings(grid.scrollPaneEl,
      Object.assign({}, ISSUE328_LIGHT, { rangeExpr: 'B2' }), 'page');
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 101)));

    resetWrites();
    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(grid.scrollPaneEl); });
    const fresh = outcome && outcome.table;

    eq('per-table settings: the shape change registers a fresh table (precondition)',
      outcome && outcome.switched, true);
    eq('per-table settings: the fresh table keeps the settings with a blank range expression',
      fresh && DR_MODEL.getTableSettings(fresh), Object.assign({}, DR_DEFAULTS, ISSUE328_LIGHT));
    eq('per-table settings: the fresh table shows simplified values',
      fresh && showsSimplified(fresh), true);
    eq('per-table settings: the shape change writes the table\'s settings once',
      writes(), 1);

    if (fresh) forgetRegisteredTable(fresh);
  });
})();

// A table that holds no settings of its own has none to keep.
(function aShapeChangeOnATableWithNoSettingsRunsTheLensChoice() {
  runPressFixture(({ writes, resetWrites }) => {
    const expectedSettings = dqTwinSettings();
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 101)));

    resetWrites();
    withTablePillboxDocumentMock(function () { revalidateTableShape(grid.scrollPaneEl); });
    eq('per-table settings: a table with no settings holds the shipped defaults at its starting lens after a shape change',
      DR_MODEL.getTableSettings(grid.scrollPaneEl), expectedSettings);
    eq('per-table settings: a shape change on a table with no settings writes none', writes(), 0);

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

// The settings notice crosses to the sidebar, so it carries plain-value data
// alone: which side wrote it and the table's whole settings. A live table
// element cannot cross.
(function issue328_theSettingsNoticeReachesTheExtensionPages() {
  runPressFixture(({ sent }) => {
    const active = makePressTable('12,345');
    DR_MODEL.setActiveTable(active);
    sent.length = 0;
    DR_MODEL.setTableSettings(active, { offsetTop: 1 }, 'page');
    DR_MODEL.setTableSettings(active, { offsetTop: -1 }, 'sidebar');

    const notices = sent.filter((m) => m.topic === 'state:settingsChanged');
    eq('per-table settings: each write sends one notice, marking its source',
      notices.map((n) => n.source), ['page', 'sidebar']);
    eq('per-table settings: the notice holds no field beyond the two plain-value fields',
      notices.length > 0 && Object.keys(notices[0]).sort(), ['settings', 'source', 'topic']);
    eq('per-table settings: the notice carries the table\'s whole settings, defaults filled in',
      notices.length > 0 && notices[0].settings, Object.assign({}, DR_DEFAULTS, { offsetTop: 1 }));
  });
})();

// ---------------------------------------------------------------------------
// The shape check before every action on a registered table
// ---------------------------------------------------------------------------
//
// The rule these assertions pin:
//   - Every action on a registered table compares the table's current shape
//     against the fingerprint the registry recorded, before it acts.
//   - A match changes nothing.
//   - A mismatch discards the entry, all but the originals of cells outside
//     the table, re-runs the nomination step from
//     the nest's chain root, and registers the result. Unless a re-apply pass
//     found the mismatch on a table that is not active, it makes the result
//     active and publishes the table-switched topic. The fresh registration
//     can land on a different element than the one the action named.
//   - Nothing registering stops the action. The active table clears when the
//     discarded table was the active one.
//   - A table with no recorded fingerprint compares against nothing and
//     counts as a match.
//   - The fresh registration keeps the table settings, with a blank range
//     expression.
//
// Every expected value below comes from that statement, never from the
// controller's source.

// --- scrolling a virtualized grid, which changes the drawn row
// count, does not trip the fingerprint. Shape one: a grid that groups its data
// rows, with the header row outside the group. A scroll replaces the group's
// rows and leaves the header row alone. ---

(function shapeFingerprint_criterion1a_aRedrawnRowGroupKeepsTheEntry() {
  runPressFixture(({ sent }) => {
    const g = makeScrollingRowgroupGrid(['Region', 'Q1'], [
      ['North', '1,482,391'], ['South', '918,554'], ['East', '55,120'],
    ]);
    registerFingerprintedTable(g.wrapperEl);
    DR_MODEL.setActiveTable(g.wrapperEl);
    const recorded = DR_MODEL.getTableFingerprint(g.wrapperEl);
    const scrolledAwayCell = g.dataRowEls()[0].children[1];
    DR_MODEL.setTableOriginal(g.wrapperEl, scrolledAwayCell,
      { value: '1,482,391', pieces: [{ text: '1,482,391', written: '1,482,391' }] });

    // The scroll: a different set of rows, and fewer of them.
    g.redraw([['West', '7,314'], ['Inland', '2,905']]);

    sent.length = 0;
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: g.wrapperEl });
    });

    eq('fingerprint scroll: a redrawn row group leaves the recorded fingerprint in place',
      DR_MODEL.getTableFingerprint(g.wrapperEl) === recorded, true);
    eq('fingerprint scroll: a redrawn row group publishes no table switch',
      sent.filter((m) => m.topic === 'state:tableSwitched').length, 0);
    eq('fingerprint scroll: a redrawn row group keeps the entry\'s originals',
      DR_MODEL.hasTableOriginal(g.wrapperEl, scrolledAwayCell), true);

    forgetRegisteredTable(g.wrapperEl);
  });
})();

// Shape two: a database query grid groups no rows, so its first row is a data
// row. The criterion holds here because the reading leaves that row's text
// out: the pane's fingerprint is its column count, which a scroll keeps.

(function shapeFingerprint_criterion1b_aRedrawnGrouplessPaneKeepsTheEntry() {
  runPressFixture(({ sent }) => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    const recorded = DR_MODEL.getTableFingerprint(grid.scrollPaneEl);
    const scrolledAwayCell = grid.scrollRowEls[0].children[1];
    DR_MODEL.setTableOriginal(grid.scrollPaneEl, scrolledAwayCell,
      { value: '7,318,204', pieces: [{ text: '7,318,204', written: '7,318,204' }] });

    // The scroll: the pane draws a different, shorter set of rows at the same
    // column count.
    dgReplacePaneRows(grid.scrollPaneEl, [
      makeDgRow(6, ['golf', '44,190', '12.08']),
      makeDgRow(7, ['hotel', '9,715', '4.33']),
    ]);

    sent.length = 0;
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });

    eq('fingerprint scroll: a redrawn groupless pane leaves the recorded fingerprint in place',
      DR_MODEL.getTableFingerprint(grid.scrollPaneEl) === recorded, true);
    eq('fingerprint scroll: a redrawn groupless pane publishes no table switch',
      sent.filter((m) => m.topic === 'state:tableSwitched').length, 0);
    eq('fingerprint scroll: a redrawn groupless pane keeps the entry\'s originals',
      DR_MODEL.hasTableOriginal(grid.scrollPaneEl, scrolledAwayCell), true);

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

// --- What each shape reads on: a grid that groups its data rows compares its
// header row's texts, and a grid that groups nothing compares its column count
// alone. ---

(function shapeFingerprint_aGroupedGridsHeaderTextChangeTripsTheCheck() {
  runPressFixture(() => {
    const g = makeScrollingRowgroupGrid(['Region', 'Q1'], [
      ['North', '1,482,391'], ['South', '918,554'],
    ]);
    const removedTablePillboxes = registerFingerprintedTable(g.wrapperEl);
    DR_MODEL.setActiveTable(g.wrapperEl);

    g.headerRow.children[1].childNodes[0].nodeValue = 'Q2';

    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(g.wrapperEl); });

    eq('fingerprint grouped header: a header text change reports a switch',
      outcome.switched, true);
    eq('fingerprint grouped header: the grid registers fresh',
      outcome.table === g.wrapperEl, true);
    eq('fingerprint grouped header: the discard takes the old table pillbox off the page',
      removedTablePillboxes.length, 1);
    eq('fingerprint grouped header: the fresh fingerprint carries the new header text',
      DR_MODEL.getTableFingerprint(g.wrapperEl),
      { columnCount: 2, headerTexts: ['Region', 'Q2'], isStacked: false });

    forgetRegisteredTable(g.wrapperEl);
  });
})();

// The same check on a table whose first row holds header cells alone: a native
// table and a grid with a row group register fresh when the header texts
// change at the same column count. A grid with no row group keeps its entry,
// because a virtualized grid can scroll its first row away.
(function shapeFingerprint_aHeaderCellsAloneFirstRowTripsTheCheckOnATableThatGroupsItsRows() {
  for (const [kind, grouped] of [['native', false], ['native', true], ['grid', false], ['grid', true]]) {
    const groups = kind === 'native' || grouped;
    const label = `${kind}, ${grouped ? 'with' : 'no'} row group`;
    runPressFixture(() => {
      const draw = (texts) => rwDrawTable(kind, [{ part: grouped ? 'body' : 'bare', grouped, rows: [
        texts.map((pieces) => ({ pieces, header: 'col' })),
        ['North', '1,482,391'], ['South', '918,554'],
      ] }]).table;
      const table = draw(['Region', 'Q1']);
      const removedTablePillboxes = registerFingerprintedTable(table);
      DR_MODEL.setActiveTable(table);
      eq(`fingerprint header cells (${label}): registration records ${groups ? 'the header texts' : 'no header texts'} (precondition)`,
        DR_MODEL.getTableFingerprint(table), { columnCount: 2, headerTexts: groups ? ['Region', 'Q1'] : null, isStacked: false });

      const headerCell = grouped ? table.children[0].children[0].children[1] : table.children[0].children[1];
      rwTextNodesOf(headerCell)[0].nodeValue = 'Q2';
      let outcome = null;
      withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(table); });
      eq(`fingerprint header cells (${label}): a header text change ${groups ? 'reports a switch' : 'keeps the entry'}`, outcome.switched, groups);
      eq(`fingerprint header cells (${label}): ${groups ? 'the discard takes the old table pillbox off the page' : 'no table pillbox leaves the page'}`,
        removedTablePillboxes.length, groups ? 1 : 0);
      if (groups) {
        eq(`fingerprint header cells (${label}): the fresh fingerprint carries the new header text`,
          DR_MODEL.getTableFingerprint(table), { columnCount: 2, headerTexts: ['Region', 'Q2'], isStacked: false });
      }

      forgetRegisteredTable(table);
    });
  }
})();

(function shapeFingerprint_aGrouplessGridsFirstRowTextDoesNotTripTheCheck() {
  runPressFixture(() => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    const recorded = DR_MODEL.getTableFingerprint(grid.scrollPaneEl);

    dgReplaceRowCells(grid.scrollRowEls[0], ['golf', '44,190', '12.08']);
    let held = null;
    withTablePillboxDocumentMock(function () { held = revalidateTableShape(grid.scrollPaneEl); });
    eq('fingerprint groupless: a first-row text change reports no switch', held.switched, false);
    eq('fingerprint groupless: the recorded fingerprint stays in place',
      DR_MODEL.getTableFingerprint(grid.scrollPaneEl) === recorded, true);

    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 17)));
    let switched = null;
    withTablePillboxDocumentMock(function () { switched = revalidateTableShape(grid.scrollPaneEl); });
    eq('fingerprint groupless: a column count change reports a switch', switched.switched, true);
    eq('fingerprint groupless: the fresh fingerprint carries the new column count',
      DR_MODEL.getTableFingerprint(grid.scrollPaneEl).columnCount, 4);

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

(function shapeFingerprint_aShapeChangeRegistersTheChangedTableAlone() {
  runPressFixture(() => {
    const page = makeGridInNativeCell();
    registerFingerprintedTable(page.nativeTable);
    DR_MODEL.setActiveTable(page.nativeTable);

    rwTextNodesOf(page.nativeTable.rows[0].cells[1])[0].nodeValue = '2025';
    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(page.nativeTable); });
    eq('fingerprint nested: a header change on a native table holding a grid in a cell registers the native table fresh',
      outcome.switched && outcome.table === page.nativeTable, true);
    eq('fingerprint nested: the grid in the native table\'s cell stays unregistered',
      DR_MODEL.hasTable(page.grid), false);

    forgetRegisteredTable(page.nativeTable);
    forgetRegisteredTable(page.grid);
  });
})();

(function shapeFingerprint_anUnmarkedGridThatGainsAColumnRegistersFresh() {
  runPressFixture(() => {
    const rowEls = unmarkedGridRows().map((texts) =>
      rwEl('div', {}, texts.map((text) => rwEl('span', {}, [rwText(text)]))));
    const grid = rwEl('div', {}, rowEls);
    rwEl('div', {}, [grid]);
    registerFingerprintedTable(grid);
    DR_MODEL.setActiveTable(grid);
    eq('fingerprint unmarked: the unmarked grid registers with four columns (precondition)',
      [DR_MODEL.hasTable(grid), (DR_MODEL.getTableFingerprint(grid) || {}).columnCount], [true, 4]);

    rowEls.forEach((rowEl, i) => rwSetChildren(rowEl, rowEl.childNodes.concat([rwEl('span', {}, [rwText(String((i + 1) * 17))])])));
    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(grid); });
    eq('fingerprint unmarked: an unmarked grid that gains a column registers fresh at once',
      [outcome.switched, outcome.table === grid, DR_MODEL.hasTable(grid)], [true, true, true]);
    eq('fingerprint unmarked: the fresh fingerprint carries the new column count',
      (DR_MODEL.getTableFingerprint(grid) || {}).columnCount, 5);

    forgetRegisteredTable(grid);
  });
})();

// --- changing the column set trips the fingerprint. The entry is
// discarded, and a table pillbox press afterwards simplifies from the original. ---

// Shape one: the page redraws its rows one column wider, so every cell of the
// new result set is a fresh element carrying raw text.

(function shapeFingerprint_criterion2_aRedrawnWiderResultSetPressesFromRaw() {
  runPressFixture(({ sent }) => {
    const grid = makeDatabaseQueryGrid();
    const removedTablePillboxes = registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    const countCell = grid.scrollRowEls[1].children[1];

    // The first press simplifies, so the entry holds originals and the
    // cells wear the marker before the page changes anything.
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });
    eq('fingerprint column change: the first press simplifies the pane (precondition)',
      showsSimplified(grid.scrollPaneEl), true);
    eq('fingerprint column change: that press stored originals (precondition)',
      DR_MODEL.hasTableOriginal(grid.scrollPaneEl, countCell), true);

    // The page returns a result set one column wider.
    const measures = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
    const counts = ['7,318,204', '551,077', '2,140,663', '73,915', '10,428', '3,906'];
    const rates = ['284.51', '31.77', '58.02', '7.44', '2.19', '0.63'];
    const added = ['6,204,118', '412,905', '88,340', '9,127', '1,006', '771'];
    grid.scrollRowEls.forEach((rowEl, i) =>
      dgReplaceRowCells(rowEl, [measures[i], counts[i], rates[i], added[i]]));
    const addedCell = grid.scrollRowEls[1].children[3];

    sent.length = 0;
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });

    eq('fingerprint column change: the discard takes the old table pillbox off the page',
      removedTablePillboxes.length, 1);
    eq('fingerprint column change: the pane registers fresh',
      DR_MODEL.hasTable(grid.scrollPaneEl), true);
    eq('fingerprint column change: the fresh registration records the new column count',
      DR_MODEL.getTableFingerprint(grid.scrollPaneEl).columnCount, 4);
    eq('fingerprint column change: the press after the change turns simplification off',
      DR_MODEL.getTableSettings(grid.scrollPaneEl).enabled, false);
    eq('fingerprint column change: the pane shows no simplified value',
      showsSimplified(grid.scrollPaneEl), false);
    eq('fingerprint column change: the new column shows the page\'s text',
      addedCell.childNodes[0].nodeValue, '412,905');

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

// Shape two: the page adds one cell to every row and leaves the rows' other
// cells in place. Those cells still carry the extension's own simplified text
// and its marker class, and the discard drops the originals that back them.

(function shapeFingerprint_criterion2_anAddedColumnOverSurvivingCellsPressesFromRaw() {
  runPressFixture(({ sent }) => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    const countCell = grid.scrollRowEls[1].children[1];

    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });
    eq('fingerprint added column: the first press simplifies the pane (precondition)',
      showsSimplified(grid.scrollPaneEl), true);

    const added = ['6,204,118', '412,905', '88,340', '9,127', '1,006', '771'];
    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, added[i]));
    const addedCell = grid.scrollRowEls[1].children[3];

    sent.length = 0;
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });

    eq('fingerprint added column: the pane registers fresh',
      DR_MODEL.hasTable(grid.scrollPaneEl), true);
    eq('fingerprint added column: the press turns the table off, and the new column shows the page\'s text',
      addedCell.childNodes[0].nodeValue, '412,905');
    eq('fingerprint added column: the press turns the table off, and a surviving cell shows the page\'s text',
      countCell.childNodes[0].nodeValue, '551,077');

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

// The restore runs before the discard, against the old entry while it still
// holds the originals, so the fresh entry stores a surviving cell's original
// from the page's text and never from the extension's.
(function shapeFingerprint_theDiscardRestoresTheSurvivingCellsFirst() {
  runPressFixture(() => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);

    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });
    const countCell = grid.scrollRowEls[1].children[1];
    eq('fingerprint restore: the press simplified the count column (precondition)',
      countCell.childNodes[0].nodeValue !== '551,077', true);

    const added = ['6,204,118', '412,905', '88,340', '9,127', '1,006', '771'];
    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, added[i]));

    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(grid.scrollPaneEl); });

    eq('fingerprint restore: the check reports a switch', outcome.switched, true);
    eq('fingerprint restore: the fresh entry\'s original for a surviving cell is the page\'s text',
      DR_MODEL.getTableOriginalText(grid.scrollPaneEl, countCell), '551,077');
    eq('fingerprint restore: that cell stays simplified',
      countCell.classList.contains('dr-ext-rounded'), true);
    withTablePillboxDocumentMock(function () { resetTable(grid.scrollPaneEl); });
    eq('fingerprint restore: a later restore returns that cell to the page\'s text',
      countCell.childNodes[0].nodeValue, '551,077');

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

// --- a discarded entry's originals of cells still in the table never reach
// the fresh entry. ---

(function shapeFingerprint_criterion3_aDiscardedEntrysOriginalsStayBehind() {
  runPressFixture(() => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    const sentinelCell = grid.scrollRowEls[2].children[1];
    DR_MODEL.setTableOriginal(grid.scrollPaneEl, sentinelCell,
      { value: '2,140,663', pieces: [{ text: '2,140,663', written: '2,140,663' }] });
    eq('fingerprint originals: the entry holds the sentinel original (precondition)',
      DR_MODEL.hasTableOriginal(grid.scrollPaneEl, sentinelCell), true);

    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 1000)));

    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(grid.scrollPaneEl); });

    eq('fingerprint originals: the check reports a switch', outcome.switched, true);
    eq('fingerprint originals: the fresh registration lands on the same pane',
      outcome.table === grid.scrollPaneEl, true);
    eq('fingerprint originals: the sentinel original does not reach the fresh entry',
      DR_MODEL.hasTableOriginal(grid.scrollPaneEl, sentinelCell), false);
    eq('fingerprint originals: the fresh entry holds an original for no cell of the grid',
      grid.scrollRowEls.some((rowEl) =>
        rowEl.children.some((cellEl) => DR_MODEL.hasTableOriginal(grid.scrollPaneEl, cellEl))),
      false);

    forgetRegisteredTable(grid.scrollPaneEl);
  });
})();

// --- on a database query grid whose new result makes the pinned
// pane pass the data test, the fresh registration lands on the wrapper, the
// wrapper is active, and the old pane holds no table pillbox. ---

(function shapeFingerprint_criterion4_aNewResultSetMovesTheRegistrationOutward() {
  runPressFixture(({ sent }) => {
    const grid = makeDatabaseQueryGrid();
    withTablePillboxDocumentMock(function () { scanAndRegisterTables(grid.wrapperEl); });
    eq('fingerprint move: the page registers the scrolling pane alone (precondition)',
      [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl].map((el) => DR_MODEL.hasTable(el)),
      [false, false, true]);
    const removedTablePillboxes = trackTablePillboxDetach(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);

    // The new result set: the pinned pane gains a second column, which makes
    // it pass the data test, and the scrolling pane comes back two columns
    // wide. Two elements then sit at the configured depth, and the edge rule
    // falls back outward to the wrapper.
    const labels = ['north', 'south', 'east', 'west', 'inland', 'coastal'];
    const measures = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
    const counts = ['7,318,204', '551,077', '2,140,663', '73,915', '10,428', '3,906'];
    grid.pinnedRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, labels[i]));
    grid.scrollRowEls.forEach((rowEl, i) => dgReplaceRowCells(rowEl, [measures[i], counts[i]]));

    sent.length = 0;
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });

    eq('fingerprint move: the fresh registration lands on the wrapper',
      DR_MODEL.hasTable(grid.wrapperEl), true);
    eq('fingerprint move: the wrapper becomes the active table',
      DR_MODEL.getActiveTable() === grid.wrapperEl, true);
    eq('fingerprint move: the discarded pane holds no registry entry',
      DR_MODEL.hasTable(grid.scrollPaneEl), false);
    eq('fingerprint move: the discarded pane\'s table pillbox comes off the page',
      removedTablePillboxes.length, 1);
    eq('fingerprint move: the wrapper carries a table pillbox',
      tablePillboxes.has(grid.wrapperEl), true);
    eq('fingerprint move: the move publishes one table switch',
      sent.filter((m) => m.topic === 'state:tableSwitched').length, 1);

    forgetRegisteredTable(grid.wrapperEl);
  });
})();

// --- a native table's fingerprint trips when its header row's text
// changes, and holds when a data cell's text changes. ---

(function shapeFingerprint_criterion5_aNativeTablesHeaderTextTripsTheFingerprint() {
  runPressFixture(() => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Q1' }],
      [{ tag: 'td', text: 'North' }, { tag: 'td', text: '1,482,391' }],
    ]);
    const removedTablePillboxes = registerFingerprintedTable(table);
    DR_MODEL.setActiveTable(table);
    eq('fingerprint native: registration records the header row (precondition)',
      DR_MODEL.getTableFingerprint(table), { columnCount: 2, headerTexts: ['Region', 'Q1'], isStacked: false });

    // A data cell's text changes and the header row's does not.
    table.rows[1].cells[1].innerText = '918,554';
    table.rows[1].cells[1].textContent = '918,554';
    let held = null;
    withTablePillboxDocumentMock(function () { held = revalidateTableShape(table); });
    eq('fingerprint native: a data cell change reports no switch', held.switched, false);
    eq('fingerprint native: a data cell change returns the same table',
      held.table === table, true);
    eq('fingerprint native: a data cell change takes no table pillbox off the page',
      removedTablePillboxes.length, 0);

    // The header row's text changes.
    table.rows[0].cells[1].innerText = 'Q2';
    table.rows[0].cells[1].textContent = 'Q2';
    let switched = null;
    withTablePillboxDocumentMock(function () { switched = revalidateTableShape(table); });
    eq('fingerprint native: a header text change reports a switch', switched.switched, true);
    eq('fingerprint native: the native table registers fresh', switched.table === table, true);
    eq('fingerprint native: the discard takes the old table pillbox off the page',
      removedTablePillboxes.length, 1);
    eq('fingerprint native: the fresh fingerprint carries the new header text',
      DR_MODEL.getTableFingerprint(table), { columnCount: 2, headerTexts: ['Region', 'Q2'], isStacked: false });

    forgetRegisteredTable(table);
  });
})();

// A sort that adds a sort mark to the header leaves an on table alone: it
// stays on with the same range expression and lens, and the rows in their new
// order show simplified values.
(function shapeFingerprint_aSortMarkKeepsTheOnTablesRangeExpressionAndLens() {
  runPressFixture(() => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Score' }, { tag: 'th', text: 'Value' }, { tag: 'th', text: 'Units' }],
      [{ tag: 'td', text: 'North' }, { tag: 'td', text: '1,482,391' }, { tag: 'td', text: '918,554' }, { tag: 'td', text: '55,120' }],
      [{ tag: 'td', text: 'South' }, { tag: 'td', text: '7,314' }, { tag: 'td', text: '2,905' }, { tag: 'td', text: '12,345' }],
      [{ tag: 'td', text: 'East' }, { tag: 'td', text: '8,120' }, { tag: 'td', text: '44,190' }, { tag: 'td', text: '3,006' }],
    ]);
    stubPressCellReads(table);
    registerFingerprintedTable(table);
    DR_MODEL.setTableSettings(table,
      { enabled: false, offsetTop: -1, offsetOther: -1, rangeExpr: 'B2:D4' }, 'page');
    DR_MODEL.setActiveTable(table);
    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    const before = DR_MODEL.getTableSettings(table);
    eq('sort mark: the press turns the table on with its range expression and lens (precondition)',
      [before.enabled, before.rangeExpr, before.offsetTop, before.offsetOther], [true, 'B2:D4', -1, -1]);

    const scoreHeader = table.rows[0].cells[1];
    scoreHeader.textContent = 'Score 🔽';
    scoreHeader.innerText = 'Score 🔽';
    table.rows = [table.rows[0], table.rows[1], table.rows[3], table.rows[2]];

    let outcome = null;
    withTablePillboxDocumentMock(function () { outcome = revalidateTableShape(table); });
    eq('sort mark: the sort keeps the registry entry', outcome.switched, false);
    eq('sort mark: the table stays active', DR_MODEL.getActiveTable() === table, true);
    eq('sort mark: the table stays on', DR_MODEL.isTableOn(table), true);
    const after = DR_MODEL.getTableSettings(table);
    eq('sort mark: the range expression and lens stay the same',
      [after.rangeExpr, after.offsetTop, after.offsetOther],
      [before.rangeExpr, before.offsetTop, before.offsetOther]);
    eq('sort mark: the sorted rows show simplified values',
      table.rows.slice(1).map((row) => row.cells.slice(1).map((cell) => cell.innerText)),
      [['1,500,000', '920,000', '55,000'],
        ['8,100', '44,000', '3,000'],
        ['7,300', '2,900', '12,000']]);
  });
})();

// --- A table with no recorded fingerprint compares against nothing. Only a
// first write through the registry's setters creates such an entry. ---

(function shapeFingerprint_anUnrecordedFingerprintCountsAsAMatch() {
  runPressFixture(() => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Q1' }],
      [{ tag: 'td', text: 'North' }, { tag: 'td', text: '1,482,391' }],
    ]);
    const cell = table.rows[1].cells[1];
    DR_MODEL.setTableOriginal(table, cell,
      { value: '1,482,391', pieces: [{ text: '1,482,391', written: '1,482,391' }] });
    eq('fingerprint unrecorded: the entry carries no fingerprint (precondition)',
      DR_MODEL.getTableFingerprint(table), null);

    const outcome = revalidateTableShape(table);
    eq('fingerprint unrecorded: the check reports no switch', outcome.switched, false);
    eq('fingerprint unrecorded: the check returns the same table', outcome.table === table, true);
    eq('fingerprint unrecorded: the entry\'s originals stay',
      DR_MODEL.hasTableOriginal(table, cell), true);
    DR_MODEL.unregisterTable(table);
  });
})();

// --- Nothing registering stops the action. The page returns a narrower result
// set holding no number, so the column count trips the check and every element
// of the nest then fails the data test. ---

(function shapeFingerprint_nothingRegisteringStopsThePressAndClearsTheActiveTable() {
  runPressFixture(({ sent, writes, resetWrites }) => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);

    emptyTheDatabaseQueryGridOfNumbers(grid);

    resetWrites();
    sent.length = 0;
    const rows = logRowsDuring(() => withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    }));

    eq('fingerprint recovery: the shape change writes one row',
      rows, ['Dynamic Rounding: shape change · result: none registered']);
    eq('fingerprint recovery: no element of the nest holds a registry entry',
      [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl].map((el) => DR_MODEL.hasTable(el)),
      [false, false, false]);
    eq('fingerprint recovery: the discarded table was active, so the active table clears',
      DR_MODEL.getActiveTable() === null, true);
    eq('fingerprint recovery: the sidebar is told to re-read, so it shows the unbound state (#506)',
      sent.filter((m) => m.topic === 'state:activeTableDiscarded').length, 1);
    eq('fingerprint recovery: the press stops, so it makes no settings write', writes(), 0);
  });
})();

(function shapeFingerprint_nothingRegisteringLeavesAnotherActiveTableAlone() {
  runPressFixture(({ sent }) => {
    const other = makePressTable('1,000,000');
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(other);

    emptyTheDatabaseQueryGridOfNumbers(grid);

    sent.length = 0;
    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });

    eq('fingerprint recovery: a discarded table that was not active leaves the active table alone',
      DR_MODEL.getActiveTable() === other, true);
    eq('fingerprint recovery: a discarded table that was not active sends the sidebar no re-read',
      sent.some((m) => m.topic === 'state:activeTableDiscarded'), false);
  });
})();

// The restore runs before the discard on this path too: the page shows the original
// after a recovery that registers nothing. The narrowing keeps each row's
// simplified cell, so the surviving text is the extension's own until the
// restore puts the original back, and no entry remains to restore from after.
(function shapeFingerprint_theNothingRegisteringPathLeavesThePageReadingRaw() {
  runPressFixture(() => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setActiveTable(grid.scrollPaneEl);

    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });
    const countCell = grid.scrollRowEls[1].children[1];
    eq('fingerprint restore: the press simplified the count column (precondition)',
      countCell.childNodes[0].nodeValue !== '551,077', true);

    // The page narrows every row to its count cell and empties the pinned
    // rows, so no row of the nest holds two cells and nothing registers.
    grid.pinnedRowEls.forEach((rowEl) => dgKeepRowCells(rowEl, []));
    grid.scrollRowEls.forEach((rowEl) => dgKeepRowCells(rowEl, [1]));

    withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    });

    eq('fingerprint restore: the nest holds no registry entry after the recovery',
      [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl].map((el) => DR_MODEL.hasTable(el)),
      [false, false, false]);
    eq('fingerprint restore: the surviving cell reads its raw text',
      countCell.childNodes[0].nodeValue, '551,077');
    eq('fingerprint restore: the surviving cell carries no simplified marker',
      countCell.classList.contains('dr-ext-rounded'), false);
  });
})();

// --- A press on an off table whose shape changed turns it on under its kept
// settings, with a blank range expression. The press still simplifies once. ---

(function shapeFingerprint_aShapeChangeOnAPressKeepsTheSettings() {
  runPressFixture(({ sent }) => {
    const grid = makeDatabaseQueryGrid();
    registerFingerprintedTable(grid.scrollPaneEl);
    DR_MODEL.setTableSettings(grid.scrollPaneEl,
      { enabled: false, offsetTop: -2, rangeExpr: 'B2' }, 'page');
    DR_MODEL.setActiveTable(grid.scrollPaneEl);
    grid.scrollRowEls.forEach((rowEl, i) => dgAppendRowCell(rowEl, String((i + 1) * 101)));

    sent.length = 0;
    const rows = logRowsDuring(() => withTablePillboxDocumentMock(function () {
      DR_BUS.publish('intent:toggleTable', { table: grid.scrollPaneEl });
    }));
    const fresh = DR_MODEL.getActiveTable();

    eq('fingerprint move: beside the press\'s settings change row, the shape change writes one row and no unregister row',
      rows.filter((text) => !/settings change/.test(text)),
      ['Dynamic Rounding: shape change · result: registered']);
    eq('fingerprint move: the fresh table holds the kept settings with the press\'s on and a blank range expression',
      fresh && DR_MODEL.getTableSettings(fresh), Object.assign({}, DR_DEFAULTS, { enabled: true, offsetTop: -2 }));
    eq('fingerprint move: a shape change still runs exactly one apply',
      sent.filter((m) => m.topic === 'state:rangeOk' || m.topic === 'state:rangeError').length, 1);
    eq('fingerprint move: a shape change publishes the table switch once',
      sent.filter((m) => m.topic === 'state:tableSwitched').length, 1);
    const notices = sent.filter((m) => m.topic === 'state:settingsChanged');
    eq('fingerprint move: the shape change sends a settings notice with the kept settings, and the press sends one with its on',
      notices.map((m) => [m.source, m.settings.enabled, m.settings.offsetTop, m.settings.rangeExpr]),
      [['page', false, -2, ''], ['page', true, -2, '']]);

    if (fresh) forgetRegisteredTable(fresh);
  });
})();

// --- A sidebar apply on a table the page refilled. The switch leads, then the
// shape change's settings notice, then the apply's own. The sidebar answers
// each with a redraw read, which the content script answers after the whole
// apply, so no notice redraws the controls to values from before it. ---

(function issue328_aSidebarApplyOnARefilledTableEndsWithTheWrittenSettings() {
  runPressFixture(({ sent }) => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'th', text: 'Region' }, { tag: 'th', text: 'Q1' }],
      [{ tag: 'td', text: 'North' }, { tag: 'td', text: '1,482,391' }],
    ]);
    registerFingerprintedTable(table);
    DR_MODEL.setTableSettings(table, { offsetTop: -2, rangeExpr: 'B2' }, 'page');
    DR_MODEL.setActiveTable(table);

    table.rows[0].cells[1].innerText = 'Q2';
    table.rows[0].cells[1].textContent = 'Q2';
    const written = Object.assign({}, DR_DEFAULTS, { offsetTop: 1, rangeExpr: 'C3' });

    sent.length = 0;
    withCreateTreeWalker(function () {
      withTablePillboxDocumentMock(function () {
        askContentScript({ topic: 'request:applySettings', settings: written });
      });
    });

    const sequence = sent
      .filter((m) => m.topic === 'state:settingsChanged' || m.topic === 'state:tableSwitched')
      .map((m) => (m.topic === 'state:tableSwitched'
        ? 'switched'
        : 'settings source=' + m.source + ' offsetTop=' +
          m.settings.offsetTop + ' range=' + m.settings.rangeExpr));
    eq('refilled apply: the switch leads, and the apply sends the last settings notice',
      sequence, [
        'switched',
        'settings source=page offsetTop=-2 range=',
        'settings source=sidebar offsetTop=1 range=C3',
      ]);
    eq('refilled apply: the table stays the active one',
      DR_MODEL.getActiveTable() === table, true);
    eq('refilled apply: the table holds the written settings',
      DR_MODEL.getTableSettings(table), written);

    // The sidebar sends every control's value, so a lens change alone still
    // carries the range expression written for the replaced columns.
    table.rows[0].cells[1].innerText = 'Q3';
    table.rows[0].cells[1].textContent = 'Q3';
    withCreateTreeWalker(function () {
      withTablePillboxDocumentMock(function () {
        askContentScript({ topic: 'request:applySettings', settings: Object.assign({}, written, { offsetTop: 0 }) });
      });
    });
    eq('refilled apply: a range expression the table held before the change becomes blank',
      DR_MODEL.getTableSettings(table), Object.assign({}, written, { offsetTop: 0, rangeExpr: '' }));

    forgetRegisteredTable(table);
  });
})();

// --- application model: the error state ---
//
// The live model is a singleton every earlier test has written to, so these
// tests build a fresh one: the settings contract, the bus, and the model,
// evaluated together in their own context.

(function appModelErrorState() {
  const { model, bus } = makeIsolatedModel();
  const empty = { hasError: false, count: 0, rows: [] };
  eq('error state: a fresh model holds no error', model.getErrorState(), empty);

  const published = [];
  bus.subscribe('state:errorRecorded', (payload) => { published.push(payload); });
  const row = { at: '2026-09-17T16:00:00.000Z', level: 'warn', text: 'probe row', stack: 'at probe' };
  model.recordError(row);
  eq('error state: one recorded row reads as an error, with a count of 1',
    { hasError: model.getErrorState().hasError, count: model.getErrorState().count },
    { hasError: true, count: 1 });
  eq('error state: the recorded row keeps its time, level, text, and stack trace',
    model.getErrorState().rows[0], row);
  eq('error state: recording publishes the whole error state as a state change',
    published, [{ errorState: { hasError: true, count: 1, rows: [row] } }]);

  const read = model.getErrorState();
  read.rows[0].text = 'mutated';
  read.rows.push({});
  eq('error state: a change to the rows a read returned leaves the stored rows unchanged',
    model.getErrorState().rows, [row]);

  for (let i = 0; i < 60; i++) {
    model.recordError({ at: 'x', level: 'warn', text: 'row ' + i, stack: null });
  }
  eq('error state: the rows hold at most 50 while the count keeps counting',
    { rows: model.getErrorState().rows.length, count: model.getErrorState().count },
    { rows: 50, count: 61 });
  eq('error state: the newest row survives the limit',
    model.getErrorState().rows[49].text, 'row 59');

  eq('bus: state:errorRecorded is a same-context state-change topic',
    DR_BUS.TOPICS['state:errorRecorded'], { family: 'state-change', route: null });
})();

// --- controller: the log buffer feeds the error state ---
//
// Every warn or error row the content script records is an extension error:
// the controller's row listener writes it into the model's error state, and
// debug rows, info rows, and quiet rows stay out. Every failure the
// extension records today is a warn row, and the extension error page lists
// warn output beside errors.
// These run against the live model and log buffer, so every count is
// relative.

(function controllerRoutesErrorRows() {
  const before = DR_MODEL.getErrorState().count;
  const origError = console.error;
  console.error = () => {};
  try {
    DR_LOG.warn('controller error probe');
    const afterWarn = DR_MODEL.getErrorState();
    eq('controller: a warn row lands in the model\'s error state',
      { count: afterWarn.count, hasError: afterWarn.hasError,
        text: afterWarn.rows.slice(-1)[0] && afterWarn.rows.slice(-1)[0].text },
      { count: before + 1, hasError: true, text: 'controller error probe' });
    eq('controller: the recorded row carries the stack trace of the call that logged it',
      /controllerRoutesErrorRows/.test((afterWarn.rows.slice(-1)[0] || {}).stack || ''), true);
    DR_LOG.error('controller error-level probe');
    eq('controller: an error row lands in the model\'s error state',
      DR_MODEL.getErrorState().count, before + 2);
    DR_LOG.debug('controller debug probe');
    DR_LOG.info('controller info probe');
    eq('controller: debug and info rows stay out of the error state',
      DR_MODEL.getErrorState().count, before + 2);
    const published = [];
    const off = DR_BUS.subscribe('state:errorRecorded', (payload) => { published.push(payload); });
    DR_LOG.warnErrorQuietly('controller quiet probe', new Error('x'));
    off();
    eq('controller: a quiet warn row stays out of the error state, and the model publishes no error state',
      [DR_MODEL.getErrorState().count, published.length], [before + 2, 0]);
  } finally {
    console.error = origError;
  }
})();

// --- The responders answer through the bus ---
//
// The redraw read carries a rule the source assertions above cannot see:
// with no table active it answers the shipped defaults beside a pair of nulls
// rather than nothing, because the sidebar reads a null samples field as the
// unbound state. This drives the content script's own bus listener the way Chrome
// does, in an isolated eval so the shared-scope model stays untouched.
(function movedRespondersAnswerThroughTheBus() {
  const capturedListeners = [];
  function fire(message) {
    let answer;
    for (const fn of capturedListeners) fn(message, {}, (r) => { answer = r; });
    return answer;
  }

  const saved = { chrome: global.chrome, document: global.document, window: global.window };
  global.chrome = {
    runtime: {
      onMessage: { addListener(fn) { capturedListeners.push(fn); } },
      sendMessage: () => {},
      lastError: null,
    },
  };
  global.document = {
    addEventListener: () => {},
    querySelectorAll: () => [],
    readyState: 'complete',
    body: { appendChild: () => {}, observe: () => {} },
  };
  global.window = {
    addEventListener: () => {},
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
  };
  try {
    eval(contentScriptBundle);
  } catch (e) {
    // Module-level code may fail in the stub environment; the bus's listener
    // registers before any dynamic code runs.
  } finally {
    global.chrome = saved.chrome;
    global.document = saved.document;
    global.window = saved.window;
  }

  eq('moved responders: the bus listener was captured', capturedListeners.length, 1);
  if (capturedListeners.length === 0) return;

  // Nothing has been right-clicked in this isolated model.
  eq('moved responders: no active table answers the shipped defaults, a pair of nulls, and no figures',
    fire({ topic: 'request:activeTable' }),
    { settings: Object.assign({}, DR_DEFAULTS), samples: null, maxMag: null, lensMetrics: null });
})();

// The redraw read takes the settings, the lens preview, and the figures from
// one active table, and holds no bound field: the sidebar reads bound from the
// samples.
(function redrawReadAnswersFromTheActiveTable() {
  runPressFixture(() => {
    DR_MODEL.setActiveTable(null);
    eq('redraw read: with no table active the answer holds the shipped defaults, null samples, and no figures',
      askContentScript({ topic: 'request:activeTable' }),
      { settings: Object.assign({}, DR_DEFAULTS), samples: null, maxMag: null, lensMetrics: null });

    const table = makePressTable('4,236,000');
    DR_MODEL.setTableSettings(table, { offsetTop: -1, simplifyFirstColumn: true }, 'page');
    DR_MODEL.setActiveTable(table);
    let answer;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    eq('redraw read: the answer holds exactly the settings, the samples, the max magnitude, and the figures',
      answer && Object.keys(answer).sort(), ['lensMetrics', 'maxMag', 'samples', 'settings']);
    eq('redraw read: the settings are the active table\'s',
      answer && answer.settings, DR_MODEL.getTableSettings(table));
    let expected;
    withCreateTreeWalker(() => { expected = extractPreviewSamples(table); });
    eq('redraw read: the samples and max magnitude are the active table\'s lens preview',
      answer && [answer.samples, answer.maxMag], [expected.samples, expected.maxMag]);
    eq('redraw read: an active table that holds a number answers samples, so the sidebar binds',
      answer && answer.samples !== null && answer.samples.top.length > 0, true);
  });
})();

// ===========================================================================
// The active table's lens metrics
//
// The figures come from the dataset under the table's live settings: each
// number stretch, zero included, beside the value the shared set-aware
// rounding function returns. The first two expected records are the sprint's
// first worked dataset at both lenses; the rest are computed with that
// function at num_top 1.
// ===========================================================================

// 1,900,000; 2,050,000; 1,900,000; 3,400,000; 7,350,000; 7,150,000.
const LENS_METRICS_HALF = {
  roundingError: 0.02736842105263158,
  distinctValues: { original: 5, simplified: 4 },
  significantDigits: { original: 2.5, simplified: 1.3333333333333333 },
};
const LENS_METRICS_QUARTER = {
  roundingError: 0.023157894736842106,
  distinctValues: { original: 5, simplified: 3 },
  significantDigits: { original: 2.5, simplified: 1.8333333333333333 },
};
// 4,236,000 in the top band at -1 and 8,120 in the other band at 0.
const LENS_METRICS_BANDS = {
  roundingError: 0.008510598192322555,
  distinctValues: { original: 2, simplified: 2 },
  significantDigits: { original: 3.5, simplified: 1.5 },
};
// 0 in a cell with words and 1,005: the zero counts as one significant digit.
const LENS_METRICS_ZERO = {
  roundingError: 0.004975124378109453,
  distinctValues: { original: 2, simplified: 2 },
  significantDigits: { original: 2.5, simplified: 1 },
};
// 8,584,629; 100; 1,234,567; 200, then the first cell rewritten to 9,876,543.
const LENS_METRICS_GRID_BEFORE = {
  roundingError: 0.032506352668202114,
  distinctValues: { original: 4, simplified: 4 },
  significantDigits: { original: 4, simplified: 1.25 },
};
const LENS_METRICS_GRID_AFTER = {
  roundingError: 0.03222129324721165,
  distinctValues: { original: 4, simplified: 4 },
  significantDigits: { original: 4, simplified: 1 },
};

// A settings apply on an off table leaves the pass that writes nothing to the
// next redraw read, so the figures for the new lens arrive on the answer, and
// the lens metrics notice stays quiet: the answer already carries them.
(function lensMetrics_offTableRedrawAnswersTheFiguresForTheNewLens() {
  runPressFixture(({ sent }) => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: '1,900,000' }, { tag: 'td', text: '2,050,000' }, { tag: 'td', text: '1,900,000' }],
      [{ tag: 'td', text: '3,400,000' }, { tag: 'td', text: '7,350,000' }, { tag: 'td', text: '7,150,000' }],
    ]);
    const switches = { simplifyFirstRow: true, simplifyFirstColumn: true };
    DR_MODEL.setActiveTable(table);
    askContentScript({ topic: 'request:applySettings',
      settings: Object.assign({}, DR_DEFAULTS, switches, { offsetTop: -0.5, offsetOther: -0.5 }) });
    eq('lens metrics: the table stays off after the settings apply', DR_MODEL.isTableOn(table), false);

    sent.length = 0;
    let answer;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    eq('lens metrics: the redraw read on an off table answers the figures at -0.5',
      answer && answer.lensMetrics, LENS_METRICS_HALF);
    eq('lens metrics: the model holds the figures the answer carries',
      DR_MODEL.getActiveLensMetrics(), LENS_METRICS_HALF);
    eq('lens metrics: the redraw read publishes no lens metrics notice',
      sent.filter((message) => message.topic === 'state:lensMetricsChanged').length, 0);

    askContentScript({ topic: 'request:applySettings',
      settings: Object.assign({}, DR_DEFAULTS, switches, { offsetTop: -0.25, offsetOther: -0.25 }) });
    sent.length = 0;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    eq('lens metrics: the next redraw read answers the figures at -0.25',
      answer && answer.lensMetrics, LENS_METRICS_QUARTER);
    eq('lens metrics: the second redraw read publishes no lens metrics notice',
      sent.filter((message) => message.topic === 'state:lensMetricsChanged').length, 0);
  });
})();

// The pairs use the table's own band rule: the top-band number rounds under
// offset_top and the other-band number under offset_other. Rounding both under
// offset_top would give the other band 2.0 significant digits, not 1.5.
(function lensMetrics_otherBandRoundsUnderOffsetOther() {
  runPressFixture(() => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: '4,236,000' }, { tag: 'td', text: '8,120' }],
    ]);
    DR_MODEL.setActiveTable(table);
    askContentScript({ topic: 'request:applySettings',
      settings: Object.assign({}, DR_DEFAULTS,
        { simplifyFirstRow: true, simplifyFirstColumn: true, offsetTop: -1, offsetOther: 0 }) });
    let answer;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    eq('lens metrics: a number in the other band rounds under offset_other',
      answer && answer.lensMetrics, LENS_METRICS_BANDS);
  });
})();

// The dataset holds every number stretch the table rounds, zero included.
(function lensMetrics_aZeroInACellWithWordsJoinsTheDataset() {
  runPressFixture(() => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'Total 0 units' }, { tag: 'td', text: '1,005' }],
    ]);
    DR_MODEL.setActiveTable(table);
    askContentScript({ topic: 'request:applySettings',
      settings: Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true, simplifyFirstColumn: true }) });
    let answer;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    eq('lens metrics: a zero in a cell with words joins the dataset with one significant digit',
      answer && answer.lensMetrics, LENS_METRICS_ZERO);
  });
})();

// A table whose dataset is empty answers no figures, and the model holds none.
(function lensMetrics_anEmptyDatasetAnswersNoFigures() {
  runPressFixture(() => {
    const table = makeTablePillboxTestTable([
      [{ tag: 'td', text: 'hello' }, { tag: 'td', text: 'world' }],
    ]);
    DR_MODEL.setActiveTable(table);
    let answer;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    eq('lens metrics: a table with no numbers answers no figures', answer && answer.lensMetrics, null);
    eq('lens metrics: the model holds no figures for an empty dataset',
      DR_MODEL.getActiveLensMetrics(), null);
  });
})();

// A re-apply pass sends no settings notice, so the model publishes the lens
// metrics notice when the figures change. The observer collapses a burst into
// one pass, so a burst publishes once. The sidebar answers the notice with one
// redraw read, which stores the figures and publishes no second notice.
(function lensMetrics_aReapplyBurstPublishesOnceAndItsRedrawReadPublishesNone() {
  let ctx;
  try {
    runPressFixture(({ sent }) => {
      ctx = setupVirtGrid([
        ['8584629', '100'],
        ['1234567', '200'],
      ], { enabled: true });
      const { grid, pendingTimers } = ctx;
      DR_MODEL.setActiveTable(grid.wrapperEl);
      askContentScript({ topic: 'request:activeTable' });
      eq('lens metrics: the model holds the figures before the page changes',
        DR_MODEL.getActiveLensMetrics(), LENS_METRICS_GRID_BEFORE);

      // The page rewrites an intact cell to a new value.
      grid.cellEls[0].childNodes[0].nodeValue = '9876543';
      sent.length = 0;
      const observer = ctx.capturedObserver;
      observer.trigger([{ type: 'characterData' }]);
      observer.trigger([{ type: 'characterData' }]);
      observer.trigger([{ type: 'characterData' }]);
      flushTimers(pendingTimers);

      eq('lens metrics: a re-apply pass changes the model figures to the new data',
        DR_MODEL.getActiveLensMetrics(), LENS_METRICS_GRID_AFTER);
      const notices = sent.filter((message) => message.topic === 'state:lensMetricsChanged');
      eq('lens metrics: the burst publishes one lens metrics notice', notices.length, 1);

      // The open sidebar's redraw read on that notice.
      const answer = askContentScript({ topic: 'request:activeTable' });
      eq('lens metrics: the redraw read after the burst answers the new figures',
        answer && answer.lensMetrics, LENS_METRICS_GRID_AFTER);
      eq('lens metrics: the redraw read after the burst answers preview samples from the new data',
        answer && answer.samples.top.map((sample) => sample.num), [9876543]);
      eq('lens metrics: the redraw read after the burst publishes no second lens metrics notice',
        sent.filter((message) => message.topic === 'state:lensMetricsChanged').length, 1);
    });
  } finally {
    restoreVirtGridGlobals(ctx);
  }
})();

// The figures belong to the active table alone: a pass on another table
// publishes nothing, and a table switch drops the previous table's figures.
(function lensMetrics_aPassOnAnInactiveTablePublishesNothing() {
  runPressFixture(({ sent }) => {
    const activeTable = makeTablePillboxTestTable([[{ tag: 'td', text: '1,234,567' }]]);
    const otherTable = makeTablePillboxTestTable([[{ tag: 'td', text: '9,876,543' }]]);
    const switches = { simplifyFirstRow: true, simplifyFirstColumn: true };
    roundTableUnder(activeTable, Object.assign({}, DR_DEFAULTS, switches));
    roundTableUnder(otherTable, Object.assign({}, DR_DEFAULTS, switches));
    DR_MODEL.setActiveTable(activeTable);
    let answer;
    withCreateTreeWalker(() => { answer = askContentScript({ topic: 'request:activeTable' }); });
    const activeFigures = answer.lensMetrics;
    eq('lens metrics: the active table answers figures (setup)', activeFigures !== null, true);

    otherTable._cells[0].childNodes[0].nodeValue = '3,253,708';
    sent.length = 0;
    reapplyRounding(otherTable);
    eq('lens metrics: the pass on the inactive table ran', otherTable._cells[0].innerText, '3,500,000');
    eq('lens metrics: a re-apply pass on a table that is not active publishes no lens metrics notice',
      sent.filter((message) => message.topic === 'state:lensMetricsChanged').length, 0);
    eq('lens metrics: the model keeps the active table\'s figures',
      DR_MODEL.getActiveLensMetrics(), activeFigures);

    DR_MODEL.setActiveTable(otherTable);
    eq('lens metrics: a table switch drops the previous table\'s figures',
      DR_MODEL.getActiveLensMetrics(), null);
    let after;
    withCreateTreeWalker(() => { after = askContentScript({ topic: 'request:activeTable' }); });
    eq('lens metrics: after a table switch the model holds the new active table\'s figures alone',
      DR_MODEL.getActiveLensMetrics(), after.lensMetrics);
    eq('lens metrics: the new figures are not the previous table\'s',
      JSON.stringify(DR_MODEL.getActiveLensMetrics()) === JSON.stringify(activeFigures), false);
  });
})();

// --- Test 10: a shape change during a pass. The table registers fresh and
// stays on; the active table changes only when the changed table was the
// active one. ---
(function rewrite10_aShapeChangeDuringAPassRegistersFresh() {
  eachRewriteKind(RW_KINDS, (kind, page, build) => {
    const header = ['Region', 'Q1', 'Q2'];
    const settings = Object.assign({}, RW_OPTS, { simplifyFirstRow: false, enabled: true });
    const rows = [['North', '1,234', '5,678'], ['South', '2,468', '3,579']];
    const active = build(rows, { header });
    const other = build(rows, { header });
    const savedActive = DR_MODEL.getActiveTable();
    let switches = 0;
    const unsubscribe = DR_BUS.subscribe('state:tableSwitched', () => { switches++; });
    try {
      withTablePillboxDocumentMock(() => {
        registerDataTable(active.table);
        registerDataTable(other.table);
        DR_MODEL.setTableSettings(active.table, settings, 'page');
        DR_MODEL.setActiveTable(active.table);
        applyTableSettings(active.table);
        roundTableUnder(other.table, settings);

        other.headerWrite(2, 'Q3');
        page.settle();
        eq(`#421 shape change (${kind}): a change on the inactive table leaves the active table alone`,
          { selected: DR_MODEL.getActiveTable() === active.table, switches }, { selected: true, switches: 0 });
        eq(`#421 shape change (${kind}): the changed table registers fresh with the new header`,
          (DR_MODEL.getTableFingerprint(other.table) || {}).headerTexts, ['Region', 'Q1', 'Q3']);
        eq(`#421 shape change (${kind}): the changed table stays simplified, under its own settings`,
          { rounded: showsSimplified(other.table), texts: other.rowTexts(),
            settings: DR_MODEL.getTableSettings(other.table) },
          { rounded: true, texts: [['North', '1,200', '5,700'], ['South', '2,500', '3,600']],
            settings });

        active.headerWrite(2, 'Q3');
        page.settle();
        eq(`#421 shape change (${kind}): a change on the active table moves the active table to the fresh entry`,
          { selected: DR_MODEL.getActiveTable() === active.table, switches }, { selected: true, switches: 1 });
        eq(`#421 shape change (${kind}): the active table stays simplified, under its own settings`,
          { rounded: showsSimplified(active.table), texts: active.rowTexts(),
            settings: DR_MODEL.getTableSettings(active.table) },
          { rounded: true, texts: [['North', '1,200', '5,700'], ['South', '2,500', '3,600']],
            settings });
      });
    } finally {
      unsubscribe();
      DR_MODEL.setActiveTable(null);
      DR_MODEL.setActiveTable(savedActive);
    }
  });
})();

// A page that changes a table's columns: it drops one column and draws another
// in its place, and the cells of the columns that stay survive the change.
const COLUMN_CHANGE_ROWS = [['North', '1,234', '5,678'], ['South', '2,468', '3,579']];
const COLUMN_CHANGE_SETTINGS = Object.assign({}, DR_DEFAULTS, {
  simplifyFirstRow: true, simplifyDates: false, simplifyTimes: true,
  dateGranularity: 'decade', timeGranularity: 'minute', offsetTop: -1, offsetOther: 0,
});

function eachColumnChange(settings, run, rows = COLUMN_CHANGE_ROWS) {
  eachRewriteKind(RW_KINDS, (kind, page, build) => {
    const drawn = build(rows, { header: ['Region', 'Q1', 'Q2'] });
    const other = build(COLUMN_CHANGE_ROWS, { header: ['Region', 'Q1', 'Q2'] });
    const savedActive = DR_MODEL.getActiveTable();
    const changeColumns = () => {
      drawn.headerWrite(2, 'Q3');
      drawn.redraw(0, 2, '98,765');
      drawn.redraw(1, 2, '87,654');
    };
    try {
      withTablePillboxDocumentMock(() => {
        registerDataTable(drawn.table);
        registerDataTable(other.table);
        DR_MODEL.setActiveTable(drawn.table);
        writeTableSettings(drawn.table, settings, 'page');
        run({ kind, page, drawn, other, changeColumns });
      });
    } finally {
      DR_MODEL.setActiveTable(savedActive);
    }
  });
}

(function columnChange_anOnTableStaysOnAndAPressRestoresThePagesText() {
  eachColumnChange(Object.assign({}, COLUMN_CHANGE_SETTINGS, { enabled: true, rangeExpr: 'B2:B3' }),
    ({ kind, page, drawn, changeColumns }) => {
      eq(`column change (${kind}): the range expression limits the first simplification (precondition)`,
        drawn.rowTexts(), [['North', '1,200', '5,678'], ['South', '2,500', '3,579']]);
      changeColumns();
      page.settle();
      eq(`column change (${kind}): an on table keeps every setting but the range expression`,
        DR_MODEL.getTableSettings(drawn.table),
        Object.assign({}, COLUMN_CHANGE_SETTINGS, { enabled: true }));
      eq(`column change (${kind}): every column rounds, under a max magnitude computed again`,
        [drawn.rowTexts(), DR_MODEL.getTableMaxMagnitude(drawn.table)],
        [[['North', '1,000', '99,000'], ['South', '2,000', '88,000']], 4]);

      drawn.write(0, 2, '76,543');
      page.settle();
      eq(`column change (${kind}): a value the page writes after the change rounds`,
        drawn.text(0, 2), '77,000');

      DR_BUS.publish('intent:toggleTable', { table: drawn.table });
      eq(`column change (${kind}): a press then turns the table off, and every cell shows the page's text`,
        [DR_MODEL.isTableOn(drawn.table), drawn.rowTexts()],
        [false, [['North', '1,234', '76,543'], ['South', '2,468', '87,654']]]);
    });
})();

(function columnChange_anOffTableStaysOffAndKeepsItsLens() {
  eachColumnChange(Object.assign({}, COLUMN_CHANGE_SETTINGS, { rangeExpr: 'B2:B3' }),
    ({ kind, drawn, changeColumns }) => {
      changeColumns();
      const answer = askContentScript({ topic: 'request:activeTable' });
      eq(`column change (${kind}): an off table stays off and keeps every setting but the range expression`,
        answer.settings, COLUMN_CHANGE_SETTINGS);
      eq(`column change (${kind}): an off table shows the page's text`,
        [showsSimplified(drawn.table), drawn.rowTexts()],
        [false, [['North', '1,234', '98,765'], ['South', '2,468', '87,654']]]);
    });
})();

// The sidebar shows the active table alone, so a column change on another
// table sends it no table switch and no range status. The changed table's own
// table pillbox still shows on.
(function columnChange_onATableThatIsNotActiveLeavesTheSidebarAsItWas() {
  eachColumnChange(Object.assign({}, COLUMN_CHANGE_SETTINGS, { enabled: true }),
    ({ kind, page, drawn, other, changeColumns }) => {
      DR_MODEL.setActiveTable(other.table);
      writeTableSettings(other.table, { offsetTop: -2, rangeExpr: 'C2' }, 'page');
      const before = askContentScript({ topic: 'request:activeTable' });
      const published = [];
      const offs = ['state:tableSwitched', 'state:activeTableDiscarded', 'state:rangeOk', 'state:rangeError']
        .map((topic) => DR_BUS.subscribe(topic, () => published.push(topic)));
      try {
        changeColumns();
        page.settle();
      } finally {
        offs.forEach((off) => off());
      }
      eq(`column change (${kind}): the inactive table stays on (precondition)`,
        [DR_MODEL.isTableOn(drawn.table), drawn.text(0, 2)], [true, '99,000']);
      eq(`column change (${kind}): the inactive table's table pillbox shows on`,
        tablePillboxes.get(drawn.table).getAttribute('aria-pressed'), 'true');
      eq(`column change (${kind}): the active table stays active, and no notice of a switch or a range status goes out`,
        [DR_MODEL.getActiveTable() === other.table, published], [true, []]);
      eq(`column change (${kind}): the sidebar's redraw read answers the same values`,
        askContentScript({ topic: 'request:activeTable' }), before);
    });
})();

// The pulse answers a toggle or an apply, so a page that changes its columns
// on every scroll never flashes the table.
(function columnChange_showsNoPulse() {
  eachColumnChange(Object.assign({}, COLUMN_CHANGE_SETTINGS, { enabled: true }),
    ({ kind, page, drawn, changeColumns }) => {
      const flashed = () => drawn.table.classList.contains('dr-ext-active-flash');
      changeColumns();
      page.settle();
      eq(`column change (${kind}): the table stays on and shows no pulse`,
        [DR_MODEL.isTableOn(drawn.table), flashed()], [true, false]);
      DR_BUS.publish('intent:toggleTable', { table: drawn.table });
      eq(`column change (${kind}): a press shows the pulse`, flashed(), true);
    });
})();

// A page that takes the last column out of an on table and later puts the same
// cells back. takeOut returns the cells it took, the header cell first.
const RETURNING_COLUMN_ROWS = [['North', '1,234', '98,765'], ['South', '2,468', '87,654']];

function eachReturningColumn(run) {
  const settings = Object.assign({}, COLUMN_CHANGE_SETTINGS, { enabled: true });
  eachColumnChange(settings, ({ kind, page, drawn }) => {
    const rowEls = drawn.table.querySelectorAll('tr, [role="row"]');
    const takeOut = () => rowEls.map((rowEl) => {
      const cell = rowEl.children[2];
      rwSetChildren(rowEl, rowEl.children.slice(0, 2));
      cell.parentNode = null;
      cell.parentElement = null;
      return cell;
    });
    const putBack = (cells) => rowEls.forEach((rowEl, r) => rwSetChildren(rowEl, rowEl.children.concat([cells[r]])));
    const press = () => DR_BUS.publish('intent:toggleTable', { table: drawn.table });
    run({ kind, page, drawn, takeOut, putBack, press });
  }, RETURNING_COLUMN_ROWS);
}

(function returningColumn_roundsFromItsOriginalsAndTurnsOffToThePagesText() {
  eachReturningColumn(({ kind, page, drawn, takeOut, putBack, press }) => {
    const cells = takeOut();
    page.settle();
    eq(`returning column (${kind}): the table stays on with the column out, and the cells outside keep their simplified text (precondition)`,
      [drawn.rowTexts(), cells.map((cell) => cell.textContent)],
      [[['North', '1,200'], ['South', '2,500']], ['Q2', '99,000', '88,000']]);
    putBack(cells);
    page.settle();
    eq(`returning column (${kind}): the cells that come back show the values their originals round to`,
      drawn.rowTexts(), [['North', '1,000', '99,000'], ['South', '2,000', '88,000']]);
    writeTableSettings(drawn.table, { offsetTop: -2 }, 'page');
    eq(`returning column (${kind}): a lens change rounds the cells that come back from their originals`,
      drawn.rowTexts(), [['North', '1,000', '98,800'], ['South', '2,000', '87,700']]);
    press();
    eq(`returning column (${kind}): turning the table off shows the page's text in every cell`,
      [DR_MODEL.isTableOn(drawn.table), drawn.rowTexts()], [false, RETURNING_COLUMN_ROWS]);
  });
})();

(function returningColumn_outAcrossTwoShapeChangesKeepsItsOriginals() {
  eachReturningColumn(({ kind, page, drawn, takeOut, putBack, press }) => {
    const cells = takeOut();
    page.settle();
    drawn.headerWrite(1, 'Q3');
    page.settle();
    putBack(cells);
    page.settle();
    press();
    eq(`returning column (${kind}): a second shape change while the column is out, then the column back and the table off, shows the page's text`,
      drawn.rowTexts(), RETURNING_COLUMN_ROWS);
  });
})();

(function returningColumn_aCellThePageRewritesWhileOutKeepsThePagesNewText() {
  eachReturningColumn(({ kind, page, drawn, takeOut, putBack, press }) => {
    const cells = takeOut();
    page.settle();
    rwTextNodesOf(cells[1])[0].nodeValue = '76,543';
    putBack(cells);
    page.settle();
    eq(`returning column (${kind}): a cell rewritten while out rounds from the page's new text`,
      drawn.text(0, 2), '77,000');
    press();
    eq(`returning column (${kind}): a cell rewritten while out shows the page's new text once the table is off`,
      drawn.rowTexts(), [['North', '1,234', '76,543'], ['South', '2,468', '87,654']]);
  });
})();

(function returningColumn_backAfterTheTableTurnedOffRecoversOnTheNextPress() {
  eachReturningColumn(({ kind, page, drawn, takeOut, putBack, press }) => {
    const cells = takeOut();
    page.settle();
    press();
    putBack(cells);
    page.settle();
    press();
    eq(`returning column (${kind}): the press after a return to an off table turns it on, and every value rounds from its original`,
      [DR_MODEL.isTableOn(drawn.table), drawn.rowTexts()],
      [true, [['North', '1,000', '99,000'], ['South', '2,000', '88,000']]]);
    press();
    eq(`returning column (${kind}): the press after that shows the page's text in every cell`,
      [DR_MODEL.isTableOn(drawn.table), drawn.rowTexts()], [false, RETURNING_COLUMN_ROWS]);
  });
})();

const CLASS_RESET_SETTINGS = Object.assign({}, COLUMN_CHANGE_SETTINGS, { enabled: true });

function resetMarkerClass(drawn) {
  drawn.table.querySelectorAll('tr, [role="row"]')
    .forEach((row) => row.children[2].classList.remove('dr-ext-rounded'));
}

// A page that resets a column's marker class: the restore still finds those
// cells by their stored originals, so turning the table off shows the page's
// text exactly.
(function restore_aMarkerClassResetColumnShowsThePagesTextWhenTheTableTurnsOff() {
  eachColumnChange(CLASS_RESET_SETTINGS, ({ kind, drawn }) => {
    eq(`marker class reset (${kind}): the table is simplified before the page resets the marker class (precondition)`,
      drawn.rowTexts()[0][2] !== COLUMN_CHANGE_ROWS[0][2], true);
    resetMarkerClass(drawn);
    DR_BUS.publish('intent:toggleTable', { table: drawn.table });
    eq(`marker class reset (${kind}): turning the table off shows every cell's page text`,
      drawn.rowTexts(), COLUMN_CHANGE_ROWS);
  });
})();

// The same reset on a column the page then takes out, lets the pass run, and
// puts back.
(function restore_aMarkerClassResetColumnThatGoesAndComesBackShowsThePagesTextWhenTheTableTurnsOff() {
  eachReturningColumn(({ kind, page, drawn, takeOut, putBack, press }) => {
    resetMarkerClass(drawn);
    const cells = takeOut();
    page.settle();
    putBack(cells);
    page.settle();
    press();
    eq(`marker class reset returning column (${kind}): turning the table off shows every cell's page text`,
      drawn.rowTexts(), RETURNING_COLUMN_ROWS);
  });
})();

// A cell whose marker class the page resets and whose text the page rewrites
// keeps the page's new text when the table turns off, and its record goes.
(function restore_aMarkerClassResetRewrittenCellKeepsThePagesText() {
  eachColumnChange(CLASS_RESET_SETTINGS, ({ kind, drawn }) => {
    const cell = drawn.cell(0, 2);
    cell.classList.remove('dr-ext-rounded');
    drawn.write(0, 2, '76,543');
    DR_BUS.publish('intent:toggleTable', { table: drawn.table });
    eq(`marker class reset rewrite (${kind}): the rewritten cell keeps the page's text`,
      cell.textContent, '76,543');
    eq(`marker class reset rewrite (${kind}): the rewritten cell keeps no record`,
      DR_MODEL.hasTableOriginal(drawn.table, cell), false);
    eq(`marker class reset rewrite (${kind}): the other cells show the page's text`,
      drawn.rowTexts(), COLUMN_CHANGE_ROWS.map((row, r) => [row[0], row[1], r === 0 ? '76,543' : row[2]]));
  });
})();

// A cell that carries the marker class and has no record keeps its text and
// its marker class through a restore.
(function restore_aMarkedCellWithNoRecordKeepsItsTextAndMarkerClass() {
  eachColumnChange(CLASS_RESET_SETTINGS, ({ kind, drawn }) => {
    const cell = drawn.cell(0, 0);
    cell.classList.add('dr-ext-rounded');
    DR_BUS.publish('intent:toggleTable', { table: drawn.table });
    eq(`marked cell with no record (${kind}): its text stays`, cell.textContent, 'North');
    eq(`marked cell with no record (${kind}): its marker class stays`,
      cell.classList.contains('dr-ext-rounded'), true);
  });
})();

// A cell whose patch lands nothing counts as left as written for a text
// mismatch, on both table kinds. The native cell's rendered text differs
// from its one piece in more than whitespace; the grid cell's text changes
// between classification and the write. Either way no number sits where the
// pass expects it.
(function rewriteTextMismatchCountsTheCell() {
  eachRewriteKind(RW_KINDS, (kind, page, build) => {
    const t = build(RW_ROWS);
    let restoreMagnitude = null;
    if (kind === 'native') {
      t.redraw(1, 1, '3,578');
      Object.defineProperty(t.cell(1, 1), 'innerText', { get: () => '3,579' });
    } else {
      const setMaxMagnitude = DR_MODEL.setTableMaxMagnitude;
      DR_MODEL.setTableMaxMagnitude = function (table, value) {
        t.pieces(1, 1)[0].nodeValue = '3,578';
        return setMaxMagnitude.call(DR_MODEL, table, value);
      };
      restoreMagnitude = () => { DR_MODEL.setTableMaxMagnitude = setMaxMagnitude; };
    }
    let result = null;
    try {
      result = roundTableUnder(t.table, RW_OPTS);
    } finally {
      if (restoreMagnitude) restoreMagnitude();
    }
    eq(`#421 text mismatch (${kind}): the pass counts one cell as left as written`,
      result.leftAsWritten.textMismatch, 1);
  });
})();

// --- The settings change row ---
//
// One apply writes one row: on/off, and the count of numbers the pass left as
// written, by reason. The cells are test page section 25's: a number that
// inline styling splits, alone and beside a number that rounds. The exact
// row proves no page text reaches it.
const SETTINGS_CHANGE_ROWS = [[['6,7', { tag: 'b', text: '18,245' }],
  ['6,7', { tag: 'b', text: '18,245' }, ' beside 4,523']]];

(function settingsChange_oneRowPerApply() {
  eachRewriteKind(RW_KINDS, (kind, page, build) => {
    const rowsOf = (table, opts) => {
      const rows = [];
      const offRow = DR_LOG.onRow((row) => rows.push(row.text));
      try {
        DR_MODEL.setTableSettings(table, opts, 'page');
        withTablePillboxDocumentMock(() => applyTableSettings(table));
      } finally {
        offRow();
      }
      return rows;
    };
    const t = build(SETTINGS_CHANGE_ROWS);
    eq(`settings change (${kind}): turning a table on writes one row with the split values counted`,
      rowsOf(t.table, Object.assign({}, RW_OPTS, { enabled: true })),
      ['Dynamic Rounding: settings change · on/off: on · left as written: split value 2']);
    eq(`settings change (${kind}): turning a table off writes one row`,
      rowsOf(t.table, Object.assign({}, RW_OPTS, { enabled: false })),
      ['Dynamic Rounding: settings change · on/off: off']);
    eq(`settings change (${kind}): an invalid range expression writes one row with no count`,
      rowsOf(t.table, Object.assign({}, RW_OPTS, { enabled: true, rangeExpr: 'not a range' })),
      ['Dynamic Rounding: settings change · on/off: on']);
    const words = build([['Revenue grew to 1,234 units', 'Costs fell 5,678 dollars'],
      ['Margin of 2,468 points', ['Ref 3,5', { tag: 'b', text: '79' }, ' total']]]);
    const wordRows = rowsOf(words.table, Object.assign({}, RW_OPTS, { enabled: true }));
    eq(`settings change (${kind}): a table whose cells hold words writes one row holding no page text`,
      wordRows.length === 1 &&
        /^Dynamic Rounding: settings change · on\/off: on( · left as written: [a-z ,0-9]+)?$/.test(wordRows[0]),
      true);
  });
})();

(function settingsChange_aSplitDateBesideAWholeDate() {
  eachRewriteKind(RW_KINDS, (kind, page, build) => {
    const t = build([[[{ tag: 'b', text: '2024-' }, { tag: 'b', text: '03-15' }, ' and 2024-04-20'], '2,468']]);
    const rows = [];
    const offRow = DR_LOG.onRow((row) => rows.push(row.text));
    try {
      DR_MODEL.setTableSettings(t.table,
        Object.assign({}, RW_OPTS, { enabled: true, simplifyDates: true, dateGranularity: 'month' }), 'page');
      withTablePillboxDocumentMock(() => applyTableSettings(t.table));
    } finally {
      offRow();
    }
    eq(`settings change (${kind}): bold "2024-" and bold "03-15" then " and 2024-04-20" at month writes one row with split value 1`,
      rows, ['Dynamic Rounding: settings change · on/off: on · left as written: split value 1']);
    eq(`settings change (${kind}): the same cell reads "2024-03-15 and 2024-04"`, t.text(0, 0), '2024-03-15 and 2024-04');
  });
})();

// ===========================================================================
// The lens choice
//
// The lens choice runs when a table first becomes active since it registered,
// and its result is the table's starting lens. The rewritten data below is a
// dataset with a rounding error of 0 at -0.5, where the rule keeps -0.5.
// ===========================================================================

// The sprint's third worked dataset, where the rule sets -0.25.
const LC_FINE = LC_WORKED_DATASETS[2];
const LC_FINE_VALUES = LC_FINE.values;
const LC_ROUND_VALUES = ['1,000,000', '2,000,000', '3,000,000', '4,000,000'];

function makeLensChoiceTable(values) {
  const table = makePressTable(...values);
  DR_MODEL.registerTable(table);
  return table;
}

// The value column's texts, below the header row.
function lcValueColumn(table) {
  return table.rows.slice(1).map((row) => row.cells[1].textContent);
}

// After a right-click on a table that is off, the redraw read answers the
// starting lens, and the table still shows its originals.
(function lensChoice_aRightClickOnAnOffTableAnswersTheStartingLens() {
  for (const kind of RW_KINDS) {
    withRightClickSandbox((ctx) => {
      // The sandbox's own document, which the sandbox replaces afterwards.
      global.document.createTreeWalker = (root) => {
        const nodes = rwTextNodesOf(root);
        return { nextNode: () => nodes.shift() || null };
      };
      const built = rwBuildTable(kind, LC_FINE_VALUES.map((value, i) => [String.fromCharCode(65 + i), value]),
        { header: ['Item', 'Value'] });
      ctx.contextmenuHandler({ target: built.cell(0, 1) });
      const answer = ctx.ask({ topic: 'request:activeTable' });
      eq(`lens choice (${kind}): after a right-click on a table that is off, the redraw read answers -0.25 with the table off`,
        answer && [answer.settings.offsetTop, answer.settings.offsetOther, answer.settings.enabled],
        [-0.25, -0.25, false]);
      eq(`lens choice (${kind}): after a right-click, the table shows its originals`,
        built.rowTexts().map((row) => row[1]), LC_FINE_VALUES);
    });
  }
})();

// The activation sends no settings notice, and the first press sends exactly
// one, with the source 'page' and the starting lens.
(function lensChoice_aFirstPressSendsOneSettingsNoticeWithTheStartingLens() {
  runPressFixture(({ sent }) => {
    const table = makeLensChoiceTable(LC_FINE_VALUES);
    const notices = () => sent.filter((message) => message.topic === 'state:settingsChanged');
    withCreateTreeWalker(() => { DR_BUS.publish('intent:activateTable', { table }); });
    eq('lens choice: an activation sends no settings notice', notices().length, 0);
    eq('lens choice: an activation holds the starting lens in the table settings', lcLensOf(table), [-0.25, -0.25]);
    sent.length = 0;
    withCreateTreeWalker(() => { DR_BUS.publish('intent:toggleTable', { table }); });
    eq('lens choice: a first press sends one settings notice, from the page, at the starting lens, with the table on',
      notices().map(({ source, settings }) => [source, settings.enabled, settings.offsetTop, settings.offsetOther]),
      [['page', true, -0.25, -0.25]]);
  });
})();

// The first simplification rounds at the starting lens, so each changed cell
// takes one write, never a -0.5 result and then a rewrite.
(function lensChoice_theFirstSimplificationWritesEachChangedCellOnce() {
  for (const kind of RW_KINDS) {
    const read = lcPressRead(kind, LC_FINE_VALUES);
    eq(`lens choice (${kind}): a first press shows each value at the starting lens`, read.texts, LC_FINE.texts);
    eq(`lens choice (${kind}): the first simplification writes each changed cell once`, read.writes, [1, 0, 1, 1]);
  }
})();

// A sidebar apply replaces the starting lens, and the applied lens holds
// through a toggle off and on.
(function lensChoice_aSidebarApplyHoldsThroughAToggleOffAndOn() {
  runPressFixture(() => {
    const table = makeLensChoiceTable(LC_FINE_VALUES);
    withCreateTreeWalker(() => {
      DR_BUS.publish('intent:activateTable', { table });
      askContentScript({ topic: 'request:applySettings',
        settings: Object.assign({}, DR_DEFAULTS, { offsetTop: -1, offsetOther: -1 }) });
      DR_BUS.publish('intent:toggleTable', { table });
      DR_BUS.publish('intent:toggleTable', { table });
      DR_BUS.publish('intent:activateTable', { table: null });
      DR_BUS.publish('intent:activateTable', { table });
      DR_BUS.publish('intent:toggleTable', { table });
    });
    eq('lens choice: a sidebar apply at -1 holds through a toggle off and on', lcLensOf(table), [-1, -1]);
    eq('lens choice: the table shows each value at the applied lens',
      lcValueColumn(table), ['7,100,000', '6,300,000', '5,200,000', '5,300,000']);
  });
})();

// A right-click and the menu toggle act only on a data table. An unmarked grid
// of six rows of one numeric cell passes the geometry probe and fails the data
// test, so both leave the active table, the registry, and its cells as they
// were. The same grid with a label beside each number passes the data test,
// and registers, activates, and turns on.
(function menuToggle_actsOnlyOnADataTable() {
  const CASES = [
    { name: 'an unmarked grid of one numeric cell per row', row: (value) => [value],
      expected: { active: false, registered: false, value: '4,281,905' } },
    { name: 'an unmarked grid of a label and a number per row', row: (value) => ['North', value],
      expected: { active: true, registered: true, value: '4,500,000' } },
  ];
  for (const { name, row, expected } of CASES) {
    withRightClickSandbox((ctx) => withGridPieceTreeWalker(() => {
      // The menu topic also relays to the tab, which this evaluation lacks.
      global.chrome.tabs = { sendMessage() {}, query() {} };
      const grid = makeDgNode('DIV', 'plain-host', null,
        [0, 1, 2, 3, 4, 5].map((i) => makeDgRow(i, row('4,281,905'))));
      // The second row, since the first-row exclusion leaves the first row as
      // written.
      const valueCell = grid.children[1].children[grid.children[1].children.length - 1];
      ctx.contextmenuHandler({ target: valueCell });
      ctx.bus.publish('intent:menuClicked', {});
      eq(`menu toggle: after a right-click and the menu toggle on ${name}, the active table, the registry, and the cell text`,
        {
          active: ctx.model.getActiveTable() === grid,
          registered: ctx.model.hasTable(grid),
          value: rwTextNodesOf(valueCell).map((node) => node.nodeValue).join(''),
        },
        expected);
    }));
  }
})();

// A second activation keeps the lens the table holds, even after the page
// changes its data; a table that leaves the registry and registers again runs
// the lens choice on the data it holds then.
(function lensChoice_runsOncePerRegistryEntry() {
  runPressFixture(() => {
    const table = makeLensChoiceTable(LC_FINE_VALUES);
    withCreateTreeWalker(() => { DR_BUS.publish('intent:activateTable', { table }); });
    table.rows.slice(1).forEach((row, i) => { row.cells[1].childNodes[0].nodeValue = LC_ROUND_VALUES[i]; });
    withCreateTreeWalker(() => {
      DR_BUS.publish('intent:activateTable', { table: null });
      DR_BUS.publish('intent:activateTable', { table });
    });
    eq('lens choice: a second activation after the page changes the data keeps -0.25', lcLensOf(table), [-0.25, -0.25]);

    DR_MODEL.unregisterTable(table);
    DR_MODEL.registerTable(table);
    withCreateTreeWalker(() => { DR_BUS.publish('intent:activateTable', { table }); });
    eq('lens choice: a table that leaves the registry and registers again holds -0.5 for the new data',
      lcLensOf(table), [-0.5, -0.5]);
    forgetRegisteredTable(table);
  });
})();

// ===========================================================================
// The first-row switch's starting value
//
// A table whose first row holds a first-row value, an amount or a percentage
// from end to end, starts with its first-row switch on. Invented values.
// ===========================================================================

const FR_RECEIPT = [['Subtotal:', '$14.00'], ['Shipping:', '$0.00 USD'], ['Total:', '$86.35'], ['Paid:', '$31.20']];
const FR_TRIALS = [['Try 1:', '16%', '17%'], ['Try 2:', '12', '13'], ['2026 Results:', '81', '82'], ['Results', '14', '74']];
const FR_QUOTE = [['Dividend', '0.34%'], ['Quarterly dividend', '$0.29'], ['Ex dividend date', 'Nov 9, 2026'],
  ['P/E ratio', '37.85'], ['52-wk high', '$344.57']];

const frActivate = (table) => withTablePillboxDocumentMock(() => {
  DR_BUS.publish('intent:activateTable', { table });
});
const frPress = (table) => withTablePillboxDocumentMock(() => DR_BUS.publish('intent:toggleTable', { table }));
const frSwitchOf = (table) => DR_MODEL.getTableSettings(table).simplifyFirstRow;

function eachFirstRowTable(rows, run) {
  eachRewriteKind(RW_KINDS, (kind, page, build) => {
    const savedActive = DR_MODEL.getActiveTable();
    const built = build(rows);
    withTablePillboxDocumentMock(() => registerDataTable(built.table));
    try { run(kind, built, page); } finally { DR_MODEL.setActiveTable(savedActive); }
  });
}

(function firstRowValue_aPressSimplifiesTheFirstRowAndASecondPressRestoresIt() {
  const cases = [
    { name: 'a receipt', rows: FR_RECEIPT,
      written: [['Subtotal:', '$15'], ['Shipping:', '$0 USD'], ['Total:', '$85'], ['Paid:', '$30']] },
    { name: 'a table of trials', rows: FR_TRIALS,
      written: [['Try 1:', '15%', '15%'], ['Try 2:', '10', '15'], ['2026 Results:', '80', '80'], ['Results', '15', '75']] },
    { name: 'a quote page column', rows: FR_QUOTE,
      written: [['Dividend', '0.35%'], ['Quarterly dividend', '$0.30'], ['Ex dividend date', '2026'],
        ['P/E ratio', '38'], ['52-wk high', '$350']] },
    { name: 'the titles "in $1,000s" and "Dec 31, 2024"',
      rows: [['Item', 'in $1,000s', 'Dec 31, 2024'], ['North', '4,236', '8,120']],
      written: [['Item', 'in $1,000s', 'Dec 31, 2024'], ['North', '4,000', '8,000']] },
    { name: 'a first row of "12.5%" and "Dec 31, 2024"',
      rows: [['Item', '12.5%', 'Dec 31, 2024'], ['North', '4,236', '8,120']],
      written: [['Item', '15%', '2024'], ['North', '4,000', '8,000']] },
  ];
  for (const { name, rows, written } of cases) {
    eachFirstRowTable(rows, (kind, { table, rowTexts }) => {
      frPress(table);
      eq(`first-row value (${kind}): a first press on ${name}`, rowTexts(), written);
      frPress(table);
      eq(`first-row value (${kind}): a second press on ${name} returns every original`, rowTexts(), rows);
    });
  }
})();

(function firstRowValue_theFirstRowSetsTheSwitchAtTheFirstActivation() {
  const cases = [
    [['Label', '$14.00'], true],
    [['Label', '$0.00 USD'], true],
    [['Label', '1,234 USD'], true],
    [['Label', '$4.91tn'], true],
    [['Label', '($1,234)'], true],
    [['Label', '0.34%'], true],
    [['Label', '-1.25%'], true],
    [['Label', '(12.5%)'], true],
    [['Label', '99%'], true],
    [['Label', '337.91'], false],
    [['Label', '4.91tn'], false],
    [['Label', '2026'], false],
    [['Label', 'Nov 9, 2026'], false],
    [['Label', 'Amount'], false],
    [['Label', 'Revenue ($)'], false],
    [['Label', '($000s)'], false],
    [['Label', '$000'], false],
    [['Label', 'in $1,000s'], false],
    [['Label', 'Basic $9.99'], false],
    [['Label', 'Under $50'], false],
    [['Label', '$1,250–$4,999'], false],
    [['Label', 'Share (%)'], false],
    [['Label', '12–18%'], false],
    [['Label', 'Top 10% of users'], false],
    [['Label', [{ tag: 'a', text: '$14.00' }]], false],
    [['$12.34', 'Items 1,234'], false],
    [['12.5%', 'Items 1,234'], false],
    [['Label', 'Amount', '$14.00'], true],
  ];
  for (const [firstRow, isOn] of cases) {
    const below = firstRow.map((cell, c) => (c === 0 ? 'North' : '4,236'));
    eachFirstRowTable([firstRow, below], (kind, { table }) => {
      frActivate(table);
      eq(`first-row value (${kind}): a first row of ${JSON.stringify(firstRow)} starts the first-row switch ${isOn ? 'on' : 'off'}`,
        frSwitchOf(table), isOn);
    });
  }
})();

(function firstRowValue_aRightClickOnAnOffTableShowsTheSwitchOn() {
  for (const kind of RW_KINDS) {
    withRightClickSandbox((ctx) => {
      // The sandbox's own document, which the sandbox replaces afterwards.
      global.document.createTreeWalker = (root) => {
        const nodes = rwTextNodesOf(root);
        return { nextNode: () => nodes.shift() || null };
      };
      const built = rwBuildTable(kind, FR_RECEIPT);
      ctx.contextmenuHandler({ target: built.cell(0, 1) });
      const { settings } = ctx.ask({ topic: 'request:activeTable' });
      eq(`first-row value (${kind}): after a right-click on a table that is off, the redraw read answers the first-row switch on`,
        [settings.simplifyFirstRow, settings.enabled], [true, false]);
      eq(`first-row value (${kind}): after a right-click, the table shows its originals`, built.rowTexts(), FR_RECEIPT);
    });
  }
})();

// The three amounts below the first row take -0.5 alone, and all four take
// -0.25.
(function firstRowValue_theLensChoiceReadsTheFirstRow() {
  const amounts = ['$4,900', '$8,900', '$1,200', '$5,500'];
  const lensOf = (firstCell) => {
    const lenses = [];
    eachFirstRowTable([['North', firstCell]].concat(amounts.slice(1).map((amount) => ['South', amount])),
      (kind, { table }) => { frActivate(table); lenses.push(lcLensOf(table)); });
    return lenses;
  };
  eq('first-row value: the lens choice reads an amount in the first row',
    lensOf(amounts[0]), RW_KINDS.map(() => [-0.25, -0.25]));
  eq('first-row value: the lens choice leaves out a plain number in the first row',
    lensOf(amounts[0].replace('$', '')), RW_KINDS.map(() => [-0.5, -0.5]));
})();

(function firstRowValue_theSwitchTheUserTurnsOffStaysOff() {
  eachFirstRowTable(FR_RECEIPT, (kind, { table, text, write, cell, addRow, rowTexts }, page) => {
    frPress(table);
    withTablePillboxDocumentMock(() => writeTableSettings(table, { simplifyFirstRow: false }, 'sidebar'));
    eq(`first-row value (${kind}): the switch turned off returns the first row's original`, text(0, 1), '$14.00');
    frPress(table);
    frPress(table);
    eq(`first-row value (${kind}): a press off and on leaves the switch off`,
      [frSwitchOf(table), text(0, 1), text(2, 1)], [false, '$14.00', '$85']);
    write(0, 1, '$17.00');
    write(2, 1, '$96.35');
    withTablePillboxDocumentMock(() => page.settle());
    eq(`first-row value (${kind}): a change to the page's values leaves the switch off`,
      [frSwitchOf(table), text(0, 1), text(2, 1)], [false, '$17.00', '$95']);
    addRow(['Refund:', '$21.40', '$33.10']);
    withTablePillboxDocumentMock(() => page.settle());
    eq(`first-row value (${kind}): a shape change leaves the switch off`,
      [DR_MODEL.getTableFingerprint(table).columnCount, frSwitchOf(table), text(0, 1)], [3, false, '$17.00']);
  });
})();

(function firstRowValue_theFirstActivationReadsTheTableOnce() {
  eachFirstRowTable(FR_RECEIPT, (kind, { table }) => {
    const onePass = stCountRowReads(table, () =>
      simplifyTableCells(table, registryAdapter(table), DR_DEFAULTS, { writes: 'none' }));
    eq(`first-row value (${kind}): the first activation reads the table's rows as often as one pass`,
      stCountRowReads(table, () => frActivate(table)), onePass);
    eq(`first-row value (${kind}): a second activation reads no row`,
      stCountRowReads(table, () => { DR_MODEL.setActiveTable(null); frActivate(table); }), 0);
  });
})();
