// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * The rounding of numbers, and the text of the steps and order of magnitude
 * labels in the lens preview. Reads no source. docs/design.md "How the code is
 * shared" holds where this file loads and why it holds no export line.
 */

const DR_ROUNDING = (() => {
  'use strict';

  // Through floating-point error, absnum / step can be just below a value
  // ending in .5 (1.15 / 0.1 is 11.499999999999998). Without this addition,
  // 1.15 at offset -1 returns 1.1, not 1.2.
  const EPSILON = 1e-9;

  function magnitudeOf(num) {
    return Math.floor(Math.log10(Math.abs(num)));
  }

  function roundWithOffset(num, offset) {
    if (num === 0) return 0;

    const sign = num < 0 ? -1 : 1;
    const absnum = Math.abs(num);
    const step = stepForOffset(absnum, offset);

    const raw = Math.round(absnum / step + EPSILON) * step;
    // The order of magnitude floor: docs/design.md "A result never falls below
    // the value's own order of magnitude".
    const floor_oom = Math.pow(10, magnitudeOf(absnum));
    let result = Math.max(raw, floor_oom);

    // The integer offset floor: docs/design.md "At a fractional offset above 1
    // in size, the result is never smaller than the result at the integer
    // offset nearer zero".
    const int_offset = Math.trunc(offset);
    if (!Number.isInteger(offset) && int_offset !== 0) {
      result = Math.max(result, roundWithOffset(absnum, int_offset));
    }

    if (result >= 10) {
      result = Math.round(result);
    }

    // docs/design.md "Results hold at most 12 significant digits".
    result = Number(result.toPrecision(12));

    return sign * result;
  }

  // A dataset of zeros has no max magnitude, so its values sit in the other band.
  function inTopBand(mag, max_mag, num_top) {
    return max_mag !== null && (max_mag - mag) < num_top;
  }

  function roundValueSetAware(num, max_mag, offset_top, offset_other, num_top) {
    const offset = inTopBand(magnitudeOf(num), max_mag, num_top) ? offset_top : offset_other;
    return roundWithOffset(num, offset);
  }

  function stepForOffset(num, offset) {
    const current_mag = magnitudeOf(num);
    if (Number.isInteger(offset)) {
      return Math.pow(10, current_mag + offset);
    }
    const f = Math.abs(offset - Math.trunc(offset));
    return f * Math.pow(10, current_mag + Math.ceil(offset));
  }

  // A step, or the power of ten in an order of magnitude label, as the lens
  // preview shows it.
  function formatStep(step) {
    if (!isFinite(step)) return "0";
    if (step >= 1e9) return trimNum(step / 1e9) + "B";
    if (step >= 1e6) return trimNum(step / 1e6) + "M";
    if (step >= 1e3) return trimNum(step / 1e3) + "k";
    return trimNum(step);
  }

  // Three significant digits hold the step of every stop in full, such as 250 or
  // 0.0025, and cut floating-point noise.
  function trimNum(n) {
    return String(Number(n.toPrecision(3)));
  }

  function findMaxMagnitude(dataset) {
    let max_mag = null;
    for (const num of dataset.flat()) {
      if (!Number.isFinite(num) || num === 0) continue;
      const mag = magnitudeOf(num);
      if (max_mag === null || mag > max_mag) {
        max_mag = mag;
      }
    }
    return max_mag;
  }

  return {
    magnitudeOf,
    roundWithOffset,
    inTopBand,
    roundValueSetAware,
    stepForOffset,
    formatStep,
    findMaxMagnitude,
  };
})();
