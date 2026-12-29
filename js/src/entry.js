// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The Sheets entry source: the code only the Google Sheets library holds.
// scripts/build-sheets.js joins it after the shared library files it lists,
// which declare every other name here.

const DR_SHEETS_ENTRY = (() => {
  'use strict';

  const DEFAULT_OFFSET_TOP = -0.5;
  const DEFAULT_NUM_TOP = 1;

  // The result kind: what a text cell returns when it holds one number, as a
  // pure cell ("$1,011", "12.5%") or a bracketed number ("(1,234)") does.
  //   'text'   returns the write-back's text, "$1,000": the typed sign stays.
  //   'number' returns the rounded value, 1000: the typed sign goes.
  // A cell with words or a unit number returns text under both values.
  const RESULT_KIND = 'text';

  // The classification ladder's options, fixed: no formula parameter changes
  // them. Dates and times stay as written, so the table step never receives a
  // date or a time stretch.
  const SHEETS_LADDER_OPTIONS = Object.freeze({
    simplifyFirstRow: true,
    simplifyFirstColumn: true,
    simplifyMixedCurrency: true,
    simplifyMixedPercent: true,
    simplifyDates: false,
    simplifyTimes: false,
  });

  function orDefault(value, fallback) {
    return value === undefined || value === "" ? fallback : value;
  }

  // Single mode: rounds one value as a one-cell dataset, so both return the same
  // result at the same offset.
  function singleMode(value, offset) {
    offset = readOffset(offset, DEFAULT_OFFSET_TOP, "offset");
    const settings = { offsetTop: offset, offsetOther: offset, numTop: DEFAULT_NUM_TOP };
    return roundValues([[value]], settings)[0][0];
  }

  function datasetMode(dataset, offset_top, offset_other, num_top) {
    offset_top = readOffset(offset_top, DEFAULT_OFFSET_TOP, "offset_top");
    offset_other = readOffset(offset_other, offset_top, "offset_other");
    num_top = readNumTop(num_top);

    if (!Array.isArray(dataset[0])) {
      dataset = [dataset];
    }
    return roundValues(dataset, { offsetTop: offset_top, offsetOther: offset_other, numTop: num_top });
  }

  /**
   * The Sheets input step: sort each value by its type, round the dataset,
   * and return each cell as a value Sheets writes.
   *   number      a finite one rounds and returns a number; one that is not
   *               finite returns unchanged
   *   text        the classification ladder reads it, the table step rounds
   *               it, and textResult picks what returns
   *   "" or null  returns ""
   *   anything else (a date, a boolean) returns unchanged
   */
  function roundValues(dataset, settings) {
    const textCells = [];
    dataset.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
      if (typeof value === "string" && value !== "") {
        const cell = { text: value, rowIndex, columnIndex };
        textCells.push({ ...cell, classification: DR_LADDER.classifyCell(cell, SHEETS_LADDER_OPTIONS) });
      }
    }));
    const numberCells = dataset.flat().filter(Number.isFinite)
      .map((num) => ({ classification: { stretches: [{ kind: "number", num }] } }));
    const maxMag = DR_TABLE_STEP.datasetMaxMagnitude(numberCells.concat(textCells));
    const roundNumber = (num) => DR_ROUNDING.roundValueSetAware(num, maxMag,
      settings.offsetTop, settings.offsetOther, settings.numTop);

    const results = dataset.map((row) => row.map((value) => {
      if (Number.isFinite(value)) return roundNumber(value);
      return value === null ? "" : value;
    }));
    const { patchedCells } = DR_TABLE_STEP.tablePatches(textCells, settings, maxMag);
    for (const { classifiedCell, patches } of patchedCells) {
      results[classifiedCell.rowIndex][classifiedCell.columnIndex] = textResult(classifiedCell, patches, roundNumber);
    }
    return results;
  }

  // toNumber reads no number in a cell with words or a unit number. The number
  // stretch check keeps a cell the classification ladder leaves as written, such
  // as the bare year "2020" or the identifier "0012345678", though toNumber reads
  // a number in it.
  function textResult(classifiedCell, patches, roundNumber) {
    if (RESULT_KIND === "number" && classifiedCell.classification.stretches.some((stretch) => stretch.kind === "number")) {
      const bracketed = DR_NUMBERS_IN_TEXT.matchBracketedNumber(classifiedCell.text);
      const num = bracketed ? bracketed.num : DR_READER.toNumber(classifiedCell.text);
      if (num !== null) return roundNumber(num);
    }
    return DR_TABLE_STEP.applyPatches(classifiedCell.text, patches);
  }

  // A parameter from a cell formatted as plain text arrives as text. A parameter
  // in a one-cell array counts as the value in the cell.
  function readParameterNumber(value, fallback, paramName) {
    const cells = [value].flat(2);
    const number = DR_READER.toNumber(orDefault(cells.length === 1 ? cells[0] : value, fallback));
    if (number === null) {
      throw new Error(paramName + ' must be a number, got "' + value + '"');
    }
    return number;
  }

  function readOffset(value, fallback, paramName) {
    const offset = readParameterNumber(value, fallback, paramName);
    if (offset < -DR_SETTINGS.OFFSET_LIMIT || offset > DR_SETTINGS.OFFSET_LIMIT) {
      throw new Error(paramName + " must be between -" + DR_SETTINGS.OFFSET_LIMIT
        + " and " + DR_SETTINGS.OFFSET_LIMIT + ", got " + offset);
    }
    return offset;
  }

  // num_top counts orders of magnitude, so it takes a whole number of 1 or more.
  function readNumTop(value) {
    const numTop = readParameterNumber(value, DEFAULT_NUM_TOP, "num_top");
    if (!Number.isInteger(numTop) || numTop < 1) {
      throw new Error("num_top must be a whole number of 1 or more, got " + numTop);
    }
    return numTop;
  }

  return {
    singleMode,
    datasetMode,

    // Only the tests read this name.
    RESULT_KIND,
  };
})();

/**
 * Dynamic rounding against each number's order of magnitude.
 * [MODE 1] single value: =ROUND_DYNAMIC(value, [offset])
 * [MODE 2] dataset: =ROUND_DYNAMIC(range, [offset_top], [offset_other], [num_top])
 * [INSTRUCTIONS] HTTPS://github.com/ArieFisher/dynamic-rounding
 * [VERSION] 0.6.39
 *
 * @param {number|Array} values The value or range of values to round.
 * @param {number} offset_top The OoM offset for the single value, or, the numbers in the largest order of magnitude of a dataset (default -0.5).
 * @param {number} offset_other The OoM offset for other magnitudes in a dataset (defaults to matching offset_top).
 * @param {number} num_top How many top orders of magnitude get offset_top, a whole number of 1 or more (default 1).
 * @return Simplified data.
 * @customfunction
 */
function ROUND_DYNAMIC(values, offset_top, offset_other, num_top) {
  return Array.isArray(values)
    ? DR_SHEETS_ENTRY.datasetMode(values, offset_top, offset_other, num_top)
    : DR_SHEETS_ENTRY.singleMode(values, offset_top);
}
