# Sprint 2 review: Ticket engine

**Goal:** tickets with history, notes and follow-ups, plus the logic that
finds open time and reads a one-line sentence.
**Result:** code complete. 7 of 7 stories, 22 of 22 points.
**Product owner acceptance:** waiting for Shreya.

> Recorded after the fact, like Sprint 1.

## What was done

| Story | Summary                                  | Points |
| ----- | ---------------------------------------- | ------ |
| WP-6  | Ticket create, read, update, delete      | 5      |
| WP-7  | Ticket history and reschedule tracking   | 3      |
| WP-8  | Notes on tickets                         | 2      |
| WP-9  | Follow-up tickets                        | 2      |
| WP-10 | Scheduling engine                        | 5      |
| WP-11 | Natural-language quick add               | 3      |
| WP-12 | Working hours settings                   | 2      |

## Demo notes

- `npm test`: 30 unit tests pass across ticket rules, request validation, slot finding and quick add.
- "Prep interview tomorrow 4pm 90m p1" parses to an urgent, 90-minute ticket at 4 PM tomorrow.

## What moved

- The Google Calendar server code (WP-21) was written alongside the scheduling
  engine because they share the busy-time model. Its screen work stays in Sprint 4,
  so WP-21 shows as In progress.
