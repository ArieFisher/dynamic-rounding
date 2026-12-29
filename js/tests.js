// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Test suite for ROUND_DYNAMIC
 * Run: node tests.js
 */

const fs = require('fs');
const path = require('path');

// Load round_dynamic.js (written for Google Apps Script, runs in Node)
const code = fs.readFileSync(path.join(__dirname, 'round_dynamic.js'), 'utf8');
// The eval keeps the package objects to itself, and its result is the last
// line's value.
const { extractNumbersInText } = eval(code + '\nDR_NUMBERS_IN_TEXT;');

// Test runner
let passed = 0;
let failed = 0;
const failures = [];

function test(name, actual, expected) {
    // Handle special cases
    if (Number.isNaN(expected) && Number.isNaN(actual)) {
        passed++;
        return;
    }
    if (expected === Infinity && actual === Infinity) {
        passed++;
        return;
    }
    if (expected === -Infinity && actual === -Infinity) {
        passed++;
        return;
    }

    // Handle floating point comparison
    const isEqual = typeof expected === 'number' && typeof actual === 'number'
        ? Math.abs(actual - expected) < 0.0001
        : actual === expected;

    if (isEqual) {
        passed++;
    } else {
        failed++;
        failures.push({ name, actual, expected });
    }
}

function testThrows(name, fn, expectedMessage) {
    try {
        fn();
        failed++;
        failures.push({ name, actual: 'no error thrown', expected: 'Error: ' + expectedMessage });
    } catch (e) {
        if (e.message.includes(expectedMessage)) {
            passed++;
        } else {
            failed++;
            failures.push({ name, actual: e.message, expected: expectedMessage });
        }
    }
}

function testArray(name, actual, expected) {
    // Flatten 2D arrays for comparison
    const flatActual = actual.flat();
    const flatExpected = expected.flat();

    if (flatActual.length !== flatExpected.length) {
        failed++;
        failures.push({ name, actual: `length ${flatActual.length}`, expected: `length ${flatExpected.length}` });
        return;
    }

    for (let i = 0; i < flatActual.length; i++) {
        const isEqual = typeof flatExpected[i] === 'number' && typeof flatActual[i] === 'number'
            ? Math.abs(flatActual[i] - flatExpected[i]) < 0.0001
            : flatActual[i] === flatExpected[i];

        if (!isEqual) {
            failed++;
            failures.push({ name: `${name}[${i}]`, actual: flatActual[i], expected: flatExpected[i] });
            return;
        }
    }
    passed++;
}

// =============================================================================
// SINGLE MODE TESTS
// =============================================================================

console.log('\n=== Single Mode ===\n');

// Offset variations with 87,654,321
test('87654321, offset=-2, returns 87700000', ROUND_DYNAMIC(87654321, -2), 87700000);

// Various magnitudes - explicit offset=0
test('4308910, offset=0, returns 4000000', ROUND_DYNAMIC(4308910, 0), 4000000);
test('42109, offset=0, returns 40000', ROUND_DYNAMIC(42109, 0), 40000);
test('1234, offset=0, returns 1000', ROUND_DYNAMIC(1234, 0), 1000);
test('1234, offset=-1, returns 1200', ROUND_DYNAMIC(1234, -1), 1200);
test('0.35, offset=0, returns 0.4', ROUND_DYNAMIC(0.35, 0), 0.4);
test('0.35, offset=-1, returns 0.35', ROUND_DYNAMIC(0.35, -1), 0.35);
test('0.047, offset=0, returns 0.05', ROUND_DYNAMIC(0.047, 0), 0.05);
test('0.0083, offset=0, returns 0.008', ROUND_DYNAMIC(0.0083, 0), 0.008);

// Default offset (-0.5)
test('0.0083, default offset, returns 0.0085', ROUND_DYNAMIC(0.0083), 0.0085);

// Edge cases
test('null returns an empty cell', ROUND_DYNAMIC(null), '');
test('the text "Cloud CDN" returns "Cloud CDN"', ROUND_DYNAMIC('Cloud CDN'), 'Cloud CDN');
test('-4308910 returns -4500000', ROUND_DYNAMIC(-4308910), -4500000);
test('-42.66 returns -45', ROUND_DYNAMIC(-42.66), -45);

// Text that holds one number (uses default offset=-0.5) returns text under
// the result kind 'text': the digits round and the signs stay.
test('"$1,234.56" returns "$1,000"', ROUND_DYNAMIC('$1,234.56'), '$1,000');
test('"1,234,567" returns "1,000,000"', ROUND_DYNAMIC('1,234,567'), '1,000,000');
test('"(500)" returns "(500)"', ROUND_DYNAMIC('(500)'), '(500)');
test('"€1,234" returns "€1,000"', ROUND_DYNAMIC('€1,234'), '€1,000');

// =============================================================================
// DATASET MODE TESTS
// =============================================================================

console.log('=== Dataset Mode ===\n');

// GCP dataset (max magnitude = 6)
const gcpData = [
    [4428910.41],
    [3892105.59],
    [1011204.89],
    [983321.11],
    [824479.02],
    [84211],
    [42109.45],
    [21550.20],
    [1510.44],
    [1127.10],
    [67.44],
    [42.66]
];

// Defaults: offset_top=-0.5, offset_other=-0.5, num_top=1
// Mag 6 gets offset=-0.5, others get offset=-0.5
testArray('GCP dataset, default offsets, returns 4500000 through 45', ROUND_DYNAMIC(gcpData), [
    [4500000],   // mag 6, offset=-0.5, step=500k
    [4000000],   // mag 6, offset=-0.5
    [1000000],   // mag 6, offset=-0.5
    [1000000],   // mag 5, offset=-0.5
    [800000],    // mag 5, offset=-0.5
    [85000],     // mag 4, offset=-0.5
    [40000],     // mag 4, offset=-0.5
    [20000],     // mag 4, offset=-0.5
    [1500],      // mag 3, offset=-0.5
    [1000],      // mag 3, offset=-0.5
    [65],        // mag 1, offset=-0.5
    [45]         // mag 1, offset=-0.5
]);

// offset_top=-1, offset_other falls back to offset_top=-1
testArray('GCP dataset, offset_top=-1 and no offset_other, returns 4400000 through 43', ROUND_DYNAMIC(gcpData, -1), [
    [4400000],
    [3900000],
    [1000000],
    [980000],
    [820000],
    [84000],
    [42000],
    [22000],
    [1500],
    [1100],
    [67],
    [43]
]);

// offset_top=-1, offset_other=0, num_top=1
// Mag 6 gets offset=-1 (step=100k), others get offset=0
testArray('GCP dataset, offset_top=-1, offset_other=0, returns 4400000 through 40', ROUND_DYNAMIC(gcpData, -1, 0, 1), [
    [4400000],   // mag 6, offset=-1, step=100k
    [3900000],
    [1000000],
    [1000000],   // mag 5, offset=0
    [800000],
    [80000],
    [40000],
    [20000],
    [2000],
    [1000],
    [70],
    [40]
]);

// offset_top=-0.5, offset_other=-1, num_top=1
// Mag 6 gets offset=-0.5, others get offset=-1 (one OoM finer)
testArray('GCP dataset, offset_top=-0.5, offset_other=-1, returns 4500000 through 43', ROUND_DYNAMIC(gcpData, -0.5, -1, 1), [
    [4500000],   // mag 6, offset=-0.5
    [4000000],
    [1000000],
    [980000],    // mag 5, offset=-1, step=10k
    [820000],
    [84000],     // mag 4, offset=-1, step=1k
    [42000],
    [22000],
    [1500],      // mag 3, offset=-1, step=100
    [1100],
    [67],        // mag 1, offset=-1, step=1
    [43]
]);

// offset_top=-0.5, offset_other=0, num_top=2
// Mag 6 AND mag 5 get offset=-0.5, others get offset=0
testArray('GCP dataset, num_top=2, offset_other=0, returns 4500000 through 40', ROUND_DYNAMIC(gcpData, -0.5, 0, 2), [
    [4500000],   // mag 6, offset=-0.5
    [4000000],
    [1000000],
    [1000000],   // mag 5, offset=-0.5, step=50k
    [800000],    // mag 5, offset=-0.5
    [80000],     // mag 4, offset=0
    [40000],
    [20000],
    [2000],
    [1000],
    [70],
    [40]
]);

// Decimals dataset (max magnitude = -1)
const decimalsData = [
    [0.35],
    [0.12],
    [0.047],
    [0.0083]
];

// Defaults: offset_top=-0.5, offset_other=-0.5, num_top=1
// Mag -1 gets offset=-0.5, others get offset=-0.5
testArray('decimals dataset 0.35 through 0.0083, default offsets, returns 0.35 through 0.0085', ROUND_DYNAMIC(decimalsData), [
    [0.35],      // mag -1, offset=-0.5, step=0.05
    [0.10],      // mag -1, offset=-0.5
    [0.045],      // mag -2, offset=-0.5, step=0.005
    [0.0085]      // mag -3, offset=-0.5, step=0.0005
]);

// Mixed data with non-numeric values
const mixedData = [
    [4428910.41],
    ['Cloud CDN'],
    [0],
    [''],
    [42.66]
];

testArray('4428910.41, "Cloud CDN", 0, an empty cell, and 42.66 return 4500000, "Cloud CDN", 0, an empty cell, and 45', ROUND_DYNAMIC(mixedData), [
    [4500000],
    ['Cloud CDN'],
    [0],
    [''],
    [45]
]);



// =============================================================================
// DATE/TIME HANDLING TESTS
// =============================================================================

console.log('=== Date/Time Handling ===\n');

// Dates - Google Sheets passes these as Date objects
const date1 = new Date('2024-01-15');
const date2 = new Date('2024-12-30');
const time1 = new Date('1970-01-01T09:30:00');  // Time only (Sheets uses epoch date)
const time2 = new Date('1970-01-01T14:45:30');
const datetime1 = new Date('2024-06-15T10:30:00');

// Single mode with dates
test('a date returns the same date', ROUND_DYNAMIC(date1), date1);
test('a time returns the same time', ROUND_DYNAMIC(time1), time1);
test('a date and time returns the same date and time', ROUND_DYNAMIC(datetime1), datetime1);

// A named-month date written with a hyphen reads as a date, so its year never rounds as a number
test('a day, a month name, and a year joined by hyphens, with a time, stay as written', ROUND_DYNAMIC('8-Dec-2026 9:00:00 AM'), '8-Dec-2026 9:00:00 AM');

test('a month name beside a day number with no year stays as written', ROUND_DYNAMIC('Nov 29'), 'Nov 29');
test('a day number beside a month name with no year stays as written', ROUND_DYNAMIC('29 Nov'), '29 Nov');
test('a month-day beside a number stays as written while the number rounds', ROUND_DYNAMIC('Due Nov 29, 12,345 units'), 'Due Nov 29, 10,000 units');

// Dataset mode with dates mixed in
const mixedWithDates = [
    [4428910.41],
    [date1],
    [1000],
    [time1],
    [42.66]
];

const mixedWithDatesResult = ROUND_DYNAMIC(mixedWithDates);
test('dataset with dates: 4428910.41 returns 4500000', mixedWithDatesResult[0][0], 4500000);
test('dataset with dates: a date returns the same date', mixedWithDatesResult[1][0], date1);
test('dataset with dates: 1000 returns 1000', mixedWithDatesResult[2][0], 1000);
test('dataset with dates: a time returns the same time', mixedWithDatesResult[3][0], time1);
test('dataset with dates: 42.66 returns 45', mixedWithDatesResult[4][0], 45);



// =============================================================================
// BOUNDARY TESTS
// =============================================================================

console.log('=== Boundary Cases ===\n');

// Numbers at exact powers of 10
test('1000, offset=0, returns 1000', ROUND_DYNAMIC(1000, 0), 1000);
test('1000, offset=-1, returns 1000', ROUND_DYNAMIC(1000, -1), 1000);
test('10000000, offset=0, returns 10000000', ROUND_DYNAMIC(10000000, 0), 10000000);

// Just above/below magnitude boundaries
test('999 (order of magnitude 2), offset=0, returns 1000', ROUND_DYNAMIC(999, 0), 1000);
test('1001 (order of magnitude 3), offset=0, returns 1000', ROUND_DYNAMIC(1001, 0), 1000);
test('9999 (order of magnitude 3), offset=0, returns 10000', ROUND_DYNAMIC(9999, 0), 10000);
test('10001 (order of magnitude 4), offset=0, returns 10000', ROUND_DYNAMIC(10001, 0), 10000);

// Very small numbers
test('0.001, offset=0, returns 0.001', ROUND_DYNAMIC(0.001, 0), 0.001);
test('0.0015, offset=0, returns 0.002', ROUND_DYNAMIC(0.0015, 0), 0.002);
test('0.00099, offset=0, returns 0.001', ROUND_DYNAMIC(0.00099, 0), 0.001);

// Very large numbers
test('999999999, offset=0, returns 1000000000', ROUND_DYNAMIC(999999999, 0), 1000000000);
test('1000000001, offset=0, returns 1000000000', ROUND_DYNAMIC(1000000001, 0), 1000000000);

// Negative numbers at boundaries
test('-999, offset=0, returns -1000', ROUND_DYNAMIC(-999, 0), -1000);
test('-1001, offset=0, returns -1000', ROUND_DYNAMIC(-1001, 0), -1000);

// A half still rounds up when floating-point division returns just below it
test('1.15, offset=-1, returns 1.2', ROUND_DYNAMIC(1.15, -1), 1.2);
test('1.005, offset=-2, returns 1.01', ROUND_DYNAMIC(1.005, -2), 1.01);

// =============================================================================
// AN OFFSET OUTSIDE -20 TO 20 THROWS; A LARGE OFFSET FLOORS AT THE VALUE'S
// ORDER OF MAGNITUDE
// =============================================================================

console.log('=== Offset Limits and the Order of Magnitude Floor ===\n');

// Valid boundary values (should not throw)
test('1000, offset=-20, returns 1000', ROUND_DYNAMIC(1000, -20), 1000);

// Invalid values (should throw)
testThrows('offset=21 throws', () => ROUND_DYNAMIC(1000, 21), 'offset must be between -20 and 20');
testThrows('offset=-21 throws', () => ROUND_DYNAMIC(1000, -21), 'offset must be between -20 and 20');
testThrows('offset=100 throws', () => ROUND_DYNAMIC(1000, 100), 'offset must be between -20 and 20');
testThrows('offset=-100 throws', () => ROUND_DYNAMIC(1000, -100), 'offset must be between -20 and 20');

// Large offsets floor at the value's own OoM instead of collapsing to 0.
// 9999 has cm=3 → floor_oom=1000; raw rounds to 0; result = max(0, 1000) = 1000.
test('9999, offset=2, returns 1000', ROUND_DYNAMIC(9999, 2), 1000);
// 9999, offset=2.5: half-step, target=cm+ceil(2.5)=6, step=5e5. raw=0. floor_oom=1000. Integer offset floor: trunc(2.5)=2, rd(9999,2)=1000. result=1000.
test('9999, offset=2.5, returns 1000', ROUND_DYNAMIC(9999, 2.5), 1000);
test('1e10, offset=5, returns 1e10', ROUND_DYNAMIC(1e10, 5), 1e10);
test('1e20, offset=20, returns 1e20', ROUND_DYNAMIC(1e20, 20), 1e20);
test('-9999, offset=2, returns -1000', ROUND_DYNAMIC(-9999, 2), -1000);

// Dataset mode validation
testThrows('dataset mode: offset_top=25 throws', () => ROUND_DYNAMIC([[1000]], 25, 0, 1), 'offset_top must be between -20 and 20');
testThrows('dataset mode: offset_other=25 throws', () => ROUND_DYNAMIC([[1000]], 0, 25, 1), 'offset_other must be between -20 and 20');

// An offset typed as text rounds as its number
for (const [offset, expected] of [["-1", 88000000], ["-0.5", 90000000], ["\u22120.5", 90000000], ["0", 90000000], [" -1 ", 88000000]]) {
    test('87654321, offset="' + offset + '", returns ' + expected, ROUND_DYNAMIC(87654321, offset), expected);
}
testArray('dataset mode: offset_top="0" and offset_other="-1" round as 0 and -1',
    ROUND_DYNAMIC([[4428910, 983321, 42109]], "0", "-1"), [[4000000, 980000, 42000]]);

// An offset in a one-cell array rounds as the value in the cell
for (const [offset, expected] of [[[[-0.5]], 90000000], [[[-1]], 88000000], [[["-1"]], 88000000], [[[""]], 90000000]]) {
    test('87654321, offset=' + JSON.stringify(offset) + ', returns ' + expected, ROUND_DYNAMIC(87654321, offset), expected);
}

// An offset that holds no number throws, and a blank offset takes the default
for (const [name, call, message] of [
    ['offset="abc"', () => ROUND_DYNAMIC(1234, "abc"), 'offset must be a number, got "abc"'],
    ['offset=" "', () => ROUND_DYNAMIC(1234, " "), 'offset must be a number, got " "'],
    ['offset=true', () => ROUND_DYNAMIC(1234, true), 'offset must be a number, got "true"'],
    ['offset=NaN', () => ROUND_DYNAMIC(1234, NaN), 'offset must be a number, got "NaN"'],
    ['offset=[[-1, -2]]', () => ROUND_DYNAMIC(1234, [[-1, -2]]), 'offset must be a number, got "-1,-2"'],
    ['offset="25"', () => ROUND_DYNAMIC(1234, "25"), 'offset must be between -20 and 20, got 25'],
    ['dataset mode: offset_top="abc"', () => ROUND_DYNAMIC([[1234, 56]], "abc"), 'offset_top must be a number, got "abc"'],
    ['dataset mode: offset_other="abc"', () => ROUND_DYNAMIC([[1234, 56]], 0, "abc"), 'offset_other must be a number, got "abc"'],
]) {
    testThrows(name + ' throws', call, message);
}
test('1234, blank offset, returns 1000', ROUND_DYNAMIC(1234, ""), 1000);

// num_top takes a whole number of 1 or more. A blank takes the default of 1,
// and a number typed as text or held in a one-cell array counts as that number.
const numTopData = [4428910, 983321, 42109];
for (const [numTop, expected] of [
    [1, [4000000, 980000, 42000]],
    ["", [4000000, 980000, 42000]],
    [undefined, [4000000, 980000, 42000]],
    [2, [4000000, 1000000, 42000]],
    ["2", [4000000, 1000000, 42000]],
    [[[2]], [4000000, 1000000, 42000]],
]) {
    testArray('dataset mode: num_top=' + JSON.stringify(numTop) + ' gives ' + JSON.stringify(expected),
        ROUND_DYNAMIC(numTopData, 0, -1, numTop), expected);
}
for (const [numTop, expectedMessage] of [
    ["abc", 'num_top must be a number, got "abc"'],
    [0, 'num_top must be a whole number of 1 or more, got 0'],
    ["0", 'num_top must be a whole number of 1 or more, got 0'],
    [-1, 'num_top must be a whole number of 1 or more, got -1'],
    [1.5, 'num_top must be a whole number of 1 or more, got 1.5'],
    ["1,0", 'num_top must be a number, got "1,0"'],
    [true, 'num_top must be a number, got "true"'],
    [null, 'num_top must be a number, got "null"'],
    [NaN, 'num_top must be a number, got "NaN"'],
]) {
    testThrows('dataset mode: num_top=' + String(numTop) + ' throws',
        () => ROUND_DYNAMIC(numTopData, 0, -1, numTop), expectedMessage);
}



// =============================================================================
// ADDITIONAL EDGE CASES
// =============================================================================

console.log('=== Additional Edge Cases ===\n');

// Undefined as explicit value (passes through)
test('undefined returns undefined', ROUND_DYNAMIC(undefined), undefined);

// NaN and Infinity
test('NaN returns NaN', ROUND_DYNAMIC(NaN), NaN);
test('Infinity returns Infinity', ROUND_DYNAMIC(Infinity), Infinity);
test('-Infinity returns -Infinity', ROUND_DYNAMIC(-Infinity), -Infinity);

// JS precision limits
test('9.87e14 returns 1e15', ROUND_DYNAMIC(9.87e14), 1e15);
test('1e-10 returns 1e-10', ROUND_DYNAMIC(1e-10), 1e-10);
test('9.5e-11 returns 1e-10', ROUND_DYNAMIC(9.5e-11), 1e-10);
test('9007199254740991 returns 9000000000000000', ROUND_DYNAMIC(9007199254740991), 9000000000000000);

// Empty array
testArray('an empty array returns no values', ROUND_DYNAMIC([]), [[]]);

// =============================================================================
// TRAILING ZEROS TESTS
// =============================================================================

console.log('=== Trailing Zeros (|result| < 10) ===\n');

// Whole-number results between -10 and 10 must be integers (no trailing zeros).
// +0.5 steps at the NEXT-coarser OoM, and the result floors at the value's
// own OoM, so for v in [1,10) most +0.5 / +0.25 calls land at 1.
test('1.13 offset=0.5 → integer 1', ROUND_DYNAMIC(1.13, 0.5) === 1, true);
test('1.76 offset=0.5 → integer 1 (floor_oom)', ROUND_DYNAMIC(1.76, 0.5) === 1, true);
test('1.0 offset=0.5 → integer 1', ROUND_DYNAMIC(1.0, 0.5) === 1, true);
test('1.0 offset=0.25 → integer 1', ROUND_DYNAMIC(1.0, 0.25) === 1, true);
test('negative -1.13 offset=0.5 → integer -1', ROUND_DYNAMIC(-1.13, 0.5) === -1, true);

// -0.5 (and other negative half-steps) keep a fractional result as a float.
test('1.42 offset=-0.5 → 1.5 (float)', ROUND_DYNAMIC(1.42, -0.5), 1.5);
test('1.32 offset=-0.5 → 1.5 (float)', ROUND_DYNAMIC(1.32, -0.5), 1.5);
// +0.25 with the generalized fractional formula: step = 0.25 * 10^(cm+1).
// For 1.13 (cm=0): step=2.5, raw=round(1.13/2.5)*2.5 = 0, floor_oom=1 → 1.
// For 1.42 (cm=0): step=2.5, raw=round(1.42/2.5)*2.5 = 1*2.5 = 2.5 → 2.5 (above floor_oom).
test('1.13 offset=0.25 → integer 1 (floor_oom)', ROUND_DYNAMIC(1.13, 0.25) === 1, true);
test('1.42 offset=0.25 → 2.5 (float)', ROUND_DYNAMIC(1.42, 0.25), 2.5);

// Array with only non-numerics (max_mag will be null)
const nonNumericArray = [
    ['Cloud CDN'],
    ['BigQuery'],
    ['']
];
testArray('a dataset of "Cloud CDN", "BigQuery", and an empty cell returns it unchanged', ROUND_DYNAMIC(nonNumericArray), [
    ['Cloud CDN'],
    ['BigQuery'],
    ['']
]);

// 1D array (row vector) - Sheets can pass this way
const rowVector = [4428910.41, 983321.11, 42.66];
testArray('one-dimensional row 4428910.41, 983321.11, 42.66 returns 4500000, 1000000, 45', ROUND_DYNAMIC(rowVector), [[4500000, 1000000, 45]]);

// 2D single row
const singleRow = [[4428910.41, 983321.11, 42.66]];
testArray('two-dimensional single row 4428910.41, 983321.11, 42.66 returns 4500000, 1000000, 45', ROUND_DYNAMIC(singleRow), [[4500000, 1000000, 45]]);

// 2D multi-column
const multiColumn = [
    [4428910.41, 100],
    [983321.11, 50],
    [42.66, 25]
];
// max_mag = 6 (from 4428910.41)
testArray('two columns, 4428910.41 through 42.66 beside 100 through 25, returns 4500000 through 45 beside 100 through 25', ROUND_DYNAMIC(multiColumn), [
    [4500000, 100],
    [1000000, 50],
    [45, 25]
]);



// =============================================================================
// HALF-STEP + FLOOR SEMANTICS
// =============================================================================

console.log('=== Half-step + Floor Semantics ===\n');

// 27-cell verification grid:
// {87,054,321; 47,054,321; 17,054,321} × {+2, +1.5, +1, +0.5, 0, -0.5, -1, -1.5, -2}
const gridCases = [
    // [value, offset, expected]
    [87054321,  2,    10000000],
    [87054321,  1.5,  100000000],
    [87054321,  1,    100000000],
    [87054321,  0.5,  100000000],
    [87054321,  0,    90000000],
    [87054321, -0.5,  85000000],
    [87054321, -1,    87000000],
    [87054321, -1.5,  87000000],
    [87054321, -2,    87100000],

    [47054321,  2,    10000000],
    [47054321,  1.5,  10000000],
    [47054321,  1,    10000000],
    [47054321,  0.5,  50000000],
    [47054321,  0,    50000000],
    [47054321, -0.5,  45000000],
    [47054321, -1,    47000000],
    [47054321, -1.5,  47000000],
    [47054321, -2,    47100000],

    [17054321,  2,    10000000],
    [17054321,  1.5,  10000000],
    [17054321,  1,    10000000],
    [17054321,  0.5,  10000000],
    [17054321,  0,    20000000],
    [17054321, -0.5,  15000000],
    [17054321, -1,    17000000],
    [17054321, -1.5,  17000000],
    [17054321, -2,    17100000]
];

for (const [v, off, expected] of gridCases) {
    test(`grid ${v}, offset=${off}, returns ${expected}`, ROUND_DYNAMIC(v, off), expected);
}

// Monotonicity property: for sorted input, output is non-decreasing.
function assertMonotonic(label, values, offset) {
    const sorted = [...values].sort((a, b) => a - b);
    const rounded = sorted.map(v => ROUND_DYNAMIC(v, offset));
    let ok = true;
    for (let i = 1; i < rounded.length; i++) {
        if (rounded[i] < rounded[i - 1]) {
            ok = false;
            break;
        }
    }
    test(`${label} values in ascending order, offset=${offset}, return results that never decrease`, ok, true);
}

// Inputs spread across five magnitudes, from 73 to 400,000.
const originatingValues = [73, 4591, 63538, 162583, 400000];
assertMonotonic('originating', originatingValues, 1);
assertMonotonic('originating', originatingValues, 0.5);
assertMonotonic('originating', originatingValues, -0.5);
assertMonotonic('originating', originatingValues, -1);
assertMonotonic('originating', originatingValues, 1.5);

// Sanity: a wider mixed range stays monotonic across positive half-steps.
const wideRange = [73, 4591, 17054, 63538, 162583, 400000, 1750000, 17054321, 47054321, 87054321];
assertMonotonic('wide range', wideRange, 1);
assertMonotonic('wide range', wideRange, 1.5);
assertMonotonic('wide range', wideRange, 0.5);

// Negative-value mirror.
test('negative grid -87054321, offset=0.5, returns -100000000', ROUND_DYNAMIC(-87054321, 0.5), -100000000);
test('negative grid -47054321, offset=-1.5, returns -47000000', ROUND_DYNAMIC(-47054321, -1.5), -47000000);

// =============================================================================
// QUARTER-STEP SEMANTICS
// =============================================================================

console.log('=== Quarter-step semantics (Feature 1 generalized) ===\n');

// Generalized fractional formula:
//   target_mag = current_mag + ceil(offset)
//   f          = |offset - trunc(offset)|
//   step       = f * 10^target_mag
// Then the order of magnitude floor, floor_oom = 10^current_mag, and the
// integer offset floor, rd(value, trunc(offset)) when trunc(offset) is not 0.
const quarterCases = [
    // [value, offset, expected]
    [87054321,  0.25,  75000000],   // step 2.5e7, round(87M/25M)=3 → 75M, floor_oom=1e7
    [87054321, -0.25,  87500000],   // step 2.5e6, round(87M/2.5M)=35 → 87.5M
    [87054321,  0.75,  75000000],   // step 7.5e7, round(87M/75M)=1 → 75M, floor_oom=1e7
    [87054321, -0.75,  90000000],   // step 7.5e6, round(87M/7.5M)=12 → 90M
    [47054321,  0.25,  50000000],   // step 2.5e7, round(47M/25M)=2 → 50M
    [47054321, -0.25,  47500000],   // step 2.5e6, round(47M/2.5M)=19 → 47.5M
    [17054321,  0.25,  25000000],   // step 2.5e7, round(17M/25M)=1 → 25M
    [17054321, -0.25,  17500000],   // step 2.5e6, round(17M/2.5M)=7 → 17.5M
    [87054321,  1.25, 100000000],   // step 2.5e8, raw=0, integer offset floor=rd(87M,1)=100M
    [87054321, -1.25,  87000000],   // step 2.5e5, round(87M/250K)=348 → 87M
];

for (const [v, off, expected] of quarterCases) {
    test(`quarter ${v}, offset=${off}, returns ${expected}`, ROUND_DYNAMIC(v, off), expected);
}

// Negative-value mirror.
test('quarter -87054321, offset=0.25, returns -75000000', ROUND_DYNAMIC(-87054321, 0.25), -75000000);
test('quarter -47054321, offset=-0.25, returns -47500000', ROUND_DYNAMIC(-47054321, -0.25), -47500000);

// =============================================================================
// SHARED ROUNDING CASE TABLE (js/round-dynamic-cases.json)
// =============================================================================
// The table also runs against chrome-extension/tests.js and python/tests/.
// It exists so the three platforms stay in agreement instead of drifting
// silently. Every row's `expected` holds the rounded value of what the
// number reader reads, or the input when it reads no number. A row
// whose input holds text also holds two Sheets fields: `expected_text`, what
// ROUND_DYNAMIC returns under the result kind 'text', and `expected_number`,
// what it returns under 'number'. For a text row this suite reads the field
// that matches the built file's RESULT_KIND; for a row of numbers it reads
// `expected`. The other two suites read `expected` on every row.

console.log('=== Shared Case Table ===\n');

const sharedCaseGroups = JSON.parse(
    fs.readFileSync(path.join(__dirname, 'round-dynamic-cases.json'), 'utf8')
);

// The result kind the built file holds. A file with no RESULT_KIND line, or
// a value with no field below, fails the run.
const RESULT_KIND_LINE = /^ *const RESULT_KIND = '(\w+)';$/m;
const resultKindMatch = code.match(RESULT_KIND_LINE);
const RESULT_KIND_FIELD = { text: 'expected_text', number: 'expected_number' };
if (!resultKindMatch || !RESULT_KIND_FIELD[resultKindMatch[1]]) {
    console.log('round_dynamic.js holds no RESULT_KIND line this suite reads');
    process.exit(1);
}
const resultKindField = RESULT_KIND_FIELD[resultKindMatch[1]];
const holdsText = (input) => (Array.isArray(input) ? input.some((v) => typeof v === 'string') : typeof input === 'string');

// The expected value for this suite: `expected` for a row of numbers, and
// the result kind's field for a row that holds text. A text row that lacks
// the field fails.
function sheetsExpected(c, name) {
    if (!holdsText(c.input)) return c.expected;
    if (!(resultKindField in c)) {
        failed++;
        failures.push({ name, actual: 'no ' + resultKindField + ' field', expected: 'a ' + resultKindField + ' field' });
        return undefined;
    }
    return c[resultKindField];
}

// Exact equality, not the tolerant `test()` helper: this table exists partly
// to catch IEEE-754 float-noise drift (e.g. 7.199999999999999 vs 7.2), and
// test()'s 0.0001 tolerance would hide exactly that kind of difference.
function testExact(name, actual, expected) {
    const isEqual = Object.is(actual, expected);
    if (isEqual) {
        passed++;
    } else {
        failed++;
        failures.push({ name, actual, expected });
    }
}

function testArrayExact(name, actual, expected) {
    // ROUND_DYNAMIC normalizes a flat array to a single-row 2D array before
    // rounding, so flatten both sides before comparing (mirrors testArray()).
    const flatActual = actual.flat();
    const flatExpected = expected.flat();
    if (flatActual.length !== flatExpected.length) {
        failed++;
        failures.push({ name, actual: `length ${flatActual.length}`, expected: `length ${flatExpected.length}` });
        return;
    }
    for (let i = 0; i < flatActual.length; i++) {
        if (!Object.is(flatActual[i], flatExpected[i])) {
            failed++;
            failures.push({ name: `${name}[${i}]`, actual: flatActual[i], expected: flatExpected[i] });
            return;
        }
    }
    passed++;
}

for (const group of sharedCaseGroups) {
    for (const c of group.cases) {
        const { input, params } = c;
        const name = `[shared] ${group.description}: ${JSON.stringify(input)}`;
        const expected = sheetsExpected(c, name);
        if (expected === undefined) continue;
        if (Array.isArray(input)) {
            // Dataset mode: ROUND_DYNAMIC(range, offset_top, offset_other, num_top)
            const actual = ROUND_DYNAMIC(input, params.offset_top, params.offset_other, params.num_top);
            testArrayExact(name, actual, expected);
        } else {
            // Single mode: ROUND_DYNAMIC(value, offset)
            testExact(name, ROUND_DYNAMIC(input, params.offset_top), expected);
        }
    }
}

// =============================================================================
// SHEETS INPUT STEP AND RESULT KIND (js/tests/input-step-tests.js)
// =============================================================================

console.log('=== Sheets Input Step and Result Kind ===\n');

require('./tests/input-step-tests.js')({
    code, sharedCaseGroups, RESULT_KIND_LINE, RESULT_KIND_FIELD, holdsText,
    testExact, testArrayExact,
    fail: (name, actual, expected) => { failed++; failures.push({ name, actual, expected }); },
});

// =============================================================================
// A LINE BREAK IS NO GROUP MARK
// =============================================================================

console.log('=== Line break between digit groups ===\n');

const numberStringsIn = (text) => extractNumbersInText(text).map((found) => found.numStr);

testArrayExact('line break: "Revenue 1 234\\n567 units" reads as two numbers',
    numberStringsIn('Revenue 1 234\n567 units'), ['1 234', '567']);
testArrayExact('line break: "Revenue 1,234\\n567 units" reads as two numbers',
    numberStringsIn('Revenue 1,234\n567 units'), ['1,234', '567']);
testArrayExact('line break: "125" above "126" reads as two numbers',
    numberStringsIn('125\n126'), ['125', '126']);
testArrayExact('line break: "1500" above "1600" reads as two numbers',
    numberStringsIn('1500\n1600'), ['1500', '1600']);
testArrayExact('line break: "1 234 567" on one line reads as one number',
    numberStringsIn('1 234 567'), ['1 234 567']);
testArrayExact('line break: "Revenue 1 234 567 units" on one line reads as one number',
    numberStringsIn('Revenue 1 234 567 units'), ['1 234 567']);
testExact('line break: "125\\n126" rounds as two numbers, not as one number 125126',
    ROUND_DYNAMIC('125\n126', -1).includes('\n'), true);

// =============================================================================
// HELP CARD
// =============================================================================
// Google Sheets builds the help card from the comment directly over
// ROUND_DYNAMIC, so nothing else fails when a line of that comment goes.

console.log('\n--- Help card ---\n');

(function helpCardComment() {
    const match = code.match(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\nfunction ROUND_DYNAMIC\(([^)]*)\)/);
    testExact('help card: a doc comment sits directly over ROUND_DYNAMIC', !!match, true);
    if (!match) return;
    const lines = match[1].split('\n').map((line) => line.replace(/^\s*\* ?/, '').trim()).filter(Boolean);
    const tagged = (tag) => lines.filter((line) => line.startsWith(tag));
    testExact('help card: the comment opens with a description line', /^[A-Z]/.test(lines[0] || ''), true);
    testArrayExact('help card: the comment holds one [VERSION] line with a three-part version',
        tagged('[VERSION]').map((line) => /^\[VERSION\] \d+\.\d+\.\d+$/.test(line)), [true]);
    testArrayExact('help card: the comment holds one described @param line for each parameter, in the function\'s order',
        tagged('@param').map((line) => (line.match(/^@param \{[^}]+\} (\w+) \S/) || [])[1]),
        match[2].split(',').map((name) => name.trim()));
    testExact('help card: the comment holds one @return line', tagged('@return').length, 1);
    testExact('help card: the comment holds the @customfunction line', tagged('@customfunction').length, 1);
})();

// =============================================================================
// RESULTS
// =============================================================================

console.log('\n=== Results ===\n');
console.log(`✓ ${passed} passed`);
console.log(`✗ ${failed} failed`);

if (failures.length > 0) {
    console.log('\nFailures:');
    failures.forEach(f => {
        console.log(`  - ${f.name}: got ${JSON.stringify(f.actual)}, expected ${JSON.stringify(f.expected)}`);
    });
    process.exit(1);
}