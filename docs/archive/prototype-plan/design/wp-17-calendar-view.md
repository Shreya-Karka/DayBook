# Design: week and day calendar (WP-17)

Status: draft for review · Story: WP-17 · Author: Daybook team

## Problem

People need to see their tickets laid out in time, next to their meetings,
and move them by dragging. This is the screen that turns a ticket list into
a plan, so it has to be fast, readable and work on a phone.

## Goals

- Week view (7 days) and day view (1 day) on a time grid.
- Drag a ticket to a time; drag it out to unschedule. Every move can be undone.
- Meetings show as busy blocks with no titles (we only read busy times).
- Overlapping blocks are readable.
- "Plan unscheduled" fills open time in one step.

Not in scope: resizing a block by dragging its edge (length is set in the
ticket panel), recurring tickets, multi-day blocks.

## Options considered

### Rendering the grid

| Option                                                | For                                                               | Against                                                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| A. A calendar library (for example FullCalendar)      | Lots of features at once                                          | Heavy, hard to style to our design, its drag model fights ours, licence limits on some views |
| **B. Our own grid with absolutely positioned blocks** | Small, matches the design, one drag system for board and calendar | We write the overlap layout and drop maths ourselves                                         |
| C. CSS grid with one row per 15 minutes               | Simple placement                                                  | 96 rows a day, awkward overlaps, hard to animate                                             |

**Choice: B.** The grid is a column per day; a block's top is
`(startMinute - gridStart) * pixelsPerMinute`. Overlaps use a small, tested
function (`layoutLanes`) that gives each block a lane and a lane count.

### Drag and drop

| Option                                                 | For                                           | Against                                          |
| ------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------ |
| HTML5 drag and drop                                    | Built in                                      | Doesn't work on touch screens, ugly drag image   |
| A library (dnd-kit)                                    | Solid, accessible                             | Another dependency, sortable lists we don't need |
| **Our pointer-event drag (already used by the board)** | Works with mouse and touch, one system, small | We own edge cases like scrolling on touch        |

**Choice:** reuse `DragProvider`. Drop zones are plain elements with
`data-drop` attributes, so the calendar declares day columns as
`data-drop="day"` and the drop position is snapped to 15 minutes.

### Where busy time comes from

Busy blocks come from `/api/calendar/busy` for the visible range. Suggestions
use a separate request for the next 14 days, so moving to a far week doesn't
change what "next open slot" means.

## Failure cases

- Google Calendar slow or down: the grid still renders tickets; a small
  "Calendar offline" pill explains why meetings are missing.
- A drop fails to save: the block jumps back and a toast says it didn't save.
- Two tabs move the same ticket: last write wins for now (WP-32 adds a version check).

## Testing

- Unit tests for `layoutLanes` (overlaps, touching blocks, separate groups).
- Manual: drag on desktop and phone, undo, dark mode, 12- and 24-hour clocks.
