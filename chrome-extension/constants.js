// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Every shared constant in the extension.
 *
 * The content script loads this file through the manifest's content_scripts,
 * and the sidebar page through a script tag. The service worker does not load
 * it. The Sheets build copies the whole file into the plugin library, and the
 * plugin simplifies under DR_DEFAULTS. A constant that more than one component
 * reads belongs here, whatever kind of constant it is — a reader looks in one
 * place.
 *
 * DR_DEFAULTS is the settings contract: every option's name and its default.
 * Every key that starts with "simplify" is a switch: the data test turns each
 * one on (lib/dr-table/detect.js), and sidebar.html holds one control for each.
 */
const DR_DEFAULTS = {
  // Off: a table no one has turned on shows the original.
  enabled: false,
  simplifyMixedCurrency: true,
  simplifyMixedPercent: true,
  simplifyFirstRow: false,
  simplifyFirstColumn: false,
  simplifyDates: true,
  simplifyTimes: false,
  dateGranularity: 'year',
  timeGranularity: 'hour',
  offsetTop: -0.5,
  offsetOther: -0.5,
  numTop: 1,
  rangeExpr: ''
};

/**
 * The detection settings. docs/vocabulary.md defines what they hold. Every
 * reader reads DR_DETECTION_SETTINGS as a bare global, with no fallback copy.
 */
const DR_DETECTION_SETTINGS = {
  // --- Nomination step ---
  // At 1, the nomination step registers a vendor grid's scrolling pane and
  // leaves the pinned pane, which holds the row-number column, outside the
  // table. The first-column exclusion then reaches the first data column, and
  // a range expression counts that column as column A. A pinned pane that
  // holds real data stays outside the table at this depth.
  nestingDepth: 1,
  // --- Grid detection ---
  gridMinChildren: 5,
  // The most ancestors a detection walk climbs, except a walk up to the
  // document root, which has no cap; the comment on WALK_TO_ROOT in
  // chrome-extension/lib/dr-table/detect.js holds the reason.
  gridWalkDepthCap: 15,
  gridSampleSize: 10,
  gridAlignmentAgreement: 0.8,
  gridRepetitionShare: 0.5,
  gridDisplayValues: ['grid', 'flex', 'inline-grid', 'inline-flex'],
  // --- Data test ---
  dataTestCellBudget: 1000,
  // --- Vendor grids ---
  // Known third-party grid libraries. looksLikeGrid skips its alignment step
  // for an element whose class holds a `classToken`. GridAdapter finds its
  // scroll container and pinned pane through `scrollContainerSelectors` and
  // `pinnedPaneSelectors`.
  vendorProfiles: [
    {
      name: 'databricks',
      classToken: 'dg--',
      scrollContainerSelectors: ['.dg--grid-scroll-container', '.dg--grid-container'],
      pinnedPaneSelectors: ['.dg--pinned-grid'],
    },
    {
      name: 'ag-grid',
      classToken: 'ag-',
      scrollContainerSelectors: ['.ag-center-cols-viewport'],
      pinnedPaneSelectors: ['.ag-pinned-left-cols-container'],
    },
  ],
  // --- Re-apply observer ---
  // The observer runs one pass for a burst of page edits inside a table that
  // is on once the edits stop for this long. The content script waits the
  // same before it re-tests a pending table, and the table pillbox view waits
  // the same after a burst of positioning before it runs its placement checks.
  settleDelayMs: 100,
  // The longest wait for a burst of page changes. A page that changes a table
  // more often than the settle delay never stops for a whole settle delay, so
  // the observer runs a pass, or the content script re-tests a pending table,
  // once a burst has lasted this long.
  settleMaxWaitMs: 1000,
  // In Chrome on the manual test page, a pass over 10,000 cells took 44 to 57
  // milliseconds.
  // Documents point to this comment.
  reapplyCellCap: 10000,
  // The re-apply observer writes a debug row with a pass's duration when the
  // pass runs longer than this. Such a pass is more than three times slower
  // than the slowest pass measured at the cell cap.
  passTargetMs: 200,
  // --- Pending tables ---
  // Failed re-tests a pending table takes before the content script drops its
  // subtree observer. A re-test runs only after a subtree change, once the
  // settle delay passes or the burst reaches the longest wait, so the count
  // grows only while the subtree keeps changing, and each re-test reads at
  // most one data test cell budget for each element of the nest. For a nest
  // of one element, 100 re-tests take about half a second of processing in
  // all. They take about ten seconds at the fastest rate, one short burst per
  // settle delay, and about 100 seconds under constant change, one re-test
  // per longest wait. At the pending table cap, a page whose pending tables
  // all change constantly spends about 25 seconds of processing over those
  // 100 seconds (an estimate).
  // Under a lower cap, a table whose query is slow stays unregistered when its
  // loading state keeps changing the subtree.
  pendingRetestCap: 100,
  // The most pending tables of both kinds on one page at once. A page that
  // draws its data tables before their rows holds a few; a page laid out with
  // tables, such as an email client, can hold hundreds that never pass the
  // data test. 50 is an estimate between the two: room for the first, and no
  // watch on every layout table of the second. Past it, a table that fails the
  // data test is not watched.
  pendingTableCap: 50,
  // --- Accessibility artifact check ---
  // An element whose computed left offset, in pixels, is at or below this
  // counts as drawn off-screen.
  offscreenLeftPx: -9999,
};
