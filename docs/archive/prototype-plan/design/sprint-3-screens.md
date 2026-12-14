# Sprint 3 screen designs (WP-13 to WP-20)

Status: **Approved by the product owner (Shreya) on 2026-12-14**
Clickable designs: https://claude.ai/artifact/AXh6cYfT87jUMwdavz7bxo (private to the owner)

## Why a design first

Sprint 3 is the first sprint the user sees. Changing a picture is cheap; changing built
screens is not. So we agree on the screens before writing the UI code (Definition of Ready).

## Screens

| Screen                | Story               | What it is for                                                                                                   |
| --------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Today (home)          | WP-16, WP-18, WP-20 | Greeting, quick add, today's plan in time order next to meetings, "Needs a decision", week load                  |
| Board                 | WP-15               | To do / In progress / Done columns, search, priority filter, move cards                                          |
| Week and day calendar | WP-17               | Time grid 8 AM to 6 PM, meetings shown as busy, tickets as blocks, "Not scheduled" tray with "Plan these for me" |
| Ticket panel          | WP-14               | Side panel: status, priority, when and how long, suggested times, notes, follow-ups, history                     |
| Today on a phone      | WP-20               | Same Today list, big tap targets (44px+), bottom nav, one large add button                                       |

## Design choices

- **Colors:** deep green #00463c (top bar, trust, calm), lime #b6e04a (one action colour), canvas #f3f5f1.
  Priority: urgent coral, high amber, medium teal, low grey. Pill text colours pass WCAG AA contrast.
- **Type:** Inter for text, Inter Tight for headings.
- **Layout:** cards with soft borders, not table rows, so it never feels like a spreadsheet.
- **Meetings** are a hatched pattern, so "busy" reads at a glance without looking like work.
- **Moved 3+ times** surfaces a ticket in "Needs a decision" instead of letting it slide silently.
- **Undo, not confirm:** most actions happen at once with an Undo toast; only delete asks twice.

## Options considered

1. Copy a known tool's look: rejected, the product needs its own identity.
2. Plain component-library defaults: fast, but looks generic and spreadsheet-like.
3. **Own small design system (chosen):** a few tokens shared by every screen, easy to keep consistent.

## Open questions for the product owner

- Green and lime brand: keep or change?
- Is anything missing on the Today screen?
