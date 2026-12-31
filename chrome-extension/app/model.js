// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The application model: the active table and its lens metrics, the error
 * state, and the registry. docs/vocabulary.md defines each.
 *
 * The fields are closed over, so a caller reads them through the getters and
 * changes them only through the setters below. A publishing setter updates
 * its field, then publishes a state-change topic through DR_BUS. The model
 * holds no DOM logic and calls no chrome API.
 */

const DR_MODEL = (function () {
  'use strict';

  // --- Active table ---
  let activeTable = null;

  function getActiveTable() {
    return activeTable;
  }

  // One active-table notice for each kind of change; the active-table notice
  // row in docs/vocabulary.md holds when the controller passes each. A switch
  // to the same element still publishes, because its registry entry is new.
  const ACTIVE_TABLE_NOTICES = {
    activated: 'state:tableActivated',
    switched: 'state:tableSwitched',
    discarded: 'state:activeTableDiscarded',
  };

  function setActiveTable(table, change) {
    // The lens metrics belong to the active table alone, so a switch drops
    // the previous table's.
    if (table !== activeTable) activeLensMetrics = null;
    activeTable = table;
    if (change) DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {});
  }

  // --- The active table's lens metrics ---
  //
  // A redraw read stores the lens metrics without publishing, because its
  // answer already carries them. A re-apply pass stores them and publishes the
  // lens metrics notice when they changed, because no settings notice follows
  // a pass.
  let activeLensMetrics = null;

  function copyLensMetrics(metrics) {
    if (!metrics) return null;
    return {
      roundingError: metrics.roundingError,
      distinctValues: Object.assign({}, metrics.distinctValues),
      significantDigits: Object.assign({}, metrics.significantDigits),
    };
  }

  function getActiveLensMetrics() {
    return copyLensMetrics(activeLensMetrics);
  }

  function setActiveLensMetrics(metrics, publishes) {
    const changed = JSON.stringify(activeLensMetrics) !== JSON.stringify(metrics);
    activeLensMetrics = copyLensMetrics(metrics);
    if (publishes && changed) {
      DR_BUS.publish('state:lensMetricsChanged', {});
    }
  }

  // --- Error state ---
  //
  // The rows are bounded so a warning logged on every scroll cannot grow the
  // model for the life of the page; errorCount still increments past the limit
  // so the total stays readable. The model copies each row in and out, so a
  // caller cannot change the stored rows through a row it passed in or read
  // back.
  const ERROR_ROW_LIMIT = 50;
  const errorRows = [];
  let errorCount = 0;

  function copyErrorRow(row) {
    return { at: row.at, level: row.level, text: row.text, stack: row.stack };
  }

  function getErrorState() {
    return {
      hasError: errorCount > 0,
      count: errorCount,
      rows: errorRows.map(copyErrorRow),
    };
  }

  function recordError(row) {
    errorRows.push(copyErrorRow(row));
    if (errorRows.length > ERROR_ROW_LIMIT) errorRows.shift();
    errorCount++;
    DR_BUS.publish('state:errorRecorded', { errorState: getErrorState() });
  }

  // --- Table registry ---
  //
  // The Map holds a strong reference to each table, so an entry stays until
  // unregisterTable runs, even after the page removes the table. The content
  // script calls unregisterTable when the page removes or reshapes the table,
  // and when a stacked table registers in place of its inner tables.
  const tableRegistry = new Map();

  // originals is the map a new entry starts with; an entry that exists keeps
  // its own.
  function _ensureEntry(table, originals = new WeakMap()) {
    let entry = tableRegistry.get(table);
    if (!entry) {
      entry = {
        // Each simplified cell's record, which holds its originals, keyed by
        // cell element; a delimited block holds one record, keyed by the
        // block. One record shape for every table kind (CellRecord in
        // lib/dr-table/cells.js). A WeakMap: nothing enumerates it, and the
        // record of a cell the page removes (a virtualized grid, a re-render)
        // is freed with the cell.
        originals,
        // The table settings. null until the starting settings or the first write;
        // getTableSettings reads null as the shipped defaults.
        settings: null,
        // The max magnitude the magnitude freeze holds. resetTable
        // (content.js) clears it to null.
        maxMagnitude: null,
        // The shape fingerprint: { columnCount, headerTexts, isStacked }, from
        // lib/dr-table's readTableFingerprint. The controller writes it once,
        // when it registers the table. An entry that a first write created
        // holds null, and the controller reads null as nothing to compare
        // against.
        fingerprint: null,
      };
      tableRegistry.set(table, entry);
    }
    return entry;
  }

  // Every setter below also calls _ensureEntry, so a table can have an entry
  // without registerTable ever running for it.
  function registerTable(table, originals) {
    _ensureEntry(table, originals);
  }

  function unregisterTable(table) {
    tableRegistry.delete(table);
  }

  function hasTable(table) {
    return tableRegistry.has(table);
  }

  function getRegisteredTables() {
    return Array.from(tableRegistry.keys());
  }

  // The entry's whole map of records, for the shape check alone, which hands it
  // to the fresh registration.
  function getTableOriginals(table) {
    return tableRegistry.get(table)?.originals;
  }

  function setTableOriginal(table, cellEl, record) {
    _ensureEntry(table).originals.set(cellEl, record);
  }

  function getTableOriginal(table, cellEl) {
    return tableRegistry.get(table)?.originals.get(cellEl);
  }

  function hasTableOriginal(table, cellEl) {
    return !!tableRegistry.get(table)?.originals.has(cellEl);
  }

  function getTableOriginalText(table, cellEl) {
    return getTableOriginal(table, cellEl)?.value;
  }

  function deleteTableOriginal(table, cellEl) {
    tableRegistry.get(table)?.originals.delete(cellEl);
  }

  // A user's write targets the active table; the shape check also writes the
  // settings of a table that is not active. The settings notice crosses to the
  // sidebar, so it carries plain-value data alone: the source ('sidebar' for the
  // sidebar's apply, 'page' for every other writer) and a copy of the stored
  // settings.
  //
  // settings may hold only some keys: a key it leaves out keeps its stored
  // value, or the shipped default when the table has no settings yet.
  function setTableSettings(table, settings, source) {
    const stored = Object.assign(getTableSettings(table), settings);
    _ensureEntry(table).settings = stored;
    DR_BUS.publish('state:settingsChanged', { source, settings: Object.assign({}, stored) });
  }

  // A copy, so a caller cannot change the stored settings by changing what
  // it read.
  function getTableSettings(table) {
    return Object.assign({}, tableRegistry.get(table)?.settings ?? DR_DEFAULTS);
  }

  // The starting settings are where the table settings start, not a write to
  // them, so the model publishes no settings notice for them. A key
  // startingSettings leaves out takes the shipped default.
  function setTableStartingSettings(table, startingSettings) {
    _ensureEntry(table).settings = Object.assign({}, DR_DEFAULTS, startingSettings);
  }

  function hasTableSettings(table) {
    return !!tableRegistry.get(table)?.settings;
  }

  // The on/off value the table pillbox and the sidebar pillbox both show. The
  // value comes from the table settings alone, not from whether any cell
  // changed.
  function isTableOn(table) {
    return getTableSettings(table).enabled === true;
  }

  function setTableMaxMagnitude(table, maxMagnitude) {
    _ensureEntry(table).maxMagnitude = maxMagnitude;
  }

  function getTableMaxMagnitude(table) {
    return tableRegistry.get(table)?.maxMagnitude ?? null;
  }

  function setTableFingerprint(table, fingerprint) {
    _ensureEntry(table).fingerprint = fingerprint;
  }

  function getTableFingerprint(table) {
    return tableRegistry.get(table)?.fingerprint ?? null;
  }

  return {
    getActiveTable,
    setActiveTable,
    getActiveLensMetrics,
    setActiveLensMetrics,
    getErrorState,
    recordError,
    registerTable,
    unregisterTable,
    hasTable,
    getRegisteredTables,
    getTableOriginals,
    setTableOriginal,
    getTableOriginal,
    getTableOriginalText,
    hasTableOriginal,
    deleteTableOriginal,
    setTableSettings,
    getTableSettings,
    setTableStartingSettings,
    hasTableSettings,
    isTableOn,
    setTableMaxMagnitude,
    getTableMaxMagnitude,
    setTableFingerprint,
    getTableFingerprint,
  };
})();
