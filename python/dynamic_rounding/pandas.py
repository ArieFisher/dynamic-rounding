# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
"""
Pandas integration for DynamicRounding.

round_dynamic_series needs pandas, from the `pandas` extra.

Usage:
    from dynamic_rounding.pandas import round_dynamic_series
    rounded = round_dynamic_series(df['revenue'])
"""

import math
import re
from typing import Optional

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

from . import _round_with_offset, _validate_offset, _preserve_type, DEFAULT_OFFSET

# A partial copy of the format marks in the Chrome extension's
# core/reader.js, holding only some of its currency signs.
# Whitespace between two digits stays; the comment above CLEAN_REGEX in
# reader.js gives the reason. A whitespace run goes when it starts after a
# non-digit or ends before a non-digit.
CLEAN_REGEX = re.compile(r'[$€£¥%]|(?<![0-9\s])\s+|(?<=[0-9])\s+(?![\s0-9])')
PARENS_REGEX = re.compile(r'^\((.+)\)$')
# A string from its first digit to its last. A format mark removed from inside
# it would join two parts that were written apart ("1 E5", "1$5").
FIRST_TO_LAST_DIGIT_REGEX = re.compile(r'[0-9].*[0-9]', re.DOTALL)
# The group shape: a first group of one to three digits, then groups of
# exactly three, each after one group mark, a comma in US style or
# whitespace. A group mark counts only in this shape and only before the
# decimal dot, so "13,63", "1.234,56" and "416 555 1234" are not numbers. A
# run with no group mark goes to float(). [0-9] rather than \d, because \d
# matches non-ASCII digits in Python.
GROUP_SHAPE_REGEX = re.compile(r'^[+-]?[0-9]{1,3}(?:,[0-9]{3})+$')
GROUP_SPACE_SHAPE_REGEX = re.compile(r'^[+-]?[0-9]{1,3}(?:[^\S\r\n]+[0-9]{3})+$')
WHITESPACE_REGEX = re.compile(r'\s+')
# Unicode dash/minus variants normalized to an ASCII "-" before parsing, so a
# leading unusual dash (e.g. a pasted en dash or minus sign) reads as a
# minus sign instead of failing to parse.
DASH_REGEX = re.compile(r'[‐-―−﹘﹣－]')


def _is_number_shape(run: str) -> bool:
    """The number shape test: True when every group mark in the run, a comma
    or whitespace, sits in the group shape before the decimal mark, and the
    run holds one kind of group mark, or the run holds no group mark."""
    whole, _, fraction = run.partition('.')
    if ',' in fraction or WHITESPACE_REGEX.search(fraction):
        return False
    has_comma = ',' in whole
    has_space = WHITESPACE_REGEX.search(whole) is not None
    if not has_comma and not has_space:
        return True
    if has_comma and has_space:
        return False
    shape = GROUP_SHAPE_REGEX if has_comma else GROUP_SPACE_SHAPE_REGEX
    return shape.match(whole) is not None


def _parse_number(value) -> Optional[float]:
    """
    Parse an int, a float, or a formatted string to a number (JS-compatible).

    Handles:
        - Currency signs: $, €, £, ¥
        - Group marks: commas and spaces ("1,234", "1 234 567"), under
          the number shape test
        - Percent signs: 50% → 50
        - Unicode dash/minus variants normalized to "-"
        - Bracketed numbers: (500) → -500

    Returns:
        Parsed float, or None if parsing fails.
    """
    if isinstance(value, (int, float)):
        if math.isfinite(value):
            return float(value)
        return None

    if isinstance(value, str):
        cleaned = value.strip()
        if not cleaned:
            return None
        digits = FIRST_TO_LAST_DIGIT_REGEX.search(cleaned)
        if digits and CLEAN_REGEX.search(digits.group(0)):
            return None
        cleaned = DASH_REGEX.sub('-', cleaned)
        cleaned = CLEAN_REGEX.sub('', cleaned)
        match = PARENS_REGEX.match(cleaned)
        if match:
            cleaned = '-' + match.group(1)
        if not cleaned:
            return None
        if not _is_number_shape(cleaned):
            return None
        plain = WHITESPACE_REGEX.sub('', cleaned).replace(',', '')
        # float() normalizes non-ASCII digits (e.g. fullwidth "５０") to their
        # numeric value, but JS's Number() does not. Reject non-ASCII strings
        # here so this parser passes them through unchanged, matching the
        # Chrome extension (the source of truth) and js/round_dynamic.js.
        if not plain.isascii():
            return None
        try:
            return float(plain)
        except ValueError:
            return None

    return None


def round_dynamic_series(
    series: "pd.Series",
    offset: Optional[float] = None,
    offset_top: Optional[float] = None,
    offset_other: Optional[float] = None,
    num_top: int = 1,
    enforce_numeric: bool = False,
) -> "pd.Series":
    """
    Round a pandas Series dynamically based on order of magnitude.
    
    If neither `offset_top` nor `offset_other` is provided, single mode rounds
    each value against its own order of magnitude. If either is provided,
    dataset mode rounds set-aware, against the Series' max magnitude.

    Args:
        series: A pandas Series of numbers to round.
        offset: OoM offset for single mode (default: -0.5).
        offset_top: OoM offset for the top band in dataset mode (default: -0.5).
        offset_other: OoM offset for the other band in dataset mode
            (default: offset_top).
        num_top: How many orders of magnitude, counting down from the max
            magnitude and including it, form the top band (default: 1).
        enforce_numeric: If True, raise ValueError for unparseable non-numeric values.
            If False (default), unparseable values pass through unchanged.
    
    Returns:
        A new Series with rounded values. Strings like "$1,200" or "(500)" are
        parsed before rounding. A value returns int when the result is a whole
        number and either the input was an int or the result is under 10 in
        size, otherwise float.
    
    Examples:
        >>> import pandas as pd
        >>> from dynamic_rounding.pandas import round_dynamic_series
        >>> s = pd.Series([4428910, 983321, 42109])
        >>> round_dynamic_series(s)
        0    4500000
        1    1000000
        2      40000
        dtype: int64
        >>> s = pd.Series(["$1,200", "(500)", "hello"])
        >>> round_dynamic_series(s)
        0    1200.0
        1    -500.0
        2     hello
        dtype: object
    """
    if not PANDAS_AVAILABLE:
        raise ImportError("pandas is required for this function. Install with: pip install pandas")
    
    dataset_mode = offset_top is not None or offset_other is not None
    
    if dataset_mode:
        return _dataset_mode_series(series, offset_top, offset_other, num_top, enforce_numeric)
    else:
        return _single_mode_series(series, offset, enforce_numeric)


def _single_mode_series(
    series: "pd.Series",
    offset: Optional[float],
    enforce_numeric: bool,
) -> "pd.Series":
    """Round each value against its own order of magnitude."""
    if offset is None:
        offset = DEFAULT_OFFSET
    _validate_offset(offset, "offset")
    
    def round_value(val):
        original_val = val
        
        if pd.isna(val):
            return val
        
        parsed = _parse_number(val)
        
        if parsed is None:
            if enforce_numeric:
                raise ValueError(f"Cannot round non-numeric value: {val}")
            return val  # pass-through
        
        if parsed == 0:
            return _preserve_type(0.0, original_val)
        
        result = _round_with_offset(parsed, offset)
        return _preserve_type(result, original_val)
    
    return series.apply(round_value)


def _dataset_mode_series(
    series: "pd.Series",
    offset_top: Optional[float],
    offset_other: Optional[float],
    num_top: int,
    enforce_numeric: bool,
) -> "pd.Series":
    """Round a Series set-aware, against the Series' max magnitude."""
    if offset_top is None:
        offset_top = DEFAULT_OFFSET
    if offset_other is None:
        offset_other = offset_top
    
    _validate_offset(offset_top, "offset_top")
    _validate_offset(offset_other, "offset_other")
    
    max_mag = _find_max_magnitude_series(series)
    
    def round_value(val):
        original_val = val
        
        if pd.isna(val):
            return val
        
        parsed = _parse_number(val)
        
        if parsed is None:
            if enforce_numeric:
                raise ValueError(f"Cannot round non-numeric value: {val}")
            return val  # pass-through
        
        if parsed == 0:
            return _preserve_type(0.0, original_val)
        
        current_mag = math.floor(math.log10(abs(parsed)))
        if max_mag is not None and (max_mag - current_mag) < num_top:
            selected_offset = offset_top
        else:
            selected_offset = offset_other
        
        result = _round_with_offset(parsed, selected_offset)
        return _preserve_type(result, original_val)
    
    return series.apply(round_value)


def _find_max_magnitude_series(series: "pd.Series") -> Optional[int]:
    """Find the max magnitude of a Series, parsed strings included."""
    max_mag = None
    for val in series:
        if pd.isna(val):
            continue
        parsed = _parse_number(val)
        if parsed is not None and parsed != 0:
            mag = math.floor(math.log10(abs(parsed)))
            if max_mag is None or mag > max_mag:
                max_mag = mag
    return max_mag
