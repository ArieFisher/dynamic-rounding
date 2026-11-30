// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * The write-back: turning a rounded value back into text. Reads no source.
 */

/**
 * Each formatter is built once, because a toLocaleString call with options
 * builds a new formatter on every call, which took most of a pass's time.
 * useGrouping stays explicit so the grouping does not depend on the engine's
 * default. Intl writes every digit of a large value, where String() switches
 * to exponent form from 1e21 up.
 */
const GROUPED_NUMBER_FORMAT = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 10,
  useGrouping: true,
});

// Currency padding (docs/vocabulary.md).
const PADDED_NUMBER_FORMAT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 10,
  useGrouping: true,
});

/**
 * The result replaces a number's digits in place, for every cell.
 *
 * The characters around the number stay where the source put them, so a minus
 * sign is written only when originalNumStr itself starts with one. A negative
 * whose number holds no minus sign carries its sign outside the patched
 * characters: in the brackets around it (see isBracketedNegative), or in a
 * pure cell's own leading sign (see pureNumberSpan). A minus written here
 * would double that sign ("(-1,200)").
 */
function formatNumber(rounded, originalNumStr, takesPadding = false) {
  // The rounding returns a plain 0 for "-0", so the minus sign comes back here.
  const negative = rounded === 0 ? -0 : rounded;
  const signed = originalNumStr.startsWith('-') ? negative : Math.abs(rounded);
  const format = takesPadding && !Number.isInteger(signed) ? PADDED_NUMBER_FORMAT : GROUPED_NUMBER_FORMAT;
  return withNumberMarks(format.format(signed));
}

// The grouped text of a value, for the sidebar's lens preview.
function groupedNumberText(value) {
  return withNumberMarks(GROUPED_NUMBER_FORMAT.format(value));
}

// Intl writes US marks; this swaps in the ones the number format function
// returns.
const withNumberMarks = (formatted) => {
  const marks = numberFormat();
  return formatted.replace(/[,.]/g, (mark) => (mark === ',' ? marks.group : marks.decimal));
};
