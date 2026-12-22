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
 * Core layer: reads no page and calls no Chrome. It depends only on the bare
 * names of the core folder's number files loaded ahead of this file and on
 * fitDelimitedPatches in delimited.js, loaded after it.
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

// True when a classification holds an ambiguous date stretch, which only the
// column post-pass can read. The data test also calls it, to set such a cell
// aside until the post-pass reads its column.
function isAmbiguousDateClassification(classification) {
  return classification.stretches.some((stretch) => stretch.kind === 'date' && isAmbiguousDate(stretch));
}

// The format hint for a column's ambiguous dates (e.g. "03/04/2020"), from
// each date's n1 and n2: a number above 12 cannot be a month.
function pickDateFormatHint(ambiguousList) {
  let hasN1gt12 = false;
  let hasN2gt12 = false;
  for (const { n1, n2 } of ambiguousList) {
    if (n1 > 12) hasN1gt12 = true;
    if (n2 > 12) hasN2gt12 = true;
  }
  if (hasN1gt12 && !hasN2gt12) return 'day-first';
  if (hasN2gt12 && !hasN1gt12) return 'month-first';
  if (hasN1gt12 && hasN2gt12) return 'mixed';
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
    ambiguousDatesByCol.get(columnIndex).push(...classification.stretches.filter(isAmbiguousDate));
  }
  const hintByCol = new Map(Array.from(ambiguousDatesByCol,
    ([columnIndex, ambiguousDates]) => [columnIndex, pickDateFormatHint(ambiguousDates)]));
  return classifiedCells.map((classifiedCell) => {
    const { classification, columnIndex } = classifiedCell;
    if (!isAmbiguousDateClassification(classification)) return classifiedCell;
    const hint = hintByCol.get(columnIndex);
    const stretches = hint === 'month-first' || hint === 'day-first'
      ? classification.stretches.map((s) => (isAmbiguousDate(s) ? readAmbiguousDate(s, hint === 'month-first') : s))
      : classification.stretches.filter((s) => s.kind !== 'date');
    return Object.assign({}, classifiedCell, { classification: Object.assign({}, classification, { stretches }) });
  });
}

function readAmbiguousDate(stretch, isMonthFirst) {
  const { year, n1, n2, start, end, n1Cut, n2Cut } = stretch;
  return { kind: 'date', ...knownDate(year, isMonthFirst ? n1 : n2, true, start, end, isMonthFirst ? n2Cut : n1Cut) };
}

function datasetMaxMagnitude(classifiedCells, passedMaxMag) {
  if (passedMaxMag != null) return passedMaxMag;
  const allNums = classifiedCells.flatMap(({ classification }) => classification.stretches
    .filter((stretch) => stretch.kind === 'number').map((stretch) => stretch.num));
  return findMaxMagnitude([allNums]);
}

// One stretch's new text: a number rounds against the max magnitude, and a
// date or a time to its granularity. null for a time the step cannot round.
// For a date stretch that covers an ISO date-time's separator, the new text
// ends in a space in the separator's place.
function roundStretch(text, stretch, stretchText, maxMag, settings) {
  if (stretch.kind === 'date' && stretch.separator) {
    return roundDate(text, { ...stretch, end: stretch.separator.start }, settings.dateGranularity) + ' ';
  }
  if (stretch.kind === 'date') return roundDate(text, stretch, settings.dateGranularity);
  if (stretch.kind === 'time') return roundTime(stretch, settings.timeGranularity);
  const { offsetTop, offsetOther, numTop } = settings;
  return formatNumber(roundValueSetAware(stretch.num, maxMag, offsetTop, offsetOther, numTop), stretchText,
    stretch.takesPadding);
}

// One cell's patches, positioned in the classified text: one patch per
// stretch whose new text differs from the stretch's text, so a cell with no
// stretch takes none. A number whose value stays but whose display simplifies
// (e.g. "35.0" to "35") still takes a patch, because its new text differs.
function classifiedCellPatches(classifiedCell, maxMag, settings) {
  const { text, classification } = classifiedCell;
  return classification.stretches.flatMap((stretch) => {
    const numStr = text.slice(stretch.start, stretch.end);
    const newNum = roundStretch(text, stretch, numStr, maxMag, settings);
    return newNum === null || newNum === numStr ? [] : [{ index: stretch.start, numStr, newNum }];
  });
}

/**
 * The table step (see the file header). settings holds the resolved
 * offsetTop, offsetOther, and numTop, and the dateGranularity and
 * timeGranularity. When passedMaxMag is neither null nor undefined, the step
 * rounds against it and computes none: the extension passes the table's
 * frozen max magnitude, and Sheets the max magnitude over the dataset, number
 * cells included.
 *
 * @returns {{maxMag: number|null,
 *            patchedCells: Array<{classifiedCell: object, patches: object[]}>}}
 *   One patched cell per classified cell, in input order: the classified
 *   cell after the column post-pass, and its patches in the classified text.
 */
function tablePatches(classifiedCells, settings, passedMaxMag) {
  const resolved = resolveAmbiguousDates(classifiedCells);
  const maxMag = datasetMaxMagnitude(resolved, passedMaxMag);
  const patchedCells = resolved.map((classifiedCell) =>
    ({ classifiedCell, patches: classifiedCellPatches(classifiedCell, maxMag, settings) }));
  return { maxMag, patchedCells: fitDelimitedPatches(patchedCells, settings) };
}

// Apply patches to a text, last patch first, so the positions of the earlier
// patches stay valid. For a caller with no page: the extension writes through
// the patch writer, one text piece at a time.
function applyPatches(text, patches) {
  return patches
    .slice()
    .sort((a, b) => b.index - a.index)
    .reduce((out, p) => out.slice(0, p.index) + p.newNum + out.slice(p.index + p.numStr.length), text);
}
