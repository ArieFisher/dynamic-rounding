# Table kind pairs

A native table and a grid are one product, so every table feature must give the same result on both kinds; [Table kinds behave alike](../AGENTS.md#table-kinds-behave-alike) holds the rule. Each table feature a page can use comes in a native form and a grid form, and the two forms of one feature make a pair. The table below is the one list of pairs. [The delimited block](#the-delimited-block) holds the third table kind, which has no markup to pair.

The extension's test suite reads the table: the Key column names a pair's comparison test, and the State column holds the result the test expects. Each comparison runs under the shipped defaults, and again with the first-row and first-column switches on and the top band rounding finer than the other band. The shipped defaults round both bands at the same offset, so only the second run shows a difference in which values feed the max magnitude.

- **same**: the comparison test finds no difference.
- **different**: the comparison test finds a difference. The note links the issue that holds it, or states after "Forced:" what in the markup forces it.
- **not yet tested**: no comparison test exists yet. The note states what the test needs.
- **no pair**: the feature has one form only, so nothing compares. The note states why.

A capture that shows a table feature this list lacks adds a row.

| Key | Feature | Native form | Grid form | State | Note |
| --- | --- | --- | --- | --- | --- |
| `data-cell` | Data cell | `<td>` in a `<tbody>` | `cell` role in a `rowgroup`, inside the `table` role | same | |
| `grid-cell` | Data cell of an interactive grid | `<td>` in a `<tbody>` | `gridcell` role in a `rowgroup`, inside the `grid` role | same | |
| `ungrouped-rows` | Rows with no body section | `<tr>` directly in the `<table>` | `row` role directly in the grid | same | |
| `column-header` | Header row in a head section | `<th>` cells in a `<thead>` | `columnheader` cells in a row outside every `rowgroup` | same | |
| `head-group` | Header row in a row group | `<th>` cells in a `<thead>` | `columnheader` cells in a row inside its own `rowgroup` | same | |
| `header-row-in-body` | Header row with no head section | a leading row of `<th>` cells, with no `<thead>` | a leading row of `columnheader` cells, with no `rowgroup` | same | |
| `row-header` | Row label | `<th scope="row">` | `rowheader` role | same | |
| `corner-cell` | Empty corner above the row labels | an empty `<td>` in the header row | an empty `cell` in the header row | same | |
| `body-groups` | Several body sections | several `<tbody>` | several `rowgroup` | same | |
| `footer-row` | Total row in a footer | `<tr>` in a `<tfoot>` | a row after the `rowgroup`, outside it | same | |
| `footer-group` | Total row in a footer group | `<tr>` in a `<tfoot>` | a row in its own `rowgroup`, after the body's | same | |
| `merged-across` | Cell merged across columns | `colspan` | `aria-colspan` | same | |
| `merged-down` | Cell merged down rows | `rowspan` | `aria-rowspan` | same | |
| `caption` | Caption | `<caption>` | `caption` role inside the grid | same | |
| `nested-table` | Table inside a cell | a `<table>` in a `<td>` | a grid in a `cell` | same | |
| `stacked-table` | Table drawn as a stack of inner tables | a `<table>` whose every `<td>` holds only a `<table>` | a grid whose every `cell` holds only a grid | same | |
| `hidden-row` | Hidden row | `<tr hidden>` | `row` with `hidden` | same | |
| `hidden-cell` | Hidden cell | `<td hidden>` | `cell` with `hidden` | same | |
| `hidden-fragment` | Hidden text inside a visible cell, such as a sort key | a hidden `<span>` in a `<td>` | a hidden `<span>` in a `cell` | same | |
| `accessibility-artifact` | Table hidden from screen readers or drawn off-screen | `aria-hidden="true"` on the `<table>` or an ancestor, or an off-screen left offset | the same marks on the grid or an ancestor | same | |
| `column-group` | Column group | `<colgroup>` and `<col>` | none | no pair | The accessibility roles define no column element. |
| `header-reference` | Cell that names its header cells | `headers` on a `<td>` | none | no pair | The accessibility roles define no cell-to-header reference. |
| `column-index` | Column position on a grid that draws some of its columns | none | `aria-colindex` | no pair | A native table draws every column. |
| `row-index` | Row position on a grid that draws some of its rows | none | `aria-rowindex` and `aria-rowcount` | no pair | A native table holds every row. |
| `tree-rows` | Rows that expand and collapse | none | `treegrid` role with `aria-level` | no pair | HTML defines no tree table. |
| `column-first` | Cells listed column by column | none | generic children drawn side by side as columns, each holding one item per row | no pair | A native table lists its cells row by row. |

## The delimited block

A delimited block is one element that holds CSV or TSV text. The fields are its cells, and the content script runs the same pass, patch writer, and restore on it as on the other two kinds. It has none of the table features above, because text holds no header cell, merged cell, row group, or caption. It differs from a native table and a grid in these ways, each one forced:

| Difference | What forces it |
| --- | --- |
| It registers on a right-click alone, never at page load. | Lines of code with matching counts of commas read as delimited text. Only the user's click tells data from code. |
| It holds one record and one marker class, on the block itself. | A field has no element, and the extension never adds one. |
| Its fields show no hover text. | The browser shows hover text for an element, and the only element is the whole block. |
| Text the page adds to a text piece joins the originals when the piece holds a line break or the added text starts with one. | The page adds a row to a block by making a text piece longer. In a cell, a longer text is a new value. |
| A restore pairs a text piece with its original by its text node, not by its text. | A block holds a whole table, so one value often equals another value's written text. |
| A number inside a `<code>` element rounds. A number inside a link stays as written, as on the other kinds. | Pages commonly write a block of text as `<pre><code>`, so the element marks the whole block and tells nothing about a field. |
| An unquoted CSV number takes no group marks, and a TSV value keeps the next column's start position where it has room. | A comma divides fields, and a tab stop places the next column. |
| A changed header row does not register the block fresh; a changed count of fields does. | Text does not mark a header row. |
| Nothing rounds in a block whose shown text differs from its page text in more than whitespace, as under a CSS text transform. | The field positions come from the shown text, and no map leads them back to the page's text. |
