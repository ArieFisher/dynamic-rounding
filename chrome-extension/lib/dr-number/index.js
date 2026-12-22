// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * DynamicRounding number library package object. The number library is the
 * core folder's number files, rounding.js through identifiers.js, and
 * metrics.js in this folder.
 *
 * Loaded after those files, because this script reads each name below as it
 * loads. DR_NUMBER groups every top-level function declaration of those
 * files. Callers still call the bare names; only the package checks in the
 * tests read DR_NUMBER.
 */

const DR_NUMBER = {
  // rounding.js
  magnitudeOf,
  roundWithOffset,
  inTopBand,
  roundValueSetAware,
  stepForOffset,
  formatStep,
  trimNum,
  findMaxMagnitude,

  // reader.js
  numberFormat,
  withoutGroupMarks,
  groupShapePattern,
  isNumberShape,
  toNumber,
  escapeRegexSource,

  // settings.js
  lettersToColIndex,
  parseRangeEndpoint,
  parseRangeToken,
  parseRangeExpr,
  isInRanges,
  resolveOffset,
  resolveNumTop,

  // numbers-in-text.js
  anyCaseSource,
  matchUnitNumber,
  getExclusionReason,
  touchesCurrencySign,
  touchesSwitchedOffSign,
  takesCurrencyPadding,
  getQuoteMaskedRanges,
  overlapsMaskedRange,
  extractNumbersInText,
  bracketSignSpan,
  isBracketedNegative,
  matchBracketedNumber,
  pureNumberSpan,

  // dates.js
  knownDate,
  fullYear,
  findDates,
  isAmbiguousDate,
  isClockTimeInRange,
  readClockTime,
  findBareYears,
  findClockTimes,
  findISODateTimes,
  roundDate,
  roundClockTime,
  roundTime,
  getEraYearMaskedRanges,
  getMonthDayMaskedRanges,

  // write-back.js
  formatNumber,
  groupedNumberText,

  // identifiers.js
  matchIdentifierShape,
  getIdentifierMaskedRanges,
  findIdentifiers,
  getAddressRanges,

  // metrics.js
  roundingError,
  distinctValues,
  significantDigitCount,
  meanSignificantDigits,
  lensMetrics,
  roundingErrorFellBelow,
  lensChoice,
};
