# 0002: How Daybook picks free times

Status: accepted (2026-12-14) · Jira: DB-30

## Context

Daybook suggests when to do a piece of work. The answer has to be easy to
trust: a person should be able to guess why a time was offered. It also has
to work on a server that runs in UTC for people who live anywhere.

## Decision

The rules live in one pure function, `suggestSlots` in
`src/features/scheduling/suggest.ts`. The service gathers what is busy and
calls it; nothing else decides.

1. Only working days and hours, never the lunch break, never the past, and
   never on top of planned tickets or calendar meetings.
2. If the ticket has a due date and there is room on or before it, nothing
   after the due date is offered. If there is no room, the earliest times
   after it are offered and marked as late.
3. Each day gets a score: days from today, plus 3 times how full it already
   is (0 empty, 1 full). Lower wins, so a nearly full Monday ranks after an
   empty Wednesday but before a quiet day a week away.
4. Suggestions are spread: one per day before any day gets a second.
5. Everything is worked out in the person's own time zone with `Intl`
   (`src/lib/zoned-time.ts`), so daylight saving is handled by the platform.

"Busy" means tickets the person created that have a time and aren't done or
deleted, plus calendar meetings when the calendar is connected. Tickets have
no owner yet; when they do, "their own" should follow the owner.

## Plan it for me (DB-31)

The planner reuses the same rules. `buildPlan` in
`src/features/scheduling/plan.ts` takes the unplanned work most urgent
first, then soonest due, then oldest, asks `suggestSlots` for the single
best time in the next 7 days, and treats each placed ticket as busy for the
next one. The preview is saved only when the person accepts it, in one
transaction. Saving skips any ticket that changed since the preview, and
Undo clears only tickets still at the time the plan gave them, so neither
can overwrite newer work.

## Options we didn't take

- **A smarter optimiser** (weighting focus time, energy, deadlines): better
  answers sometimes, but hard to explain and to test. The greedy rules can
  grow later behind the same function.
- **Working it out in the browser**: the browser doesn't have the calendar
  tokens, and the planner (DB-31) needs the same rules on the server.

## Consequences

- Rule changes are one function and its tests.
- A calendar problem never blocks suggestions; the answer says whether
  meetings were included.
