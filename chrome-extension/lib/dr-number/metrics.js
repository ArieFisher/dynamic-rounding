// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * DynamicRounding lens metrics and the lens choice rule. The vocabulary's
 * "Lens metrics" section defines each figure, and the rule "The lens choice
 * takes -0.25 only when its gain in rounding error is large" in
 * docs/design.md holds the lens choice rule. js/lens-metrics-cases.json holds
 * the case table.
 */

const DR_LENS_METRICS = (() => {
  'use strict';

  function roundingError(pairs) {
    let differenceSum = 0;
    let originalSum = 0;
    for (const { original, simplified } of pairs) {
      differenceSum += Math.abs(original - simplified);
      originalSum += Math.abs(original);
    }
    return originalSum === 0 ? null : differenceSum / originalSum;
  }

  // A Set holds 0 and -0 as one value.
  function distinctValues(values) {
    return new Set(values).size;
  }

  function significantDigitCount(value) {
    // Fifteen digits drop floating-point error, so 0.1 + 0.2 counts as 0.3.
    // toExponential with no argument writes the fewest digits that read back
    // as the same number, with no leading or trailing zero. It writes 0 as
    // "0e+0", so 0 counts as 1.
    const mantissa = Number(Math.abs(value).toPrecision(15)).toExponential().split('e')[0];
    return mantissa.replace('.', '').length;
  }

  function meanSignificantDigits(values) {
    if (values.length === 0) return null;
    let sum = 0;
    for (const value of values) sum += significantDigitCount(value);
    return sum / values.length;
  }

  function lensMetrics(pairs) {
    const originals = pairs.map((pair) => pair.original);
    const simplified = pairs.map((pair) => pair.simplified);
    return {
      roundingError: roundingError(pairs),
      distinctValues: { original: distinctValues(originals), simplified: distinctValues(simplified) },
      significantDigits: { original: meanSignificantDigits(originals), simplified: meanSignificantDigits(simplified) },
    };
  }

  // coarse holds the metrics record at -0.5, and fine the one at -0.25, both of
  // one dataset.
  function lensChoice(coarse, fine) {
    const digits = fine.significantDigits.simplified;
    const allowance = Math.max(1, Math.floor(coarse.distinctValues.simplified / 10));
    const withinAllowance = fine.distinctValues.simplified <= coarse.distinctValues.simplified + allowance;
    // A dataset of zeros, or an empty one, has no rounding error, so both
    // records hold null. null compares as 0, and 0 is not below 0, so neither
    // condition holds.
    const roundingErrorFellBelow = (fraction) => fine.roundingError < coarse.roundingError * fraction;
    const firstCondition = digits < 2 && roundingErrorFellBelow(withinAllowance ? 1 : 0.5);
    const secondCondition = digits < 3 && withinAllowance && roundingErrorFellBelow(0.3);
    return firstCondition || secondCondition ? -0.25 : -0.5;
  }

  return {
    lensMetrics,
    lensChoice,
  };
})();
