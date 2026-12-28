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
from typing import Iterator, Optional

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False

from . import (
    DEFAULT_OFFSET,
    _magnitude_of,
    _preserve_type,
    _resolve_offset,
    _round_with_offset,
    _select_offset_by_band,
)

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
GROUP_MARK_REGEX = re.compile(r'[,\s]')
# The group shape: a first group of one to three digits, then groups of
# exactly three, each after a comma or each after whitespace. A line break
# never groups digits. [0-9] rather than \d, because \d matches non-ASCII
# digits in Python.
GROUP_SHAPE_REGEX = re.compile(r'^[+-]?[0-9]{1,3}(?:(?:,[0-9]{3})+|(?:[^\S\r\n]+[0-9]{3})+)$')
# The Unicode dashes and minus signs that read as an ASCII "-", e.g. a pasted
# en dash.
DASH_REGEX = re.compile(r'[‐-―−﹘﹣－]')


def _is_number_shape(run: str) -> bool:
    """The number shape test: True when the run holds no group mark, or when
    its group marks are of one kind and sit in the group shape before the
    decimal mark. "13,63", "1.234,56" and "416 555 1234" fail."""
    whole, _, fraction = run.partition('.')
    if GROUP_MARK_REGEX.search(fraction):
        return False
    return not GROUP_MARK_REGEX.search(whole) or GROUP_SHAPE_REGEX.match(whole) is not None


def _parse_number(value) -> Optional[float]:
    """
    Parse an int, a float, or a formatted string to a number.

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
        return float(value) if math.isfinite(value) else None

    if not isinstance(value, str):
        return None

    digits = FIRST_TO_LAST_DIGIT_REGEX.search(value)
    if digits and CLEAN_REGEX.search(digits.group(0)):
        return None
    cleaned = CLEAN_REGEX.sub('', DASH_REGEX.sub('-', value))
    cleaned = PARENS_REGEX.sub(r'-\1', cleaned)
    if not _is_number_shape(cleaned):
        return None
    plain = GROUP_MARK_REGEX.sub('', cleaned)
    # float() reads non-ASCII digits (e.g. fullwidth "５０"), and JavaScript's
    # Number() does not. The Chrome extension is the source of truth, so a
    # string with non-ASCII digits is not a number here either.
    if not plain.isascii():
        return None
    try:
        return float(plain)
    except ValueError:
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
        0    1000.0
        1    -500.0
        2     hello
        dtype: object
    """
    if not PANDAS_AVAILABLE:
        raise ImportError("pandas is required for this function. Install with: pip install pandas")
    
    if offset_top is not None or offset_other is not None:
        select_offset = _select_offset_by_band(
            _series_magnitudes(series), offset_top, offset_other, num_top
        )
    else:
        single_offset = _resolve_offset(offset, DEFAULT_OFFSET, "offset")
        select_offset = lambda _: single_offset

    def round_value(val):
        if pd.isna(val):
            return val

        parsed = _parse_number(val)
        if parsed is None:
            if enforce_numeric:
                raise ValueError(f"Cannot round non-numeric value: {val}")
            return val

        if parsed == 0:
            return _preserve_type(0.0, val)

        return _preserve_type(_round_with_offset(parsed, select_offset(parsed)), val)

    return series.apply(round_value)


def _series_magnitudes(series: "pd.Series") -> Iterator[int]:
    """Yield the order of magnitude of each nonzero number in a Series, parsed strings included."""
    for val in series:
        parsed = None if pd.isna(val) else _parse_number(val)
        if parsed:
            yield _magnitude_of(parsed)
