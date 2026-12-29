# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
"""Tests for pandas integration."""

import time

import pytest

pd = pytest.importorskip("pandas")

from dynamic_rounding.pandas import round_dynamic_series


class TestSingleModeSeries:
    """Single mode rounds each value against its own order of magnitude and keeps the index, NaN, and zero."""

    def test_offset_minus_1_rounds_87654321_to_88000000(self):
        s = pd.Series([87654321])
        result = round_dynamic_series(s, offset=-1)
        assert result[0] == 88000000

    def test_preserves_index(self):
        s = pd.Series([87654321, 4321], index=['a', 'b'])
        result = round_dynamic_series(s)
        assert list(result.index) == ['a', 'b']
    
    def test_nan_stays_nan_and_its_neighbors_round(self):
        s = pd.Series([87654321, float('nan'), 4321])
        result = round_dynamic_series(s)
        assert result[0] == 90000000
        assert pd.isna(result[1])
        assert result[2] == 4500
    
    def test_zero_returns_zero(self):
        s = pd.Series([87654321, 0, 4321])
        result = round_dynamic_series(s)
        assert result[1] == 0


class TestTypePreservation:
    """A float Series returns float results."""

    def test_float_series_returns_float(self):
        s = pd.Series([87654321.0, 4321.0])
        result = round_dynamic_series(s)
        assert result[0] == 90000000.0
        assert isinstance(result[0], float)


class TestStringParsing:
    """A formatted string rounds as its number, and any other string passes through unchanged."""
    
    def test_parses_currency_dollar(self):
        s = pd.Series(["$1,200"])
        result = round_dynamic_series(s)
        # 1200 rounds to 1000 with default offset -0.5
        assert result[0] == 1000.0
    
    def test_parses_currency_euro(self):
        s = pd.Series(["€1,200"])
        result = round_dynamic_series(s)
        # 1200 rounds to 1000 with default offset -0.5
        assert result[0] == 1000.0
    
    def test_bracketed_number_reads_as_negative(self):
        s = pd.Series(["(500)"])
        result = round_dynamic_series(s)
        assert result[0] == -500.0
    
    def test_parses_mixed_formats(self):
        s = pd.Series(["$1,200", "(500)", "4,428,910.41"])
        result = round_dynamic_series(s)
        # Values get rounded with default offset -0.5
        assert result[0] == 1000.0   # 1200 → 1000
        assert result[1] == -500.0   # 500 → 500
        assert result[2] == 4500000.0
    
    def test_unparseable_passes_through(self):
        s = pd.Series(["hello", 1000])
        result = round_dynamic_series(s)
        assert result[0] == "hello"
        assert result[1] == 1000

    def test_parses_space_grouped_thousands(self):
        s = pd.Series(["1 034 567", "1 034 567", "$ 1 234.56"])
        result = round_dynamic_series(s)
        assert result[0] == 1000000.0
        assert result[1] == 1000000.0
        assert result[2] == 1000.0

    def test_a_line_break_never_groups_digits(self):
        s = pd.Series(["1 234\n567", "1 234 567"])
        result = round_dynamic_series(s)
        assert result[0] == "1 234\n567"
        assert result[1] == 1000000.0

    def test_spaced_digits_outside_the_group_shape_pass_through(self):
        s = pd.Series(["416 555 1234", "2024 12", "1 234,56"])
        result = round_dynamic_series(s)
        assert result[0] == "416 555 1234"
        assert result[1] == "2024 12"
        assert result[2] == "1 234,56"

    @pytest.mark.parametrize("text", ["1 E5", "1.2 E+05", "1E$5", "1$5", "5%3", "$5\n$6", "0x1E5"])
    def test_a_format_mark_inside_a_number_or_a_base_prefix_passes_through(self, text):
        assert round_dynamic_series(pd.Series([text]))[0] == text

    def test_a_label_with_an_underscore_passes_through(self):
        assert round_dynamic_series(pd.Series(["2024_01"]))[0] == "2024_01"

    def test_a_long_digit_run_that_ends_in_a_letter_passes_through_in_under_a_second(self):
        text = "1" * 20000 + "x"
        start = time.perf_counter()
        assert round_dynamic_series(pd.Series([text]))[0] == text
        assert time.perf_counter() - start < 1

    @pytest.mark.parametrize("text, expected", [("1.2E+05", 100000.0), ("1  234", 1000.0), ("(1  234 567)", -1000000.0)])
    def test_a_number_with_no_format_mark_inside_still_parses(self, text, expected):
        assert round_dynamic_series(pd.Series([text]))[0] == expected


class TestEnforceNumeric:
    """With enforce_numeric, a value that is not a number raises ValueError, and a formatted string still rounds."""
    
    def test_enforce_numeric_raises_on_unparseable(self):
        s = pd.Series(["hello"])
        with pytest.raises(ValueError, match="Cannot round non-numeric"):
            round_dynamic_series(s, enforce_numeric=True)
    
    def test_enforce_numeric_allows_parseable_strings(self):
        s = pd.Series(["$1,200", "(500)"])
        result = round_dynamic_series(s, enforce_numeric=True)
        assert result[0] == 1000.0
        assert result[1] == -500.0


class TestDatasetModeSeries:
    """Dataset mode gives the top band offset_top and the other band offset_other."""

    def test_offset_top_alone_rounds_both_bands_at_minus_1(self):
        s = pd.Series([4428910, 983321])
        result = round_dynamic_series(s, offset_top=-1)
        assert result[0] == 4400000
        assert result[1] == 980000
    
    def test_offset_other_alone_rounds_the_other_band_at_minus_1(self):
        s = pd.Series([4428910, 983321])
        result = round_dynamic_series(s, offset_other=-1)
        assert result[0] == 4500000
        assert result[1] == 980000
    
    def test_num_top_2_puts_two_orders_of_magnitude_in_top_band(self):
        s = pd.Series([4428910, 983321, 42109])
        result = round_dynamic_series(s, offset_top=-0.5, offset_other=0, num_top=2)
        assert result[0] == 4500000  # top band
        assert result[1] == 1000000  # top band
        assert result[2] == 40000    # other band
    
    def test_currency_strings_round_as_their_numbers(self):
        s = pd.Series(["$4,428,910", "$983,321", "$42,109"])
        result = round_dynamic_series(s, offset_top=-0.5)
        assert result[0] == 4500000.0
        assert result[1] == 1000000.0
        assert result[2] == 40000.0


class TestNumTop:
    """num_top takes a whole number of 1 or more in dataset mode."""

    @pytest.mark.parametrize("num_top", [0, -1, 1.5, "2", "abc", None])
    def test_num_top_other_value_raises_value_error_naming_num_top(self, num_top):
        s = pd.Series([4428910, 983321, 42109])
        with pytest.raises(ValueError, match="num_top"):
            round_dynamic_series(s, offset_top=0, offset_other=-1, num_top=num_top)


class TestEdgeCases:
    """An empty or all-NaN Series returns its values unchanged, and a negative value rounds by its size."""
    
    def test_empty_series(self):
        s = pd.Series([], dtype=float)
        result = round_dynamic_series(s)
        assert len(result) == 0
    
    def test_all_nan_series(self):
        s = pd.Series([float('nan'), float('nan')])
        result = round_dynamic_series(s)
        assert pd.isna(result[0])
        assert pd.isna(result[1])
    
    def test_minus_4428910_rounds_to_minus_4500000(self):
        s = pd.Series([-4428910, 983321])
        result = round_dynamic_series(s, offset_top=-0.5)
        assert result[0] == -4500000
        assert result[1] == 1000000


class TestReturnType:
    """round_dynamic_series returns a new Series and leaves the input unchanged."""
    
    def test_returns_series(self):
        s = pd.Series([1000, 2000])
        result = round_dynamic_series(s)
        assert isinstance(result, pd.Series)
    
    def test_original_unchanged(self):
        s = pd.Series([87654321, 4321])
        original_values = s.tolist()
        _ = round_dynamic_series(s)
        assert s.tolist() == original_values
