# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
"""
DynamicRounding - Dynamic rounding for readable data
https://github.com/ArieFisher/dynamic-rounding
MIT License
"""

import math
from decimal import Decimal, ROUND_HALF_UP
from importlib.metadata import version, PackageNotFoundError
from typing import Union, Iterable, List, Optional, Any, Callable

try:
    __version__ = version("dynamic-rounding")
except PackageNotFoundError:
    __version__ = "0.0.0+unknown"

DEFAULT_OFFSET = -0.5
X_FLOOR_THRESHOLD: float = 1
OFFSET_LIMIT = 20
# The comment above EPSILON in the Chrome extension's core/rounding.js gives the
# reason.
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
        data: A single number, or a list or tuple of numbers, to round.
        offset: OoM offset for single mode (default: -0.5).
        offset_top: OoM offset for the top band in dataset mode (default: -0.5).
        offset_other: OoM offset for the other band in dataset mode
            (default: offset_top).
        num_top: How many orders of magnitude, counting down from the max
            magnitude and including it, form the top band (default: 1). Must
            be a whole number of 1 or more; any other value raises ValueError.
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
    offset = _resolve_offset(offset, DEFAULT_OFFSET, "offset")

    return _round_value(value, lambda _: offset, enforce_numeric)


def _dataset_mode(
    values: List[Any],
    offset_top: Optional[float],
    offset_other: Optional[float],
    num_top: int,
    enforce_numeric: bool,
) -> List[Any]:
    """Round a list set-aware, against the list's max magnitude."""
    numbers = (
        value
        for value in values
        if isinstance(value, (int, float)) and math.isfinite(value)
    )
    select_offset = _select_offset_by_band(numbers, offset_top, offset_other, num_top)

    return [_round_value(value, select_offset, enforce_numeric) for value in values]


def _select_offset_by_band(
    numbers: Iterable[Optional[float]],
    offset_top: Optional[float],
    offset_other: Optional[float],
    num_top: int,
) -> Callable[[float], float]:
    """
    Return the function that gives a nonzero number its band's offset, against
    the max magnitude of the numbers. A None or a zero has no magnitude.
    """
    offset_top = _resolve_offset(offset_top, DEFAULT_OFFSET, "offset_top")
    offset_other = _resolve_offset(offset_other, offset_top, "offset_other")
    num_top = _resolve_num_top(num_top)

    # When numbers holds no nonzero number, any number rounded later is in the
    # other band.
    max_mag = max((_magnitude_of(number) for number in numbers if number), default=math.inf)

    def select_offset(value: float) -> float:
        in_top_band = max_mag - _magnitude_of(value) < num_top
        return offset_top if in_top_band else offset_other

    return select_offset


def _round_value(
    value: Any,
    select_offset: Callable[[float], float],
    enforce_numeric: bool,
) -> Union[int, float, None, Any]:
    """Round one value at the offset select_offset returns for it."""
    if value is None:
        return None

    is_number = value == 0 or (isinstance(value, (int, float)) and math.isfinite(value))
    return _round_number(value if is_number else None, value, select_offset, enforce_numeric)


def _round_number(
    number: Optional[float],
    original_value: Any,
    select_offset: Callable[[float], float],
    enforce_numeric: bool,
) -> Any:
    """
    Round the number read from original_value. With no number, pass
    original_value through or, with enforce_numeric, raise ValueError.
    """
    if number is None:
        if enforce_numeric:
            raise ValueError(f"Cannot round non-numeric value: {original_value}")
        return original_value

    if number == 0:
        return _preserve_type(0.0, original_value)

    return _preserve_type(_round_with_offset(number, select_offset(number)), original_value)


def _magnitude_of(value: float) -> int:
    """Return the order of magnitude of a nonzero number."""
    return math.floor(math.log10(abs(value)))


def _strip_noise_12sig(value: float) -> float:
    """
    Round a non-negative number to 12 significant digits, ties away from zero.

    Matches JavaScript's ``Number(x.toPrecision(12))`` bit-for-bit, including
    at exact half-tie boundaries. Python's own ``f'{x:.12g}'`` formatting
    rounds ties to even (banker's rounding), which disagrees with JavaScript
    at values like 1234567890125 -> JavaScript 1234567890130, ``.12g``
    1234567890120.
    """
    # Decimal(value) holds the exact binary value, which JavaScript's
    # toPrecision(12) rounds from. Decimal(str(value)) holds the shortest
    # round-trip decimal string, which can differ at the digit that settles a
    # tie.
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
    Round a nonzero number to the step its offset gives.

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

    Under the whole-number snap, a result of 10 or more in size is a whole
    number, half up.
    """
    sign = -1 if value < 0 else 1
    absval = abs(value)
    current_mag = _magnitude_of(absval)
    is_integer_offset = float(offset).is_integer()

    if is_integer_offset:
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
    if not is_integer_offset:
        int_offset = math.trunc(offset)
        if abs(int_offset) >= X_FLOOR_THRESHOLD:
            result = max(result, _round_with_offset(absval, int_offset))

    if result >= 10:
        result = _round_half_up(result)

    # docs/design.md "Results hold at most 12 significant digits".
    result = _strip_noise_12sig(result)

    return sign * result


def _preserve_type(result: float, original_value: Any) -> Union[int, float]:
    """
    Return a whole-number result as an int when the original value was an int
    or the result is under 10 in size, and any other result unchanged.
    """
    if (isinstance(original_value, int) or abs(result) < 10) and result == int(result):
        return int(result)
    return result


def _resolve_offset(offset: Optional[float], default: float, param_name: str) -> float:
    """
    Return the offset, or the default when it is None. Raise ValueError when
    the result is over OFFSET_LIMIT in size.
    """
    if offset is None:
        offset = default
    if offset < -OFFSET_LIMIT or offset > OFFSET_LIMIT:
        raise ValueError(
            f"{param_name} must be between -{OFFSET_LIMIT} and {OFFSET_LIMIT}, got {offset}"
        )
    return offset


def _resolve_num_top(num_top: Any) -> int:
    """
    Return num_top as a whole number of 1 or more. Raise ValueError otherwise.
    """
    if isinstance(num_top, bool) or not isinstance(num_top, (int, float)):
        raise ValueError(f"num_top must be a whole number of 1 or more, got {num_top!r}")
    if isinstance(num_top, float):
        if not math.isfinite(num_top) or not num_top.is_integer():
            raise ValueError(f"num_top must be a whole number of 1 or more, got {num_top!r}")
        num_top = int(num_top)
    if num_top < 1:
        raise ValueError(f"num_top must be a whole number of 1 or more, got {num_top!r}")
    return num_top
