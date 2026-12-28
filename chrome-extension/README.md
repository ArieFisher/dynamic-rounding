# Dynamic Rounding - Chrome Extension

This extension applies the `ROUND_DYNAMIC` algorithm to tables on any website. Every data table it finds gets an on-page on/off control (the table pillbox); a right-click menu toggles the active table; and a side panel (the sidebar) holds the full settings — offsets, date and time handling, exclusions — with a lens preview showing sample values before and after. Dates simplify to the year by default; times are opt-in.

## What a table pillbox press does

On a press, the extension makes the pressed table the active one and writes the opposite of its on/off value: a table that is off turns on and simplifies, a table that is on turns off and goes back to its original values. The table pillbox and the sidebar pillbox both show that value, so the two always agree. A table that is on with no cell to simplify under its settings still shows on, and the extension writes off on the next press. The extension writes that table's settings once, and applies them on that write, so the table pillbox, the sidebar pillbox, the menu toggle, and the menu toggle with sidebar all act through one path.

Two consequences follow. Turning simplification on uses the table's own settings, which a sidebar session may have changed since the last press. Turning it off resets the table: the marker class and the stored originals go, and a later press simplifies again from scratch.

Each table holds its own settings, the range expression included. A press changes the table's on/off value alone, so moving the active table leaves every table's range expression in place, and the sidebar shows the settings of whichever table is active.

A table no one has turned on reads off, so the sidebar pillbox shows off over a table showing the original, and opening the sidebar on its own changes nothing on the page. The right-click menu holds two items, and a third under [Feedback mode](#feedback-mode). The menu toggle, "Simplify", makes the same press on the table right-clicked. The menu toggle with sidebar, "Simplify and open sidebar", makes that press, then opens the sidebar. Both labels stay the same whatever the table's on/off value. A right-click on a table pillbox counts as a right-click on its table, for every item. A click on the extension's toolbar icon opens the sidebar with no press.

A table loses its original values when a content script re-injection empties the registry while the table shows simplified values. The extension then reads the simplified values on the screen as the originals: turning the table on simplifies them again, and the hover text shows a simplified value as the original. A page reload clears it.

## Where the table pillbox sits

The table pillbox sits over the table's top-right corner and follows it through every scroll: the window's, and a scroll inside a page area such as a chat column. It shows only while that corner is in view. When the table's top passes above the edge of a page area that scrolls, its table pillbox disappears, the way a table pillbox on a page that scrolls as a whole leaves the screen with its table. A table wider than a box that scrolls sideways shows its table pillbox once the reader scrolls the box to the table's right edge.

The table pillbox sits in the page body, outside the page's own markup, because an element added inside a framework-built page's markup can crash the page on its next redraw, the same reason every cell write is a patch. A page area therefore cannot cut the table pillbox off, and the hiding rule above does that job.

A table inside a `<dialog>` element the page opens with `showModal()` shows no table pillbox the user can press while the dialog is open. The browser draws such a dialog and its backdrop in its top layer, above the page body where the table pillbox sits, as [MDN's top layer entry](https://developer.mozilla.org/en-US/docs/Glossary/Top_layer) states, so the backdrop covers the table pillbox. The right-click menu reaches such a table.

## CSV and TSV text

A right-click on a `<pre>` element that holds CSV or TSV text registers it as a delimited block, and the table pillbox, the sidebar, and the right-click menu then act on it as on any table. No table pillbox appears on it at page load. The text is delimited text when every row holds the same count of fields, two or more, and the block needs at least two rows and a value the extension can round.

- **The text stays in place.** Only numbers and dates change, and spaces fill the room after a shorter TSV value, so the columns stay aligned. An unquoted CSV number takes no comma, because a comma there divides fields. A toggle off returns the page's text exactly.
- **A copy takes what the screen shows.** Text copied while the block is on holds the simplified values and the added spaces.
- **Code can read as CSV.** Lines of code that each hold the same count of commas, such as `foo(1234, 2);` above `bar(5678, 3);`, read as delimited text, so a right-click there registers the block. Nothing changes until a toggle.
- **Raw files:** A file the browser opens as plain text works the same way. A file the browser downloads is out of reach, because no page opens and no content script runs. In Chromium 161, a file sent as `text/csv` or `text/tab-separated-values` downloads, and one sent as `text/plain` opens.

The [table kind pairs](../docs/table-kind-pairs.md#the-delimited-block) document lists how a delimited block differs from a native table and a grid, and what forces each difference.

## The sidebar serves one tab

The sidebar opens beside one tab and serves that tab for as long as it is open. It acts on what the content script in that tab publishes and drops what the content script in any other tab publishes, so a table changing in a background tab never moves the sidebar's controls for a page the user cannot see.

The sidebar closes itself when its bound tab, the tab it was opened for, stops being the tab in front of its own window, reloads, navigates to another page, or closes, whichever way the user opened it. A tab switch in another window leaves it open, and so does a reload or close of any other tab.

## Lens metrics

The sidebar holds a "Lens metrics" section below the lens control and above "Advanced", open when the sidebar loads. It holds three rows under two left-aligned column headings, "original" and "lens": rounding error, as a percentage under "lens" ("4.3%") and " -" under "original"; distinct values, the original count under "original" and the simplified count under "lens" ("9" and "5"); and significant digits, the original mean and the simplified mean ("7" and "1.7"). Each figure shows at most one decimal place, and none when that place is 0. The significant digits row in `docs/vocabulary.md` holds the row's label and when it shows in dark red. A figure with no value, such as the rounding error of a dataset of zeros, shows blank. The figures live in the application model, for the active table alone: the sidebar draws them, with the lens preview, from the redraw read's answer, and sends a redraw read on each lens metrics notice after a re-apply pass. An unbound sidebar shows blank values.

## The starting lens

A table starts at the lens the lens choice sets, -0.25 or -0.5, not at a fixed lens. The content script runs the lens choice once, when the table first becomes active: on a right-click, or on the first press. It compares the lens metrics at both lenses and takes -0.25 only when its gain in rounding error is large; the rule "The lens choice takes -0.25 only when its gain in rounding error is large" in the [design document](../docs/design.md#state-and-messages-in-the-extension) holds it. The sidebar's lens control shows the starting lens before the first press, and the first press rounds at it. A sidebar apply replaces it, and a later change to the table's data keeps it. A table whose shape changes, such as one that gains, loses, or swaps a column, keeps its lens and every other setting but the range expression, which becomes blank. A table that is on stays on and simplifies the columns it now holds.

## Header cells follow the switches

A header cell rounds like any other cell. The first-row and first-column switches apply by position: with both off, the top row and the leading column show the original, whatever tag the page gave their cells, and a header cell outside that row and column rounds under the defaults. A pricing comparison that marks its prices as column headers rounds them when the first-row switch is on, and a volume table that marks its seat counts as row headers rounds them when the first-column switch is on. The grid adapter reads an element with the cell role, the grid-cell role, the row-header role, or the column-header role as a cell, in document order, so a row label with the row-header role is the first column, and both table kinds follow this one rule.

## Offset semantics

The extension uses the same offset model as the rest of the project. As of the `2026-05-28` release, the meaning of fractional offsets is sign-aware: `+0.5` rounds to half the step of the next larger order of magnitude, and `-0.5` to half the step of the value's own. The order of magnitude floor keeps a result from falling below the value's own order of magnitude, so a large number never collapses to zero. One platform difference: an offset outside -20 to 20 does not throw here. The extension uses the default in place of an out-of-range top offset, and the resolved top offset in place of an out-of-range other offset. See the [Sheets README](../js/README.md#offset-reference) for the full offset reference and parameter table.

## Commas and decimal marks

The extension reads numbers in US style, strictly. A comma groups thousands only in the group shape — a first group of one to three digits, then groups of exactly three — and only before the decimal mark, and the dot is the only decimal mark. "1,234", "1,234.56" and "0.125" read as numbers. "13,63", "987,5", "1,0845", "1,234,56", "1.234,56" and "12.03.2024" do not, and a cell or a number inside words that holds one stays as written. So a European price such as "13,63 €" stays as written. A space groups thousands in the same shape, in a cell alone and inside words: "1 234 567" and "Revenue 1 034 567 units" each hold one number. Spaced groups outside the shape are several numbers inside words ("In 2024 12 stores opened") and an identifier shape as a whole cell ("416 555 1234"). A format mark between a text's first digit and its last gives no number, so "1$5" and "5%3" each hold two numbers.

Every rounded number is written back one way: its digits alone change, in place, grouped with commas and a dot, and the characters around it stay where the page put them. "up 12345 units" becomes "up 10,000 units", "$ 1,234" becomes "$ 1,000", "(1,234)" becomes "(1,000)", "+5%" stays "+5%", and a minus sign written as "−" stays "−". A space-grouped number comes back with commas: "1 234 567" becomes "1,000,000".

## Unit numbers

A unit number is a cell whose whole text is one number with a magnitude suffix after it, a listed currency code before or after it, or both: "4.91tn", "41.31m", "5.2 Bn", "CAD45.67", "CAD$45.67", "$CAD45.67", "45.67 CAD", "CAD45.67m". Only the digits round, so "CAD45.67m" becomes "CAD45m" and "4.91tn" becomes "5tn". A unit number rounds on native tables and grids alike.

- A magnitude suffix counts in any case, directly after the number or after one space; `core/numbers-in-text.js` lists them.
- A currency code counts only in upper case and only as its own word, so "CADENCE" and "usd" do not. A currency sign written in letters takes the same rule on whichever end carries the letter, so the rand's "R" counts in "R45" and not in "Revenue". A currency sign written as a picture counts wherever it sits.
- Every currency the extension reads — its currency signs and its currency code together — is listed once, in `core/reader.js`.
- With the currency switch off, a number stays unchanged when a listed currency code or a currency sign touches its digits, with nothing between them but whitespace, a plus or minus sign, a bracket, or a magnitude suffix: "$12,345", "$-1,234", "12,345 USD", "45.67 m CAD". A currency sign or currency code too far before the digits touches nothing, so the number rounds. The percent switch holds a number the same way when a percent sign follows its digits: "5%", "(12.3)%". A range of two numbers shares a currency sign, currency code, or percent sign on one of its ends, so both ends stay: "12–18%", "$12–18", "₹615.71–623.33 crore". The cell's other values still change, and a currency code that does not touch the digits holds nothing back: "Revenue (USD) 12,345" becomes "Revenue (USD) 10,000" with the currency switch off.
- A currency amount that keeps a fraction after rounding shows at least two decimals, and a whole result shows none: "$0.101" becomes "$0.10", "$4.80" becomes "$5". A number with a magnitude suffix shows its digits alone: "$1.4m" becomes "$1.5m". The vocabulary's entry for "currency padding" holds the rule.
- A unit number counts as its shown digits in the max magnitude: "4.91tn" counts as 4.91.
- Letters that are neither a magnitude suffix nor a listed currency code make the cell something else: "DT1234" and "cust15" never round as unit numbers, and they stay as written, because digits right after a letter never read as a number.

## Bracketed numbers

A financial statement writes a negative as a bracket pair: "(1,234)" is −1,234. The extension reads that pair as the number's minus sign, so the cell rounds as the negative value it states, and it joins the table's max magnitude like any other value. Only the digits change and the brackets stay where the page put them, so "(1,234)" becomes "(1,000)" and "$(1,234)" becomes "$(1,000)". This holds on native tables and grids alike.

- The brackets may hold nothing but the number and its own format marks — a currency sign, a percent sign, whitespace — so "($1,234)", "$(1,234)" and "(12.3%)" are bracketed numbers and "(see note 4)" is not.
- A bracket may sit in its own text piece, apart from the digits. Because only the digits are replaced, such a cell rounds like any other.
- A number that already carries a written minus sign keeps it: "(-1,234)" reads as −1,234 once, not twice.
- A bracket pair followed by a digit is a phone number's area code, not a minus sign, so "(416) 555-1234" never reads as negative. A whole cell holding it is an identifier shape and stays as written.
- What may stand between a bracket and the number is the format-mark list in `core/reader.js`, beside the currency signs, so the bracket test and the number reader read one list.

## Identifier shapes

Some text names a thing instead of counting it. A cell whose whole text matches one of these shapes stays as written, on native tables and grids alike. A currency sign, a percent sign, a plus or minus sign, or brackets around the shape count as part of the cell, so "$ 4165 5512" and "(416-555-1234)" stay as written too:

- A phone number with dashes, dots, spaces, or a bracketed area code: "416-555-1234", "416.555.1234", "416 555 1234", "+1 416 555 1234", "(416) 555-1234", "(416)555-1234", "1-800-555-0199".
- Digit groups split by whitespace outside thousands grouping: "4165 5512", "44 20 7946 0958". Thousands grouping (a first group of one to three digits, then groups of exactly three) reads as one number for every shape, so "1 234 567" and "1 234 567 890" round. A comma groups thousands in the same shape, and only before the decimal mark; see [Commas and decimal marks](#commas-and-decimal-marks). A cell whose numbers sit in separate text pieces ("1500" above "1600") rounds number by number, since its joined text is several numbers.
- An address, up to the next space: a web address ("https://example.com/item/123", "www.example.com/p/12"); an email address ("sales@example.com"); or a host name or an IP address, with an optional port number and then an optional path, query, or fragment ("db-12.prod.example.com", "example.com/users/4217", "localhost:3000?q=12", "192.168.0.1", "2001:db8::8a2e:370:7334", "64:ff9b::192.0.2.33", "0.0.0.0:8080", "[2001:db8::1]:8080/item/123"). A file name has the shape of a host name, so "report-2024.pdf" and "entry.js:148" stay as written too. A single word is not a host name, so "Total:12345" rounds. Every character of an address stays as written, a date or a time included, alone in a cell or among words: "https://example.com/2020-07-21/post", "https://example.com/watch?t=10:30", and the address in "See example.com:8080/2020-07-21/post for 12,345" stay.
- Digit groups joined by colons with no space, a comma-grouped number counting as one group: "16:9", "100:250:375", "12345:678:9", "Score 3:1,234", and a key fingerprint or MAC address made of three or more hex groups ("43:51:43:a1:b5"). A clock time among them follows the times switch, so "John 3:16" keeps its digits with times off and becomes "John 3:00" at hour with times on.
- An ISBN: "ISBN 978-0-306-40615-7", "978-0-306-40615-7". Without the word "ISBN" the digits must carry a dash or a space, so a bare "1234567890" still rounds.
- A postal code: Canadian "M5V 2T6", UK "SW1A 1AA", US nine-digit "90210-1234". A bare five-digit "90210" reads as a count and rounds.
- A number with a base prefix: "0x1E5", "0o17", "0b101". Its digits are not decimal digits, so none of them rounds.
- A digit run with a leading zero: "007", "02134", "0012345678". A quantity is not written with a leading zero, and an account number or a ZIP code often is. "0" still rounds, since no digit follows its zero. "0.5" and "0.0625" still round, since a decimal mark follows their zero, and so do "0123.45" and "012,345". The run keeps its digits in any cell where no letter or digit touches it, so "0012 USD" and "007 EUR" stay as written and "0012USD" rounds. A cell that is one number in scientific notation rounds whole, so "1.2E+05" rounds although its exponent starts with a zero.

Inside a cell with words, a shape keeps its digits and every other number in the cell rounds: "Call 416-555-1234 about 1,613,245 units" becomes "Call 416-555-1234 about 1,500,000 units". Two shapes count only as a whole cell. Digit groups split by whitespace alone never match inside text, since "in 2024 12 stores opened" holds two numbers side by side; "Call 416 555 1234" still rounds its three numbers, while "Call 416 555-1234" keeps them. An ISBN inside text needs the word "ISBN" before it.

A number right after "@" belongs to an at-name or an address and never rounds, so "@2020vision" and "Follow @2020vision" stay as written. "@cherry1234" stays already, because digits right after a letter never read as a number. A number with an underscore right before or right after it belongs to a longer name and never rounds, so "2024_01", "order_12345", and "12345_east" stay as written, and "5,678 and 12345_east" becomes "5,500 and 12345_east". A cell with a superscript skips the whole-cell test, since its text joins base and exponent digits; the shapes inside its text still keep their digits, and a footnote marker right after one ("416-555-1234¹"), or after a date or a time ("2024-01-15²"), leaves it whole. The shapes are listed once, in `core/identifiers.js`.

## Dates, times, and numbers in one cell

Every number, date, and time in a cell follows its own setting. "Paid $12,345 on November 09 2026" becomes "Paid $10,000 on 2026" under the defaults, "Paid $12,345 on 2026" with the currency switch off, and "Paid $10,000 on November 09 2026" with the dates switch off. The same holds on native tables and grids alike.

- A clock time follows the times switch inside words too: with times on at hour, "Meeting at 19:54" becomes "Meeting at 20:00". A clock time with no AM/PM in a cell that holds one with an AM/PM stays as written, so "12:45 - 1:30 PM" becomes "12:45 - 2:00 PM". A time followed by a decimal fraction, such as the race time "Lap 3:43.13", or by a comma and a three-digit group, such as the map scale "1:50,000", is not a time of day and stays as written. A list of times ("9:45,10:30") is read as times. A time inside an address stays as written, so the last group and port number of "192.168.1.1:22" stay.
- An ISO date-time is a date and a time, each under its own switch, as a whole cell or inside words. The "T" or space between them becomes a space when either part changes. With times on at hour, "Deployed 2026-11-09T19:54:00Z, 12,345 users" becomes "Deployed 2026 20:00, 10,000 users"; with times off, it becomes "Deployed 2026 19:54:00Z, 10,000 users".
- An impossible date or time ("1999-13-45", "24:00") stays as written, and the cell's other values change. A cell whose ambiguous date ("03/04/2026") its column cannot settle keeps its dates as written and still rounds its numbers and times.
- A month-day, a month name beside a day number with no year ("Nov 29", "29 Nov", "November 29", "Nov 29th"), stays as written at every granularity and under every switch, and the cell's other numbers round: "Due Nov 29, 12,345 units" becomes "Due Nov 29, 10,000 units". A date with a year such as "Nov 29, 2026" still simplifies as a date.

## Links and code

A number inside a link (`<a>`) or a code element (`<code>`) stays as written, and the cell's other numbers round: "See ref 12, total 9,850" with "ref 12" linked becomes "See ref 12, total 10,000". A cell whose only numbers sit inside links or code stays as written. A date or a time inside a link or code stays as written too.

## Extension errors

Every warning or error the extension records on a page, except a quiet row (a failed read of a table's cells, metrics record, or placement record during a capture), shows as a toast at the page's bottom right: the row's text, for five seconds or until a click. For a second row, the toast view restarts the five-second delay and replaces the text, so the page holds one toast. The comment in `show` in `chrome-extension/toast-view.js` holds the reason. The tab keeps its error state for the life of the page: whether an error was recorded, how many, and the last 50 rows with their stack traces. A reload starts clean. A capture carries that state, each warning or error row with its stack trace, and the content script's latest 50 log rows.

## Capture

A capture is a bug report on one page. It leaves the browser one way: a submit sends it to the inbox, under [Feedback mode](#feedback-mode). The extension writes no capture to the user's machine.

While submits are on, the sidebar shows its capture section. Press one of the three mark buttons (👍 Looks right, 🤔 Not sure, 👎 Looks wrong), write the remarks — the box's placeholder text follows the mark, and for 👎 Looks wrong it holds "expected / observed / cause (if known)" — and press "Submit"; nothing goes out without that press. The status line shows "Submitting…", then "Submitted." or "Submit failed; your remarks are kept." After a failed submit the form stays open with the remarks, so another press sends them again. A submit with no answer after 40 seconds counts as failed.

A sidebar submit's subject is the active table. With no active table, the capture holds no subject, and it still goes out. A capture holds each absence as an absence: a cell whose original was lost to a re-injection records no original, and values are never reconstructed. A virtualized grid contributes the rows present at capture time. The subject's frozen max magnitude is part of the evidence.

## Feedback mode

With a local configuration file beside the manifest that holds feedback mode 1 or 2, the service worker adds the menu submit, a third right-click item, "Submit snapshot", and the sidebar shows its capture section, with the sidebar submit. At feedback mode 0, or without the file, the menu holds two items, the sidebar shows no capture section, and the extension sends nothing. On a click on the item, the service worker requests a capture of the spot under the right-click from the tab and toggles nothing. After a right-click inside an embedded frame, the service worker sends nothing and writes one debug row. The capture holds the extension's version, the page's host, the subject table's shape, table settings, metrics record, and placement record, with each word the page wrote replaced letter by letter (`A`, `a`) except the words the extension reads, such as month names and currency codes, and every number and symbol kept as written, the subject's markup as a redacted seed (tags, structural attributes, and redacted text, never a page-chosen class or attribute value), the page's extension errors with their stack traces, the content script's latest log rows, and, for a sidebar submit, the mark and the remarks as typed. It holds no title, no address past the host, and no screenshot. At feedback mode 2 the extension also starts that pull on its own when a placement check fails (the table pillbox sits off its spot, is covered, is hidden over a visible table, or was left behind); the capture's trigger holds the check's code. `docs/design.md`, "Feedback mode", holds the rules. The service worker writes each capture as one file to the inbox, the private GitHub repository whose name the local configuration file holds. Past 10 requests for a capture on one page, whatever the trigger, the content script answers every later request on that page with no capture, and the page's own log holds one row for the cap.

The file holds `feedbackMode`: 0 off, 1 the menu submit and the sidebar submit, 2 those two and the placement checks. Any other value, or a file the extension cannot read, counts as 0. It also holds `inboxRepo`, the inbox repository as `owner/name`, and `inboxToken`, a token that can write to that repository alone. Without both, a submit sends nothing.

To turn it on:

1. Create a private GitHub repository to serve as the inbox, with a README so it has a default branch.
2. Create a fine-grained personal access token: in GitHub, open Settings, then Developer settings, then Personal access tokens, then Fine-grained tokens. Give it access to the inbox repository alone, with the repository permission Contents set to read and write, and nothing else.
3. In your checkout, create `chrome-extension/config.local.json`:

   ```json
   { "feedbackMode": 1, "inboxRepo": "owner/name", "inboxToken": "the token" }
   ```

4. On `chrome://extensions`, reload the extension. The right-click menu now holds "Submit snapshot", and a sidebar opened after the reload shows its capture section.
5. Reload the page you submit from.

To turn it off, set `feedbackMode` to 0 or delete the file, and reload the extension. Git ignores the file. The guard comment on `LOCAL_CONFIGURATION_FILE` in `chrome-extension/background.js` holds the rule for the manifest.

## Architecture Notes

### Safe DOM Text Replacement (The "Wikipedia Problem")

Data-heavy sites such as Wikipedia often build one visible number from **several elements**:

1. **Decimal Alignment:** To align numbers on their decimal marks, a site wraps the integer part, the decimal mark, and the fractional part in separate `<span>` elements with their own CSS widths, visibilities, or text alignments.
   *Example:* `<span>+2</span><span style="visibility:hidden">.</span><span>5%</span>`
2. **Hidden Sort Keys:** A table holds a machine-readable sort value beside the visible text, in a span hidden with `display: none`, so the table sorts correctly when a user clicks the column header.
   *Example:* `<span class="sortkey" style="display:none">700023000</span>+2.3%`

Writing a cell's `innerText` removes these spans. [Every write is a patch inside one text piece](../docs/design.md#tables-in-the-extension) gives the reason the extension never does that.

#### One Patch Inside One Text Piece

The extension never rewrites a cell's markup. Every cell, on a native table or a grid, goes through four steps:
1. **Classify.** The classification ladder reads the cell's text and finds each number, date, and time in it.
2. **Place.** The placement step checks each value against the cell's text pieces. A value whose characters sit in one text piece stands.
3. **Build patches.** Once every cell is classified, the table step computes the max magnitude, or takes the frozen one, and builds each cell's patches.
4. **Patch.** The patch writer applies each patch inside its one text piece, through `nodeValue`: it replaces the patch's characters, or inserts the new characters where the patch replaces none. No element is added, removed, or replaced.

A number whose characters cross a piece boundary, such as the decimal-alignment example above, stays unchanged, and the cell's other numbers round. On both table kinds, the pass counts it under "left as written", and the settings change row holds the count.

### Grids vs. Native Tables

Not every "table" on the modern web is an HTML `<table>`. Many data-heavy applications render results as a **grid** — a tabular user interface built from plain `<div>` containers, usually **virtualized** (only the visible rows exist in the DOM; nodes are recycled as you scroll). Real-world examples:

- **Database query result grids** — components prefixed `dg--` (`.dg--virtual-row`, `.dg--cell`).
- **AG Grid** (financial dashboards) — `.ag-center-cols-viewport` + a pinned `.ag-pinned-left-cols-container`.
- **AWS Console** — the **Cloudscape** design system (`awsui` / `.awsui-table-wrapper`).
- **Azure Data Studio / VS Code** — SlickGrid / Monaco grid (`monaco-workbench`).

The extension abstracts these shapes, and the [delimited block](#csv-and-tsv-text), behind one adapter interface (`lib/dr-table/adapters.js`), chosen by `makeAdapter(el)`:

- **`NativeTableAdapter`** (`<table>` elements) — reads `.rows`/`.cells`. Classification, the patch writer, and restore sit outside the adapter, so they run the same on both table kinds.
- **`GridAdapter`** (`<div>`-based grids) — reads each row's cells, joining in a pinned pane's cells when the registered element contains a pinned pane, and exposes the same row/cell API. At the shipped nesting depth of 1, a vendor grid's scrolling pane registers alone and its pinned pane stays outside the table.
- **`DelimitedBlockAdapter`** (`<pre>` elements with no grid or table role) — divides the block's text into fields and presents each one as a cell. Every write goes to the block's one record.

#### Rows, row groups, and outside rows

Row discovery uses a grid's row groups (`role="rowgroup"`, the ARIA analog of `<tbody>`) to pick the row shape, then takes every matching row across the whole grid, in document order. A row's position in that list is its literal row number, so "first row" always means the grid's top row — the first-row exclusion and range expressions count header and summary rows like any other.

A row outside every row group is an outside row. It rounds like any other row, and its values join the dataset like any other row's. Every row feeds the max magnitude and the lens preview, header, body, and total alike, on a native table and a grid. The check for a header row reads the outside-row mark on both table kinds: a table whose first row is an outside row has a header row.

On native tables and grids alike, the max magnitude freezes when simplification is first applied (the magnitude freeze); a settings change, a toggle off and on, or a shape change computes it again. The data test spends one budget of 1000 cell reads, in document order, stopping at the first cell holding a value the extension can round. Each cell goes through the per-cell read the rounding pass runs — the classification ladder and the placement step — with every switch on and no range expression, and counts when that read holds a stretch, so a number inside a link or a code element, or a number, date, or time split across text pieces, adds nothing. An ambiguous date counts only when the column post-pass settles its column's format hint as month-first or day-first, over the dates within the budget. The budget applies on native tables and grids alike, the geometry probe's numeric step spends the same budget, and the test reads no table settings. A table that holds a value to round still fails when its shape matches an exclude rule, such as the calendar shape.

On a native table and a grid alike, the data test and rounding share one cell read: the cell's rendered text alone. In a cell the browser lays out, text the browser does not show stays out of the test and never changes: a cell under `visibility: hidden`, a shadow host's fallback text (GitHub's relative dates hold one), and a hidden fragment inside a visible cell, such as the hidden sort key above. A cell in a `display: none` row still rounds, because the browser returns all of its text as rendered text, fallback text and hidden fragments included. An undrawn cell, in a row whose drawing `content-visibility: auto` delays, rounds the same way, so it shows the rounded value when the browser draws it. The browser adds no line break to an undrawn cell's text, so numbers on neighboring lines of one cell can join there and stay as written. A hidden cell that the page reveals later shows its original until the table is toggled off and on, because the re-apply observer reads text and element changes, not style changes.

A cell, native or grid, is classified on its rendered text and patched in its flat text. The two differ on a pretty-printed page: the browser collapses the line breaks and indentation of the markup to one space in the rendered text, and the flat text keeps them. The extension converts each value position, number position, and superscript position between the two texts, so "Grew 1,200 units" or "4,523,789" written across several lines of markup rounds and keeps its line breaks. When the two texts differ in more than whitespace, such as a cell holding a hidden sort key or a hidden copy of its value, the extension reads the same map from the text pieces the browser shows alone, so a hidden piece takes no patch: the visible "7,002,300" rounds and the hidden sort key keeps its text, and a price held twice rounds on screen while its hidden copy keeps its text. When no map onto the shown pieces holds, the value goes to the one shown piece whose trimmed text equals it, or else the one shown piece that holds it exactly once. A cell with a hidden piece and no such shown piece takes no patch. A cell whose pieces are all shown keeps its rendered positions; a patch that misses there does not land, so the cell stays unchanged. The pass counts the cell under "left as written" as a text mismatch, and the settings change row holds the count.

#### Why every write is a patch

Writes patch the existing text node **in place** (`textNode.nodeValue = …`), and never add, remove, or replace a node; [Every write is a patch inside one text piece](../docs/design.md#tables-in-the-extension) gives the reason. Native tables use the same patch writer, so one write rule covers every table kind. One restore covers every table kind too: each text piece that still shows the extension's written text gets back its saved original, and a piece the page rewrote keeps the page's text.

A cell's flat text is every text piece, joined in page order. Each change is a patch to the one text piece that holds the changed characters, and the cell's originals hold each patched piece's text, so restore puts every piece back. Three rules follow from the piece layout:

- Each number rounds in the piece that holds its digits, on both table kinds: "125" above "126" becomes "150" above "150", and a "$" in its own piece beside "337.91" stays while the number becomes "350". A year above a year ("2024" above "2025") stays as written on both table kinds, as a lone year does.
- A **split number** stays unchanged: "4." in one piece and "91" in the next. The cell's other numbers round. A date split across pieces stays unchanged the same way while the cell's other dates change. A time split across pieces stays unchanged too.
- **Extracted cells** round alike on a grid and a native table: a number inside surrounding words rounds in place, and a grid cell with a superscript, written as a `<sup>` or styled `vertical-align: super`, rounds its base number, and the exponent, a masked range, stays unchanged. The lens preview lists these numbers on both table kinds. A unit number is always an extracted cell for this rule too: "4.91tn" becomes "5tn" on a grid.

A digit beside a digit across two pieces holds either two numbers on separate lines or one number that inline styling splits ("6,7" plain, "18,245" in bold). The cell's rendered text holds a line break between pieces on separate lines, and nothing between pieces that inline styling splits. A line break never groups digits, so the number reader reads the two numbers on separate lines as two numbers and the styled number as one number that crosses a piece boundary, a split number. Both table kinds classify the rendered text, so both give the same result. A space between two pieces groups digits as it does inside one piece: "125" and "126" with only a space between them read as the one number 125,126 across two pieces, a split number.

Because virtualized grids recycle rows on scroll and rewrite cells in place on sort, and live pages rewrite values and add rows, the re-apply observer, a debounced `MutationObserver` watching both `childList` and `characterData`, watches every table that is on, native or grid, and re-applies rounding after each page change. A cell the page rewrote simplifies from its new text, and a cell the page left alone takes no write. The re-apply observer runs one pass for a burst of changes, and one pass a second for a table that never stops changing. It writes one debug row with a pass's duration when the pass runs longer than the 200-millisecond pass target. For a table above the cell cap of 10,000 cells, the observer stops following page changes and writes one debug row, with no toast.

### Grids vs. CSS Layout Grids

A `display: grid` / `flex` container is not necessarily a table — it might be a nav menu, a card layout, or a photo gallery. The extension deliberately gives these no table pillbox and no rounding. Two things keep them out:

1. **Detection runs on demand, narrowly.** The load-time scan runs the nomination step over every native `<table>` first, each a nest of one, then over the elements marked `role="grid"` or `role="table"`, and the step skips an accessibility artifact (a table hidden from screen readers or drawn off-screen) on both kinds. The step registers one table per nest of qualifying elements: it builds a containment chain from the nested elements that pass the data test and takes the element at the configured nesting depth (`nestingDepth` in the detection settings, 1 today — the first inner layer, so a vendor grid's scrolling pane registers and its pinned row-number gutter stays outside the table). The step clamps a configured depth past the chain to the chain's deepest depth. When a depth does not hold exactly one element, the step moves outward to the nearest shallower depth holding exactly one; when no depth does, nothing in the nest registers. A nest ends at a cell: a qualifying element that an element carrying a cell role separates from every qualifying element above it is the chain root of a nest of its own, so a grid inside a cell of another grid registers beside the grid around it, the way a native table inside a cell does, and each grid reads its own rows and cells. A stacked table is the exception: it registers once, with its inner tables' rows as its own; the rule "A stacked table is one table" in the [design document](../docs/design.md#detection-in-the-extension) holds the conditions. A vendor grid's panes sit outside any cell, so the nesting depth still selects among them. The pass that watches for nodes added later runs the same step, and so does the removal of an element's `aria-hidden` attribute: the content script runs that pass over the element. A nest whose chain is empty — no element of it passes the data test, the shape a table of either kind takes when it draws before its rows or the numbers in its cells load — leaves a pending table: one subtree observer on the chain root runs the step again after each change to the subtree, one run per burst of changes inside the settle delay and one run a second for a subtree that never stops changing, so the table registers when its numbers arrive, with no right-click. A re-test that still finds the chain empty counts against `pendingRetestCap` in the detection settings (100 today), and reaching the cap drops the observer. A re-test that finds an element of the nest matching an exclude rule, such as the calendar shape, drops the observer too. A page holds at most `pendingTableCap` pending tables of both kinds together (50 today); past it, a table that fails the data test is not watched, and the first such table on the page writes one debug row. On a **right-click**, the content script resolves the nearest table of any kind around the click (`findTargetTable`), so a right-click in a grid inside a native table's cell acts on the grid. One walk goes up from the clicked element and ends at the first registered table, or at the first native `<table>`, delimited block, or chain root whose nest the nomination step selects an element in. The walk passes over a native table that is an accessibility artifact or fails the data test, and a grid nest in which the nomination step selects nothing, for the table around it. The step registers a marked grid the load-time scan missed and returns the element at the configured nesting depth, so a right-click in a vendor grid's row-number gutter registers the scrolling pane beside it. When the walk ends with no table, the geometry probe runs (the walk up calling `looksLikeGrid`), which reads a grid whose children are columns as well as one whose children are rows. The probe never reads a `<pre>` element, whose text the delimited block adapter reads. An unmarked `<div>` structure first enters the registry only through that probe, and only when it passes the data test; after its shape changes, the data test runs on the same element again, and it registers fresh when it passes, like every other table. A right-click, the menu toggle, and the menu toggle with sidebar act only on a data table: when the probe's element fails the data test, the right-click activates nothing and neither menu item finds a table. The probe skips its alignment step for an element carrying a known vendor class (`dg--`, `ag-`), and the load-time scan never selects an element for its vendor class alone.
2. **`looksLikeGrid` (`lib/dr-table/detect.js`) runs its steps cheapest first**, and a layout grid fails at least one step:
   - at least `gridMinChildren` children, four today (rejects ad-hoc layouts);
   - a consistent modal cell count: the most common non-zero child count must appear in at least `gridRepetitionShare` of the children;
   - not an accessibility artifact (the same filter the nomination step applies);
   - `display: grid`/`flex` on the element, or on every sampled row when the element has none (necessary, never sufficient on its own);
   - **at least one cell the data test counts** (a value the extension can round) — the decisive filter: nav menus, card grids, and galleries hold no such cell and are rejected here. The probe reads the element's own repeated children as rows and their children as cells, and on a column-first grid turns them into rows the way the grid adapter does, so the column post-pass reads each column's dates together. It reads no row found deeper inside the element by role or as a table row, so a layout wrapper beside a table does not pass on that table's rows. The read stops within the data test's cell budget, and the probe reads at most that many children;
   - alignment of the sampled first cells, skipped for an element carrying the grid or table role or a vendor class. The direction reader (`isColumnFirst`) first reads which way the children run, from the boxes of the first two children that draw a box: the same top with a larger left makes a column-first grid, and anything else, including too few boxes, makes a row-first grid. At least `gridAlignmentAgreement` of the sampled first cells must share the first one's extent: on a row-first grid the first cells of the rows share a width, or else the rows share the same left and right edges and each row's last cell sits to the right of its first, so a label-and-value column with labels of different widths qualifies; on a column-first grid the first cells of the columns share a height. A style probe that reads no boxes gives no match on row edges. With fewer than two sampled first cells of nonzero extent, the step passes. The grid adapter calls the same read and turns a column-first grid's children into rows, so row r holds the r-th item of every column.

Even past detection, rounding only writes values the classification ladder admits: cells whose text parses as a number, unit numbers, dates (on by default, simplified to the year), times (opt-in), and numbers inside surrounding words, on native tables and grids alike. A non-numeric layout grid contains none of these, so it produces no changes regardless.

**Caveat (by design):** a CSS layout grid that genuinely contains aligned numeric columns *will* qualify — at that point it is functionally a data table, which is exactly the content a user would want rounded.
