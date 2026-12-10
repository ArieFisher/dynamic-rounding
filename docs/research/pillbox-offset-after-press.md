# Table pillbox offset after a press: verdict

Status: historical record of the pillbox-offset-spike task in the sprint-lessons sprint. Issue [#1021](https://github.com/ArieFisher/dynamic-rounding/issues/1021) holds the defect.

## Verdict

The table pillbox view is at fault. The fix is a change to the table pillbox view: it must reposition every table pillbox when a table's layout shifts, not only when the table's own size changes or the page scrolls or resizes. The test page check is correct to fail.

## Answers

1. **Does the grid's table pillbox sit off its spot, and for how long?** Yes. It sits 23 pixels below its spot and stays there until the next scroll or window resize. A 1-pixel scroll puts it back at 3 pixels. Found by a Playwright run that waited 6 seconds with no page calls, in headless Chromium: the offset held at 6 seconds. I did not run a headed browser; headless draws the same layout.
2. **Does the view run its placement checks after the layout shift?** No. The view schedules a placement check only inside a reposition, and nothing repositions after the shift, so no check runs. Found by reading `schedulePlacementChecks` and its one caller. The `spot-mismatch` check would not catch it anyway: it compares the drawn dot with the view's last computed spot, not with the table's current spot.
3. **Does the check read the spot the same way the view computes it?** Yes, within its tolerance. The check measures the dot's center against the table's top-right corner, and the view's spot is that corner less 3 pixels across and plus 3 down; a correctly placed dot reads (-3, 3). Found by comparing `findPillbox` with `computeTablePillboxPlacement`, and by reading (-3, 3) after a scroll.

## Cause

Pressing the native table in section 25 simplifies its text, which makes it about 20 pixels shorter or taller and moves the grid below it by that amount. The grid's own size does not change, so its resize observer does not fire, and no scroll or window resize follows. The grid's table pillbox keeps its old position.

## Section 2

Section 2 is not the cause. A run that presses only section 25's native table, then reads the grid, shows the same 23-pixel offset. Why a press on section 2 first makes the check fail on every run, while section 25 alone passes: not established. A guess: the scroll position after section 2 leaves the check's `scrollIntoViewIfNeeded` call nothing to scroll, which would otherwise reposition the pillboxes as a side effect.

## Why a person sees it

The offset is real: the dot sits 23 pixels from the corner it belongs to, and a person sees the dot off its table until they scroll. The check's tolerance of 20 pixels is not the fault.

## Fix for the next task

Reposition all table pillboxes after a press changes a table, or observe the layout shift directly (for example, a resize observer on each registered table's neighbors or on the document body). The fix task states its goal as an outcome, so either holds.
