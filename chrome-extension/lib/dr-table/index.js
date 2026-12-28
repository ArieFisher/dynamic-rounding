// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * DynamicRounding lib/dr-table package object.
 *
 * Loaded LAST within lib/dr-table, because this script reads each name below
 * as it loads. DR_TABLE groups functions and classes that the other files
 * declare as bare top-level names. Callers use the bare names; only the
 * package checks in the tests read DR_TABLE.
 */

const DR_TABLE = {
  // cells.js
  makeCellObj,
  collectTextPieces,
  mapRenderedToFlat,
  writePatches,
  restoreTextPieces,
  sortCellByRecord,
  // adapters.js
  NativeTableAdapter,
  GridAdapter,
  DelimitedBlockAdapter,
  makeAdapter,
  // classify.js
  getSuperscriptRanges,
  getMarkupRanges,
  classifyTableCell,
  // detect.js
  looksLikeGrid,
  findTargetTable,
  scanTables,
  chainRootOf,
  nominateNest,
  isAccessibilityArtifact,
  isDataTable,
  readTableFingerprint,
  sameTableFingerprint,
};
