# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
"""Tests for core dynamic_rounding functionality."""

import pytest
import math
from dynamic_rounding import round_dynamic


class TestSingleMode:
    """Tests for single value rounding."""

    def test_zero_returns_int_zero(self):
        assert round_dynamic(0) == 0
        assert isinstance(round_dynamic(0), int)
    
    def test_negative_value_keeps_sign(self):
        assert round_dynamic(-87654321) == -90000000
        assert round_dynamic(-4321) == -4500
    
    def test_decimal_value_rounds_to_half_step(self):
        assert round_dynamic(0.087654321) == 0.09
        assert math.isclose(round_dynamic(0.0004321), 0.00045, rel_tol=1e-9)
    
    def test_none_returns_none(self):
        assert round_dynamic(None) is None


class TestTypePreservation:
    """Tests for type preservation (int → int when result is whole number)."""
    
    def test_int_input_returns_int(self):
        result = round_dynamic(87654321)
        assert result == 90000000
        assert isinstance(result, int)
    
    def test_int_input_in_list_returns_int(self):
        result = round_dynamic([4428910, 983321])
        assert result[0] == 4500000
        assert isinstance(result[0], int)
    
    def test_float_input_returns_float(self):
        result = round_dynamic(87654321.0)
        assert result == 90000000.0
        assert isinstance(result, float)
    
    def test_fractional_result_returns_float(self):
        result = round_dynamic(0.087654321)  # float input
        assert result == 0.09
        assert isinstance(result, float)


class TestPassThrough:
    """Tests for non-numeric pass-through behavior."""
    
    def test_string_passes_through(self):
        assert round_dynamic("hello") == "hello"
    
    def test_string_in_list_passes_through(self):
        result = round_dynamic([1000, "hello", 2000])
        assert result[0] == 1000
        assert result[1] == "hello"
        assert result[2] == 2000


class TestEnforceNumeric:
    """Tests for enforce_numeric parameter."""
    
    def test_enforce_numeric_raises_on_string(self):
        with pytest.raises(ValueError, match="Cannot round non-numeric"):
            round_dynamic("hello", enforce_numeric=True)
    
    def test_enforce_numeric_raises_on_string_in_list(self):
        with pytest.raises(ValueError, match="Cannot round non-numeric"):
            round_dynamic([1000, "hello", 2000], enforce_numeric=True)
    
    def test_enforce_numeric_allows_numbers(self):
        assert round_dynamic(1000, enforce_numeric=True) == 1000
        assert round_dynamic([1000, 2000], enforce_numeric=True) == [1000, 2000]


class TestDatasetMode:
    """Tests for dataset (list) rounding."""
    
    def test_default_offsets_round_both_bands_to_half_step(self):
        result = round_dynamic([4428910, 983321, 42109])
        assert result[0] == 4500000  # top band: offset_top=-0.5
        assert result[1] == 1000000  # other band: offset_other=-0.5
        assert result[2] == 40000    # other band: offset_other=-0.5
    
    def test_offset_top_alone_applies_to_both_bands(self):
        result = round_dynamic([4428910, 983321], offset_top=-1)
        assert result[0] == 4400000  # top band: offset_top=-1
        assert result[1] == 980000   # other band: falls back to offset_top=-1
    
    def test_offset_other_applies_to_other_band(self):
        result = round_dynamic([4428910, 983321], offset_top=-0.5, offset_other=-1)
        assert result[1] == 980000  # other band: offset_other=-1
    
    def test_num_top_2_puts_two_orders_of_magnitude_in_top_band(self):
        result = round_dynamic([4428910, 983321, 42109], offset_top=-0.5, offset_other=0, num_top=2)
        assert result[0] == 4500000  # OoM 6, top band
        assert result[1] == 1000000  # OoM 5, top band
        assert result[2] == 40000    # OoM 4, other band
    
    def test_empty_list_returns_empty_list(self):
        assert round_dynamic([]) == []
    
    def test_single_item_list_returns_rounded_item(self):
        result = round_dynamic([87654321])
        assert result == [90000000]
    
    def test_negative_value_in_list_keeps_sign(self):
        result = round_dynamic([-4428910, 983321])
        assert result[0] == -4500000
        assert result[1] == 1000000
    
    def test_none_in_list_returns_none(self):
        result = round_dynamic([4428910, None, 42109])
        assert result[0] == 4500000
        assert result[1] is None
        assert result[2] == 40000


class TestNumTop:
    """num_top takes a whole number of 1 or more in dataset mode."""

    @pytest.mark.parametrize("num_top,expected", [
        (1, [4000000, 980000, 42000]),
        (2, [4000000, 1000000, 42000]),
        (2.0, [4000000, 1000000, 42000]),
    ])
    def test_num_top_whole_number_returns_expected(self, num_top, expected):
        result = round_dynamic([4428910, 983321, 42109], offset_top=0, offset_other=-1, num_top=num_top)
        assert result == expected

    @pytest.mark.parametrize("num_top", [0, -1, 1.5, "2", "abc", None])
    def test_num_top_other_value_raises_value_error_naming_num_top(self, num_top):
        with pytest.raises(ValueError, match="num_top"):
            round_dynamic([4428910, 983321, 42109], offset_top=0, offset_other=-1, num_top=num_top)


class TestValidation:
    """Tests for parameter validation."""
    
    @pytest.mark.parametrize("offset", [21, -21])
    def test_offset_beyond_20_raises(self, offset):
        with pytest.raises(ValueError, match="offset must be between"):
            round_dynamic(1000, offset=offset)
    
    def test_offset_at_20_or_minus_20_does_not_raise(self):
        round_dynamic(1000, offset=20)
        round_dynamic(1000, offset=-20)


class TestEdgeCases:
    """Tests for edge cases."""
    
    def test_very_small_number_returns_close_value(self):
        result = round_dynamic(1e-10)
        assert math.isclose(result, 1e-10, rel_tol=0.1)
    
    def test_tuple_input_rounds_like_list(self):
        result = round_dynamic((4428910, 983321))
        assert result[0] == 4500000


class TestTrailingZeros:
    """Whole-number results under 10 in size return int; fractional results return float."""

    @pytest.mark.parametrize("value,offset,expected,expected_type", [
        (1.13, -0.5, 1, int),
        (-1.13, -0.5, -1, int),
        (1.76, -0.5, 2, int),
        (1.0, -0.5, 1, int),
        (1.42, -0.5, 1.5, float),
        # step=0.25*10^0=0.25; 1.42/0.25=5.68 → 6 → 1.5
        (1.42, -0.25, 1.5, float),
    ])
    def test_float_input_returns_expected_value_and_type(self, value, offset, expected, expected_type):
        result = round_dynamic(value, offset=offset)
        assert result == expected
        assert isinstance(result, expected_type)

    def test_list_of_1_13_and_1_42_returns_int_1_and_float_1_5(self):
        result = round_dynamic([1.13, 1.42], offset_top=-0.5)
        assert result[0] == 1
        assert isinstance(result[0], int)
        assert result[1] == 1.5
        assert isinstance(result[1], float)


# ---------------------------------------------------------------------------
# Sign-aware half-step, order of magnitude floor, and the integer offset
# floor, which X_FLOOR_THRESHOLD gates.
# ---------------------------------------------------------------------------


class TestSignAwareOffsets:
    """Offsets from -2 to 2, 0.5 apart, round each value from its own order of magnitude."""

    @pytest.mark.parametrize("value,offset,expected", [
        (87054321, 2, 10000000),
        (87054321, 1.5, 100000000),
        (87054321, 1, 100000000),
        (87054321, 0.5, 100000000),
        (87054321, 0, 90000000),
        (87054321, -0.5, 85000000),
        (87054321, -1, 87000000),
        (87054321, -1.5, 87000000),
        (87054321, -2, 87100000),
        (47054321, 2, 10000000),
        (47054321, 1.5, 10000000),
        (47054321, 1, 10000000),
        (47054321, 0.5, 50000000),
        (47054321, 0, 50000000),
        (47054321, -0.5, 45000000),
        (47054321, -1, 47000000),
        (47054321, -1.5, 47000000),
        (47054321, -2, 47100000),
        (17054321, 2, 10000000),
        (17054321, 1.5, 10000000),
        (17054321, 1, 10000000),
        (17054321, 0.5, 10000000),
        (17054321, 0, 20000000),
        (17054321, -0.5, 15000000),
        (17054321, -1, 17000000),
        (17054321, -1.5, 17000000),
        (17054321, -2, 17100000),
    ])
    def test_value_at_offset_returns_expected(self, value, offset, expected):
        assert round_dynamic(value, offset=offset) == expected


class TestMonotonicity:
    """Sorted inputs must round to a non-decreasing sequence."""

    SORTED = [73, 4591, 63538, 162583, 400000]

    @pytest.mark.parametrize("offset", [1, 0.5, -0.5])
    def test_sorted_inputs_return_sorted_results(self, offset):
        out = [round_dynamic(v, offset=offset) for v in self.SORTED]
        assert out == sorted(out)


class TestIntegerOffsetFloorThreshold:
    """X_FLOOR_THRESHOLD holds the smallest integer part in size at which the integer offset floor applies."""

    def test_threshold_default_is_one(self):
        import dynamic_rounding
        assert dynamic_rounding.X_FLOOR_THRESHOLD == 1

    def test_threshold_0_offset_half_returns_offset_0_result(self, monkeypatch):
        import dynamic_rounding
        monkeypatch.setattr(dynamic_rounding, "X_FLOOR_THRESHOLD", 0)
        # At threshold 0 the integer offset floor applies at ±0.5 as well,
        # so offset=0.5 returns no less than the offset=0 result.
        assert dynamic_rounding.round_dynamic(17054321, offset=0.5) == 20000000


class TestQuarterStep:
    """Quarter-step offsets round by the fractional-offset step formula in the ``_round_with_offset`` docstring."""

    @pytest.mark.parametrize("value,offset,expected", [
        (87054321,  0.25,  75000000),
        (87054321, -0.25,  87500000),
        (47054321,  0.25,  50000000),
        (47054321, -0.25,  47500000),
        (17054321,  0.25,  25000000),
        (17054321, -0.25,  17500000),
        (87054321,  1.25, 100000000),   # integer offset floor: the offset 1 result, 100M
        (87054321, -1.25,  87000000),   # step 250K; integer offset floor: the offset -1 result, 87M
        # Small-value quarter-step:
        # OoM=0, target_mag=1, fraction=0.25, step=2.5; round(1.13/2.5)=0 -> floored to 10^0 = 1.
        (1.13, 0.25, 1),
    ])
    def test_value_at_quarter_step_returns_expected(self, value, offset, expected):
        assert round_dynamic(value, offset=offset) == expected


class TestNegativeHalfOffset:
    """offset=-0.5 rounds each value to the half-step of its own order of magnitude."""

    @pytest.mark.parametrize("value,expected", [
        (4428910, 4500000),
        (983321, 1000000),
        (42109, 40000),
    ])
    def test_value_at_negative_half_returns_expected(self, value, expected):
        assert round_dynamic(value, offset=-0.5) == expected