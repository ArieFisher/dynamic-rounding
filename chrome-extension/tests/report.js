// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// --- Report ---
recordAssertion.reportedAssertions = passed + failed;
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed > 0) {
  for (const f of failures) {
    console.log(`\n  ${f.name}`);
    console.log(`    expected: ${JSON.stringify(f.expected)}`);
    console.log(`    actual:   ${JSON.stringify(f.actual)}`);
  }
  process.exit(1);
}
