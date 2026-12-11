// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * DynamicRounding lib/dr-number package object.
 *
 * Loaded LAST within lib/dr-number, because this script reads each name below
 * as it loads. DR_NUMBER groups every top-level function declaration of the
 * package's other files. Callers still call the bare names; only the package
 * checks in the tests read DR_NUMBER.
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
