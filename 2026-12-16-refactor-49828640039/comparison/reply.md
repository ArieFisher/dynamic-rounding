```json
{
  "findings": [
    {
      "summary": "ladder.js header: the list of extension passes calling classifyCell is incomplete and drifts; drop or generalize it",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }, { "session": 2, "group": "A" }, { "session": 3, "group": "A" }, { "session": 4, "group": "A" }, { "session": 5, "group": "A" }]
    },
    {
      "summary": "ladder.js header: input description belongs in classifyCell's doc comment; move it so one comment holds the contract",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }]
    },
    {
      "summary": "ladder.js header: 'core folder's number files' is inexact; bare names also come from settings.js and dates.js",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }, { "session": 3, "group": "A" }, { "session": 4, "group": "A" }]
    },
    {
      "summary": "ladder.js maskedRanges comment: 'overlaps an entry' uses a retired synonym; name the masked range",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }, { "session": 4, "group": "A" }, { "session": 6, "group": "A" }, { "session": 9, "group": "A" }]
    },
    {
      "summary": "classifyCell doc: 'readers after it never read its characters' is false for number readers; reword to 'no later value takes them'",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }, { "session": 2, "group": "A" }]
    },
    {
      "summary": "classifyCell: three early returns for range, exclusion, and quoted cell can be one condition",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }]
    },
    {
      "summary": "readNumberCell: takes both text and trimmedText; trim inside and drop the trimmedText parameter",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }]
    },
    {
      "summary": "classify.js and markdown-adapter.js: digitsSpanPieces computed by the same expression; share one core helper",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js: whole-cell rule tests (range, first row, first column, quoted) in separate blocks; merge into one case table",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }, { "session": 4, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js classifyCell_unknownExclusionFailsClosed: comment longer than needed; shorten to the isolation reason",
      "group": "A",
      "cosmetic": true,
      "wrong": null,
      "sessions": [{ "session": 1, "group": "A" }, { "session": 4, "group": "A" }]
    },
    {
      "summary": "classifyCell: findIdentifiers scans the same text two or three times per cell; use one scan for addresses, masks, and whole-cell shape",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 2, "group": "A" }, { "session": 5, "group": "A" }]
    },
    {
      "summary": "source-checks-tests.js dateTimeSwitches comments: claim content.js calls classifyCell; it calls classifyTableCell; correct both",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 2, "group": "A" }, { "session": 4, "group": "A" }, { "session": 5, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js superscript comment: says '5 %1' reads as one number; it reads two numbers; correct it",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 2, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js: classifyCell_* group names and classifyCell: test prefixes name the function, not the behavior; rename",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 2, "group": "A" }, { "session": 3, "group": "A" }, { "session": 7, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js bracketed section: four one-assertion functions of one behavior; merge into one case table",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 2, "group": "A" }, { "session": 4, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js bracketOpts: first-row and first-column overrides never change a result at row 1, column 1; drop them",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 2, "group": "A" }, { "session": 5, "group": "A" }]
    },
    {
      "summary": "ladder.js comments: 'identifier scan' varies the vocabulary term 'identifier reader'",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 3, "group": "A" }, { "session": 8, "group": "A" }]
    },
    {
      "summary": "ladder.js held range, heldRanges, isHeld: 'held' sense undefined in vocabulary, near retired 'held cell'; rename to stays-as-written terms",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 3, "group": "A" }, { "session": 4, "group": "A" }, { "session": 5, "group": "B" }]
    },
    {
      "summary": "dateTimeStretches comment: separator rule says 'time is held' but also covers times switch off; say the time stays as written",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 3, "group": "A" }, { "session": 4, "group": "A" }, { "session": 7, "group": "A" }]
    },
    {
      "summary": "isMasked comment: longer than needed, restating the name, code, and cases; keep only the exponent reason",
      "group": "A",
      "cosmetic": true,
      "wrong": null,
      "sessions": [{ "session": 3, "group": "A" }, { "session": 4, "group": "A" }, { "session": 5, "group": "A" }]
    },
    {
      "summary": "readNumberCell: copies pureNumberSpan fields by hand; return a spread of pureNumberSpan with num",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 3, "group": "A" }]
    },
    {
      "summary": "ladder.js isWholeCellQuoted: rename to isQuotedCell to match the vocabulary term 'quoted cell'",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 3, "group": "A" }]
    },
    {
      "summary": "classifyCell doc: 'hold' used for both contains and keeps as written in one sentence; reword the second sense",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 4, "group": "A" }]
    },
    {
      "summary": "isMasked: wraps each range in a one-element list to call overlapsMaskedRange; test the range directly or split lists",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 4, "group": "A" }, { "session": 5, "group": "A" }, { "session": 6, "group": "A" }, { "session": 8, "group": "A" }, { "session": 9, "group": "A" }, { "session": 10, "group": "A" }]
    },
    {
      "summary": "readNumberCell: hasSuperscript branch repeats classifyCell's extractNumbersInText fallback; fold it into classifyCell's condition",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 4, "group": "A" }]
    },
    {
      "summary": "getExclusionReason: no code reads the reason string; return a boolean and remove the isolated fail-closed test",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 4, "group": "A" }, { "session": 5, "group": "A" }]
    },
    {
      "summary": "classifyCell: quoted text inside a cell keeps numbers but its dates and times change; decide whether quotes hold dates too",
      "group": "B",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 4, "group": "B" }]
    },
    {
      "summary": "ladder.js header: '(from the piece layout)' holds only on a page; the plugin derives it from line breaks; drop it",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 5, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js dates_aFootnoteMarkerAfterADateLeavesTheDateWhole: name narrower than its case table; rename for the behavior",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 5, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js headings 'Stretch positions and order' and 'Currency padding' name a topic; rename for the behavior checked",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 5, "group": "A" }]
    },
    {
      "summary": "ladder.js header: 'its row and column' should say grid column, the vocabulary term for the column a rule reads",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 6, "group": "A" }]
    },
    {
      "summary": "isWholeCellQuoted comment: 'not a number to round' is inaccurate since a quoted cell can hold a date; state the direct-quote reason",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 6, "group": "A" }]
    },
    {
      "summary": "readDatesAndTimesHoldingRanges comment: bare year read 'only when text holds nothing else' is loose; match the multi-line bare year rule",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 6, "group": "A" }, { "session": 7, "group": "A" }, { "session": 9, "group": "A" }, { "session": 10, "group": "A" }]
    },
    {
      "summary": "classifyCell doc: stretch start and end 'in text'; use the vocabulary term 'classified text'",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 6, "group": "A" }, { "session": 8, "group": "A" }, { "session": 9, "group": "A" }]
    },
    {
      "summary": "readDatesAndTimesHoldingRanges: copies every value even with no held range; return readDatesAndTimes directly when heldRanges is empty",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 6, "group": "A" }]
    },
    {
      "summary": "isWholeCellQuoted comment: repeats the quoted cell meaning from the vocabulary; replace with a pointer",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }]
    },
    {
      "summary": "dateTimeStretches comment: 'a held clock time with an AM/PM still counts' is inaccurate; any AM/PM time counts; correct it",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }]
    },
    {
      "summary": "ladder.js header: says the caller derives all four source values, but Sheets and the plugin supply fewer; scope the claim",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }]
    },
    {
      "summary": "ladder.js comments and textWithoutSuperscripts: say all superscripts are blanked, but only non-ordinal ones are; say non-ordinal",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }, { "session": 8, "group": "A" }, { "session": 9, "group": "A" }]
    },
    {
      "summary": "vocabulary.md masked range row: says dates and times are read with each superscript blanked; say each non-ordinal superscript",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }, { "session": 9, "group": "A" }]
    },
    {
      "summary": "classifyCell address comment: repeats the address rule from the vocabulary and design document; keep a pointer",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js bracketed section comment: repeats the bracketed number definition from the vocabulary; point to the row",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }]
    },
    {
      "summary": "vocabulary.md classification ladder row: names the extension alone; the ladder also runs in Sheets and the plugin",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }]
    },
    {
      "summary": "vocabulary.md masked range row: says the ladder finds markup ranges, but the caller supplies them; correct the sentence",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 7, "group": "A" }, { "session": 10, "group": "A" }]
    },
    {
      "summary": "maskedRanges comment: says every overlapping number is held, but isMasked exempts a scientific-notation exponent; state the exception",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 8, "group": "A" }]
    },
    {
      "summary": "readDatesAndTimesHoldingRanges comment: 'the rules that read the values together still see it' personifies; name dateTimeStretches",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 8, "group": "A" }]
    },
    {
      "summary": "classifyCell doc: column post-pass described as settling day and month only; it also removes date stretches under mixed hints",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 8, "group": "A" }]
    },
    {
      "summary": "vocabulary.md masked range row: omits that an identifier range spares a whole-cell scientific-notation exponent; state the exception",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 8, "group": "A" }, { "session": 10, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js unknownExclusionFailsClosed: isolated scope omits core/identifiers.js the ladder calls; include it",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 9, "group": "A" }]
    },
    {
      "summary": "vocabulary.md quoted cell row: says the extension leaves it unsimplified; the shared ladder does so on every platform",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 9, "group": "A" }]
    },
    {
      "summary": "isMasked comment: says 'masked range' but the list also holds date and time spans; say masked range, date, or time",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 10, "group": "A" }]
    },
    {
      "summary": "vocabulary.md bare year row: omits that held values are blanked before the bare-year read; state that rule",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 10, "group": "A" }]
    },
    {
      "summary": "ladder-tests.js currency padding: comment says PAD_SUFFIXED_CURRENCY is on and the group names the constant; correct and rename",
      "group": "A",
      "cosmetic": false,
      "wrong": null,
      "sessions": [{ "session": 10, "group": "A" }]
    }
  ],
  "sessions": [
    { "session": 1, "followed": true, "departure": null },
    { "session": 2, "followed": true, "departure": null },
    { "session": 3, "followed": true, "departure": null },
    { "session": 4, "followed": true, "departure": null },
    { "session": 5, "followed": true, "departure": null },
    { "session": 6, "followed": true, "departure": null },
    { "session": 7, "followed": true, "departure": null },
    { "session": 8, "followed": true, "departure": null },
    { "session": 9, "followed": true, "departure": null },
    { "session": 10, "followed": true, "departure": null }
  ]
}
```
