// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The table step: the three steps that run over a whole table after the
 * classification ladder has read every cell, and before any write.
 *
 *   1. The column post-pass reads each ambiguous date against its column's
 *      format hint.
 *   2. The max magnitude is the one the caller passes, or else the largest
 *      order of magnitude among the number stretches; the step counts no
 *      date or time.
 *   3. Each cell's numbers, dates, and times round and become patches, and
 *      the patches of delimited text are fitted to its delimiter
 *      (fitDelimitedPatches in delimited.js).
 *
 * Core layer: reads no page and calls no Chrome. It depends only on the
 * number library, loaded ahead of this file, and on fitDelimitedPatches in
 * delimited.js, loaded after it.
 *
 * The step reads one classified cell per cell. A classified cell is any
 * object carrying:
 *   text            the classified text
 *   classification  the ladder's classification (classifyCell)
 *   columnIndex     the cell's grid column
 * A cell from delimited text also carries rowIndex and
 * delimited: { delimiter, isQuoted }, and its text's cells come row by row,
 * each row left to right with no field left out. The step copies every other
 * field through untouched, so a caller can carry its own per-cell data beside
 * them.
 */

const DR_TABLE_STEP = (() => {
  'use strict';

  // True when a classification holds an ambiguous date stretch, which only the
  // column post-pass can read. The data test also calls it, to set such a cell
  // aside until the post-pass reads its column.
  function isAmbiguousDateClassification(classification) {
    return classification.stretches.some(DR_DATES.isAmbiguousDate);
  }

  // The format hint for a column's ambiguous dates (e.g. "03/04/2020"), from
  // each date's n1 and n2: a number above 12 cannot be a month.
  function pickDateFormatHint(ambiguousDates) {
    const hasDayFirst = ambiguousDates.some(({ n1 }) => n1 > 12);
    const hasMonthFirst = ambiguousDates.some(({ n2 }) => n2 > 12);
    if (hasDayFirst && hasMonthFirst) return 'mixed';
    if (hasDayFirst) return 'day-first';
    if (hasMonthFirst) return 'month-first';
    return 'ambiguous';
  }

  // The column post-pass. It groups cells by grid column, so a merged cell
  // cannot split one column into two groups that read 7/4/99 as July in one row
  // and April in another. A month-first or day-first hint gives each ambiguous
  // date stretch its day and month. A mixed or ambiguous column cannot be read
  // safely, so the post-pass removes every date stretch of each cell that holds
  // an ambiguous date, and a cell never changes some of its dates and holds
  // others. That cell's number and time stretches still change.
  function resolveAmbiguousDates(classifiedCells) {
    const ambiguousDatesByCol = new Map();
    for (const { classification, columnIndex } of classifiedCells) {
      if (!isAmbiguousDateClassification(classification)) continue;
      if (!ambiguousDatesByCol.has(columnIndex)) ambiguousDatesByCol.set(columnIndex, []);
      ambiguousDatesByCol.get(columnIndex).push(...classification.stretches.filter(DR_DATES.isAmbiguousDate));
    }
    const hintByCol = new Map(Array.from(ambiguousDatesByCol,
      ([columnIndex, ambiguousDates]) => [columnIndex, pickDateFormatHint(ambiguousDates)]));
    return classifiedCells.map((classifiedCell) => {
      const { classification, columnIndex } = classifiedCell;
      if (!isAmbiguousDateClassification(classification)) return classifiedCell;
      const hint = hintByCol.get(columnIndex);
      const stretches = hint === 'month-first' || hint === 'day-first'
        ? classification.stretches.map((s) =>
          (DR_DATES.isAmbiguousDate(s) ? readAmbiguousDate(s, hint === 'month-first') : s))
        : classification.stretches.filter((s) => s.kind !== 'date');
      return { ...classifiedCell, classification: { ...classification, stretches } };
    });
  }

  function readAmbiguousDate(stretch, isMonthFirst) {
    const { year, n1, n2, start, end, n1Cut, n2Cut } = stretch;
    return { kind: 'date', ...DR_DATES.knownDate(year, isMonthFirst ? n1 : n2, true, start, end, isMonthFirst ? n2Cut : n1Cut) };
  }

  function datasetMaxMagnitude(classifiedCells) {
    const allNums = classifiedCells.flatMap(({ classification }) => classification.stretches
      .filter((stretch) => stretch.kind === 'number').map((stretch) => stretch.num));
    return DR_ROUNDING.findMaxMagnitude([allNums]);
  }

  // True for an amount or a percentage from end to end: "$14.00", "1,234 USD",
  // "(12.5%)". The text around the number stays under test, because a column
  // title can hold an amount too ("in $1,000s", "Under $50").
  function isFirstRowValue({ text, classification }) {
    const stretch = classification.stretches.find(({ kind }) => kind === 'number');
    if (!stretch) return false;
    if (DR_READER.toNumber(text) === null && !DR_NUMBERS_IN_TEXT.matchUnitNumber(text)) return false;
    const match = { index: stretch.start, numStr: text.slice(stretch.start, stretch.end) };
    return DR_NUMBERS_IN_TEXT.touchesCurrencySign(text, match) || DR_NUMBERS_IN_TEXT.touchesPercentSign(text, match);
  }

  /**
   * Whether the first row holds a first-row value (docs/vocabulary.md). The
   * caller classifies the row with the first-row switch on, so a cell with no
   * stretch is one that another rule holds back, the first-column exclusion
   * included.
   */
  function holdsFirstRowValue(firstRowCells) {
    return firstRowCells.some(isFirstRowValue);
  }

  // One stretch's new text: a number rounds against the max magnitude, and a
  // date or a time to its granularity. null for a time the step cannot round.
  // For a date stretch that covers an ISO date-time's separator, the new text
  // ends in a space in the separator's place.
  function roundStretch(text, stretch, stretchText, maxMag, settings) {
    if (stretch.kind === 'date' && stretch.separator) {
      return DR_DATES.roundDate(text, { ...stretch, end: stretch.separator.start }, settings.dateGranularity) + ' ';
    }
    if (stretch.kind === 'date') return DR_DATES.roundDate(text, stretch, settings.dateGranularity);
    if (stretch.kind === 'time') return DR_DATES.roundTime(stretch, settings.timeGranularity);
    const { offsetTop, offsetOther, numTop } = settings;
    return DR_WRITE_BACK.formatNumber(
      DR_ROUNDING.roundValueSetAware(stretch.num, maxMag, offsetTop, offsetOther, numTop), stretchText,
      stretch.takesPadding);
  }

  // One cell's patches, positioned in the classified text: one patch per
  // stretch whose new text differs from the stretch's text, so a cell with no
  // stretch takes none. A number whose value stays but whose display simplifies
  // (e.g. "35.0" to "35") still takes a patch, because its new text differs.
  function classifiedCellPatches(classifiedCell, maxMag, settings) {
    const { text, classification } = classifiedCell;
    return classification.stretches.flatMap((stretch) => {
      const stretchText = text.slice(stretch.start, stretch.end);
      const newText = roundStretch(text, stretch, stretchText, maxMag, settings);
      return newText === null || newText === stretchText
        ? [] : [{ index: stretch.start, numStr: stretchText, newNum: newText }];
    });
  }

  /**
   * The table step (see the file header). settings holds the resolved
   * offsetTop, offsetOther, and numTop, the dateGranularity and
   * timeGranularity, and, for tab-separated text, an optional tabWidth. When
   * passedMaxMag is neither null nor undefined, the step rounds against it and
   * computes none: the extension passes the table's frozen max magnitude, and
   * Sheets the max magnitude over the dataset, number cells included.
   *
   * @returns {{maxMag: number|null,
   *            patchedCells: Array<{classifiedCell: object, patches: object[]}>}}
   *   One patched cell per classified cell, in input order: the classified
   *   cell after the column post-pass, and its patches in the classified text.
   */
  function tablePatches(classifiedCells, settings, passedMaxMag) {
    const resolved = resolveAmbiguousDates(classifiedCells);
    const maxMag = passedMaxMag ?? datasetMaxMagnitude(resolved);
    const patchedCells = resolved.map((classifiedCell) =>
      ({ classifiedCell, patches: classifiedCellPatches(classifiedCell, maxMag, settings) }));
    return { maxMag, patchedCells: DR_DELIMITED.fitDelimitedPatches(patchedCells, settings) };
  }

  // Apply patches to a text, last patch first, so the positions of the earlier
  // patches stay valid. The extension writes to the page through the patch
  // writer instead, one text piece at a time.
  function applyPatches(text, patches) {
    return patches
      .slice()
      .sort((a, b) => b.index - a.index)
      .reduce((out, p) => out.slice(0, p.index) + p.newNum + out.slice(p.index + p.numStr.length), text);
  }

  return {
    isAmbiguousDateClassification,
    resolveAmbiguousDates,
    datasetMaxMagnitude,
    holdsFirstRowValue,
    tablePatches,
    applyPatches,

    // Only the tests read this name.
    pickDateFormatHint,
  };
})();
