# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
"""
DynamicRounding - Dynamic rounding for readable data
https://github.com/ArieFisher/dynamic-rounding
MIT License
"""

import math
from decimal import Decimal, ROUND_HALF_UP
from importlib.metadata import version, PackageNotFoundError
from typing import Union, List, Optional, Any

try:
    __version__ = version("dynamic-rounding")
except PackageNotFoundError:
    __version__ = "0.0.0+unknown"

DEFAULT_OFFSET = -0.5
X_FLOOR_THRESHOLD: float = 1
VALIDATION_LIMIT = 20
EPSILON = 1e-9


def round_dynamic(
    data: Union[float, int, List[Any], Any],
    offset: Optional[float] = None,
    offset_top: Optional[float] = None,
    offset_other: Optional[float] = None,
    num_top: int = 1,
    enforce_numeric: bool = False,
) -> Union[int, float, None, List[Any], Any]:
    """
    Round numbers dynamically based on order of magnitude.
    
    Modes:
        Single: round_dynamic(value) or round_dynamic(value, offset=-1)
        Dataset: round_dynamic([list of values], offset_top=-0.5, offset_other=-0.5)
    
    Args:
        data: A single number or list of numbers to round.
        offset: OoM offset for single mode (default: -0.5).
        offset_top: OoM offset for the top band in dataset mode (default: -0.5).
        offset_other: OoM offset for the other band in dataset mode
            (default: offset_top).
        num_top: How many orders of magnitude, counting down from the max
            magnitude and including it, form the top band (default: 1).
        enforce_numeric: If True, raise ValueError for non-numeric values.
            If False (default), non-numeric values pass through unchanged.
    
    Returns:
        Rounded value(s). Returns None for None. Returns int when the result is
        a whole number and either the input was an int or the result is under
        10 in size, otherwise returns float. Non-numeric values pass through
        unchanged unless enforce_numeric=True.
    
    Examples:
        >>> round_dynamic(87654321)
        90000000
        >>> round_dynamic(87654321, offset=-1)
        88000000
        >>> round_dynamic([4428910, 983321, 42109])
        [4500000, 1000000, 40000]
        >>> round_dynamic("hello")  # pass-through
        'hello'
    """
    if isinstance(data, (list, tuple)):
        return _dataset_mode(list(data), offset_top, offset_other, num_top, enforce_numeric)
    else:
        return _single_mode(data, offset, enforce_numeric)


def _single_mode(
    value: Any,
    offset: Optional[float],
    enforce_numeric: bool,
) -> Union[int, float, None, Any]:
    """Round a single value based on its own order of magnitude."""
    if offset is None:
        offset = DEFAULT_OFFSET
    _validate_offset(offset, "offset")
    
    if value is None:
        return None
    
    if value == 0:
        return _preserve_type(0.0, value)
    
    if not isinstance(value, (int, float)) or not math.isfinite(value):
        if enforce_numeric:
            raise ValueError(f"Cannot round non-numeric value: {value}")
        return value
    
    result = _round_with_offset(value, offset)
    return _preserve_type(result, value)


def _dataset_mode(
    values: List[Any],
    offset_top: Optional[float],
    offset_other: Optional[float],
    num_top: int,
    enforce_numeric: bool,
) -> List[Any]:
    """Round a list set-aware, against the list's max magnitude."""
    if offset_top is None:
        offset_top = DEFAULT_OFFSET
    if offset_other is None:
        offset_other = offset_top
    
    _validate_offset(offset_top, "offset_top")
    _validate_offset(offset_other, "offset_other")
    
    max_mag = _find_max_magnitude(values)
    
    result = []
    for value in values:
        if value is None:
            result.append(None)
        elif value == 0:
            result.append(_preserve_type(0.0, value))
        elif not isinstance(value, (int, float)) or not math.isfinite(value):
            if enforce_numeric:
                raise ValueError(f"Cannot round non-numeric value: {value}")
            result.append(value)
        else:
            current_mag = math.floor(math.log10(abs(value)))
            if max_mag is not None and (max_mag - current_mag) < num_top:
                selected_offset = offset_top
            else:
                selected_offset = offset_other
            rounded = _round_with_offset(value, selected_offset)
            result.append(_preserve_type(rounded, value))
    
    return result


def _find_max_magnitude(values: List[Any]) -> Optional[int]:
    """Find the maximum order of magnitude in a list of numbers."""
    max_mag = None
    for value in values:
        if value is not None and isinstance(value, (int, float)) and value != 0:
            try:
                if math.isfinite(value):
                    mag = math.floor(math.log10(abs(value)))
                    if max_mag is None or mag > max_mag:
                        max_mag = mag
            except (ValueError, TypeError):
                continue
    return max_mag


def _strip_noise_12sig(value: float) -> float:
    """
    Round a non-negative float to 12 significant digits, ties away from zero.

    Matches JavaScript's ``Number(x.toPrecision(12))`` bit-for-bit, including
    at exact half-tie boundaries. Python's own ``f'{x:.12g}'`` formatting
    rounds ties to even (banker's rounding), which disagrees with JavaScript
    at values like 1234567890125 -> JavaScript 1234567890130, ``.12g``
    1234567890120.
    ``_round_with_offset`` only ever calls this on a non-negative value (the
    sign is re-applied by the caller afterward), so away-from-zero and
    away-from-positive-infinity coincide here.
    """
    if value == 0:
        return 0.0
    # Decimal(value) captures the exact binary value of the float, the same
    # value JavaScript's toPrecision(12) rounds from -- not the shortest
    # round-trip decimal string (which Decimal(str(value)) or
    # Decimal(repr(value)) would give, and which can disagree with the exact
    # value at the digit a half-tie is decided on).
    exact = Decimal(value)
    exponent = exact.adjusted()  # position of the most-significant digit
    quantum = Decimal(1).scaleb(exponent - 11)  # 12 significant digits
    quantized = exact.quantize(quantum, rounding=ROUND_HALF_UP)
    return float(quantized)


def _round_half_up(value: float) -> int:
    """
    Round a non-negative value to a whole number, half up.

    JavaScript's ``Math.round`` rounds a tie up at any size. Python's built-in
    ``round`` sends it to the even neighbor instead, which disagrees with the
    JavaScript rounding on values like 16777216.5.
    """
    whole = math.floor(value)
    return whole + 1 if value - whole >= 0.5 else whole


def _round_with_offset(value: float, offset: float) -> float:
    """
    Round a number using the offset model.

    Integer offsets:
        0  -> the value's own order of magnitude (OoM)
        -1 -> one OoM finer
        1  -> one OoM coarser

    Fractional offsets are sign-aware. The step is
    ``|frac(offset)| * 10 ** (current_mag + ceil(offset))``, so:
        -0.5 -> half-step within the current OoM    (e.g. 87M -> 85M)
        +0.5 -> half-step toward the next-larger OoM (e.g. 87M -> 100M)
        -1.5 -> half-step within one OoM finer       (e.g. 87M -> 87M)
        +1.5 -> half-step toward two OoMs larger     (e.g. 87M -> 100M after
                the integer offset floor)

    A result of 10 or more in size is a whole number, half up, as the
    JavaScript rounding does. Rounding runs on the absolute value, and the
    sign is re-applied after.
    """
    if value == 0:
        return 0

    sign = -1 if value < 0 else 1
    absval = abs(value)
    current_mag = math.floor(math.log10(absval))

    if float(offset).is_integer():
        target_mag = current_mag + int(offset)
        step = 10 ** target_mag
    else:
        target_mag = current_mag + math.ceil(offset)
        fraction = abs(offset - math.trunc(offset))
        step = fraction * (10 ** target_mag)

    raw = _round_half_up(absval / step + EPSILON) * step
    # The order of magnitude floor: docs/design.md "A result never falls below
    # the value's own order of magnitude".
    floor_oom = 10 ** current_mag

    result = max(raw, floor_oom)

    # The integer offset floor: docs/design.md "At a fractional offset above 1
    # in size, the result is never smaller than the result at the integer
    # offset nearer zero".
    if not float(offset).is_integer():
        int_offset = math.trunc(offset)
        if abs(int_offset) >= X_FLOOR_THRESHOLD:
            int_offset_result = _round_with_offset(absval, int_offset)
            result = max(result, abs(int_offset_result))

    if result >= 10:
        result = _round_half_up(result)

    # docs/design.md "Results hold at most 12 significant digits".
    result = _strip_noise_12sig(result)

    return sign * result


def _preserve_type(result: float, original_value: Any) -> Union[int, float]:
    """
    Preserve input type when possible, and trim trailing zeros for small results.

    Returns int if:
        - original_value was int and result is a whole number, OR
        - |result| < 10 and result is a whole number (trim trailing zeros)
    Otherwise returns float.
    """
    if isinstance(original_value, int) and result == int(result):
        return int(result)
    if abs(result) < 10 and result == int(result):
        return int(result)
    return result


def _validate_offset(offset: float, param_name: str) -> None:
    """Validate that offset is within acceptable range."""
    if offset < -VALIDATION_LIMIT or offset > VALIDATION_LIMIT:
        raise ValueError(
            f"{param_name} must be between -{VALIDATION_LIMIT} and {VALIDATION_LIMIT}, got {offset}"
        )