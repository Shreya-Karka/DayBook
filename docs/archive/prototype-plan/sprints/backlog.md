> **Replaced on 2026-12-14.** The product owner reset the order of work: business case, plan and
> epics come first (see `docs/overview/`). This backlog is kept for reference and will be
> re-planned into stories under the new epics in Sprint 1 planning.

# Daybook backlog

Daybook is built the way a product team works: the work is split into
**epics** (big themes) and **stories** (small pieces a user or engineer can
see working), and stories are grouped into **sprints**. A sprint here is not a
fixed two weeks. It is one small, working increment of the product, finished
and reviewed before the next one starts.

Every commit names its story key, for example `WP-6: add ticket service`, so
`git log --grep WP-6` shows everything that went into a story.

## How this maps to Jira

| This file    | Jira field                                   |
| ------------ | -------------------------------------------- |
| Epic (WP-E1) | Issue type: Epic                             |
| Story (WP-1) | Issue type: Story                            |
| Epic column  | Parent (epic link)                           |
| Sprint       | Sprint                                       |
| Status       | Status (To Do, In Progress, In Review, Done) |
| Priority     | Priority (Highest, High, Medium, Low)        |
| Points       | Story point estimate                         |

The same rows are in `backlog.csv`, which Jira's CSV importer accepts
(Issues > Import issues from CSV). Keys are reassigned by Jira on import, so
the `WP-` keys are kept in the Summary prefix to stay traceable to commits.

**Points** use the usual scale (1, 2, 3, 5, 8): relative effort and risk, not
hours. Anything above 8 gets split.

## Workflow

| Status      | Means                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------- |
| To Do       | Planned into a sprint, not started.                                                                              |
| In Progress | A branch `wp-N-short-name` is open and being worked on.                                                          |
| In Review   | A pull request is open with its description in `docs/sprints/prs/WP-N.md`, checks pass, and it waits for review. |
| Done        | Reviewed, merged into `main`, and accepted by the product owner (Shreya) in the sprint review.                   |

Roles: **Shreya is the product owner**: approves each sprint's scope before it
starts and accepts or sends back stories at the sprint review. Big features
get a short design doc in `docs/design/` before any code.

## Definition of Done

A story is Done only when all of these are true:

1. Every acceptance criterion is met and was checked by hand or by a test.
2. `npm run lint`, `npm run typecheck` and `npm test` pass; CI is green.
3. Logic (rules, parsing, scheduling) has unit tests.
4. Every API route validates input and only returns the signed-in user's data.
5. No secrets, keys or `.env` files are committed.
6. The pull request has a description: what, why, how to test, screenshots for UI.
7. Docs (README, architecture, structure) are updated if setup or behaviour changed.
8. The change is listed in `CHANGELOG.md`.
9. The product owner accepted it at the sprint review.

## Sprint overview

| Sprint | Goal (the increment you can see)                                     | Stories        | Points | Status                     |
| ------ | -------------------------------------------------------------------- | -------------- | ------ | -------------------------- |
| 1      | Foundation: sign in, workspaces, database, API rules                 | WP-1 to WP-5   | 19     | In review                  |
| 2      | Ticket engine: tickets, history, notes, follow-ups, scheduling logic | WP-6 to WP-12  | 22     | In review                  |
| 3      | Planner you can use: Today, board, week/day calendar, ticket panel   | WP-13 to WP-20 | 34     | Waiting for scope approval |
| 4      | Google Calendar: plan around real meetings                           | WP-21, WP-22   | 8      | To Do                      |
| 5      | Ready to ship: CI, smoke tests, docs, Vercel deploy                  | WP-23 to WP-27 | 13     | To Do                      |

Sprints 1 and 2 were built before this sprint process started. Their stories,
commits and reviews were recorded afterwards from the work that exists, and
their code was merged without a review. They sit **In Review** until the
product owner accepts them, or sends a story back with changes.

---

## Sprint 1: Foundation (In review)

**Epic WP-E1: Platform foundation.** Everything later stories stand on: a
typed project, a database, sign-in, and the rule that you only ever see your
own work.

### WP-1 Project scaffold and tooling

Priority: Highest · Points: 3 · Status: In Review
Set up Next.js with TypeScript in strict mode, ESLint, Prettier and Vitest, with npm scripts for each.

- [x] `npm run lint`, `npm run typecheck` and `npm test` run from a clean clone.
- [x] Strict TypeScript, including `noUncheckedIndexedAccess`.
- [x] `.env.example` lists every variable the app reads; `.env` is git-ignored.
- [x] Security headers set (no sniffing, no framing, referrer policy).

### WP-2 Database schema and migrations

Priority: Highest · Points: 5 · Status: In Review
PostgreSQL via Prisma: users, workspaces, members, tickets, notes, ticket events.

- [x] A first migration creates every table from empty.
- [x] Ticket numbers are unique per workspace (`WRK-12`).
- [x] Deleting a parent ticket keeps its follow-ups (link set to empty).
- [x] Indexes on the columns every list query filters by.

### WP-3 Google sign-in with revocable sessions

Priority: Highest · Points: 5 · Status: In Review
Auth.js with Google, sessions stored in the database so they can be revoked.

- [x] Signing in creates a user and a session row.
- [x] Every API route rejects requests with no session with 401.
- [x] Custom sign-in page at `/signin`.

### WP-4 Workspaces and access rules

Priority: Highest · Points: 3 · Status: In Review
Tickets live in workspaces; a user sees only workspaces they belong to.

- [x] New users get a "My work" workspace automatically.
- [x] Create a workspace with a short key derived from its name.
- [x] Another user's workspace or ticket answers 404, not 403, so its existence isn't revealed.

### WP-5 API conventions

Priority: High · Points: 3 · Status: In Review
One way to write a route: validate input, call the service, map errors to JSON.

- [x] Every route validates its body or query with a schema.
- [x] Errors come back as `{ error: { code, message, details } }` with the right status.
- [x] Unexpected errors log on the server and return a safe 500 message.
- [x] `/api/health` for uptime checks.

---

## Sprint 2: Ticket engine (In review)

**Epic WP-E2: Tickets and scheduling logic.** The work tracking itself, and
the pure logic that later finds you open time.

### WP-6 Ticket create, read, update, delete

Priority: Highest · Points: 5 · Status: In Review
Tickets with title, description, status, priority, time block and length.

- [x] Numbers are allocated safely when two tickets are created at once.
- [x] List endpoints: active work, and tickets scheduled in a date range.
- [x] Partial updates; an empty update is rejected.

### WP-7 Ticket history and reschedule tracking

Priority: High · Points: 3 · Status: In Review
Every meaningful change is recorded so a ticket tells its own story.

- [x] Status, priority, title, time and length changes create history events.
- [x] Moving an already scheduled ticket counts as a reschedule.
- [x] Finishing a ticket stamps when it was completed; reopening clears it.

### WP-8 Notes on tickets

Priority: High · Points: 2 · Status: In Review

- [x] Add a note to a ticket; notes list newest first with their author.

### WP-9 Follow-up tickets

Priority: High · Points: 2 · Status: In Review

- [x] Create a follow-up from a ticket; it links back and inherits priority.
- [x] A ticket shows how many of its follow-ups are done.

### WP-10 Scheduling engine

Priority: High · Points: 5 · Status: In Review
Pure functions that find open time inside working hours.

- [x] Finds free slots around busy time, snapped to 15 minutes.
- [x] Reports how booked each day is.
- [x] Auto-plans unscheduled tickets, most urgent first, without overlaps.
- [x] Unit tested, including days off and time zones.

### WP-11 Natural-language quick add

Priority: Medium · Points: 3 · Status: In Review

- [x] "Prep interview tomorrow 4pm 90m p1" becomes title, day, time, length and priority.
- [x] Words it doesn't recognise stay in the title; nothing typed is lost.

### WP-12 Working hours settings

Priority: Medium · Points: 2 · Status: In Review

- [x] Each user sets workday start, end, working days and time zone.
- [x] The workday must be at least 30 minutes; the time zone must be real.

---

## Sprint 3: Planner you can use (waiting for scope approval; some work started)

**Epic WP-E3: Planner experience.** The screens people actually live in.
Goal: open the app, see your day, add work in one line, and drag it where it
belongs.

### WP-13 Design system and themes

Priority: High · Points: 3 · Status: In Review

- [x] Colour, type and spacing tokens with light and dark themes.
- [x] Shared buttons, dialogs, toasts with Undo, icons and logo.
- [x] Motion respects the "reduce motion" setting.

### WP-14 Ticket panel with inline editing

Priority: Highest · Points: 5 · Status: In Progress

- [ ] Edit title, status, priority, time and length in place, with no Save button.
- [ ] Suggested open slots for the ticket, one tap to take one.
- [ ] Add notes (Enter saves), add follow-ups in one line, read the history.
- [ ] Delete asks once, inside the panel.

### WP-15 Board view

Priority: High · Points: 3 · Status: In Progress

- [ ] To do, In progress and Done columns, most urgent first.
- [ ] Drag a card between columns to change status, with Undo.
- [ ] Search and filter by priority; columns swipe on mobile.

### WP-16 Today home screen

Priority: Highest · Points: 5 · Status: In Progress

- [ ] Greeting, today's plan in time order with meetings shown as busy.
- [ ] One-tap Start and Done.
- [ ] "Needs a decision": overdue work, urgent work not planned, tickets moved 3 or more times.
- [ ] Week load bars with the most open day marked.
- [ ] Friendly first-run screen with example sentences.

### WP-17 Week and day calendar

Priority: Highest · Points: 8 · Status: To Do
Design doc: `docs/design/wp-17-calendar-view.md` (to approve before coding).

- [ ] Time grid with working hours shaded and a line for now.
- [ ] Drag tickets to a time, or back to the unscheduled tray, with Undo.
- [ ] Overlapping blocks sit side by side.
- [ ] "Plan unscheduled" fills open time in one step, undoable.

### WP-18 Quick add bar

Priority: High · Points: 2 · Status: In Progress

- [ ] Live chips show how the sentence was read before you press Enter.
- [ ] A day with no time goes into that day's first open slot.

### WP-19 Keyboard shortcuts and mobile navigation

Priority: Medium · Points: 3 · Status: To Do

- [ ] N adds work, 1 to 4 switch views, [ and ] move dates, ? lists shortcuts.
- [ ] Bottom navigation and a large add button on phones.

### WP-20 App shell and public pages

Priority: High · Points: 5 · Status: To Do

- [ ] Landing page, sign-in page, and redirect to the workspace after sign-in.
- [ ] Top bar with workspace switcher (and create), theme toggle, settings and sign out.
- [ ] Settings dialog for working hours and calendar connection.

---

## Sprint 4: Google Calendar (To Do)

**Epic WP-E4: Calendar awareness.** Suggestions should never land on top of
a meeting.

### WP-21 Read busy times from Google Calendar

Priority: High · Points: 5 · Status: In Progress
Server side was written in Sprint 2; connecting it to the screens is left.

- [x] Ask only for free/busy access (no event titles), and only when the user connects.
- [x] Refresh expired access; report "reconnect needed" if access was removed.
- [x] The app keeps working when Google is slow or down.
- [ ] Connect, reconnect and status shown in the top bar and settings.

### WP-22 Plan around meetings

Priority: High · Points: 3 · Status: To Do

- [ ] Busy blocks appear in Today, week and day views.
- [ ] Slot suggestions, quick add and auto-plan skip busy time.

---

## Sprint 5: Ready to ship (To Do)

**Epic WP-E5: Quality and delivery.**

### WP-23 Continuous integration

Priority: High · Points: 3 · Status: To Do

- [ ] GitHub Actions runs lint, type check, unit tests, migrations on a real Postgres, and a production build on every push and pull request.

### WP-24 End-to-end smoke test

Priority: Medium · Points: 2 · Status: To Do

- [ ] Playwright checks the landing page, sign-in page, the redirect when signed out, 401 from the API and the health check.

### WP-25 Documentation

Priority: High · Points: 5 · Status: To Do

- [ ] README: run locally, database setup, Google sign-in setup, deploy to Vercel.
- [ ] Architecture overview, a structure guide that traces one request end to end, and decision records.

### WP-26 Vercel deployment

Priority: High · Points: 2 · Status: To Do

- [ ] Migrations run on deploy; environment variables documented; production checklist.

### WP-27 Releases and preview deploys

Priority: Medium · Points: 1 · Status: To Do

- [ ] Every pull request gets a Vercel preview deploy linked from the PR.
- [ ] Version tags (v0.1.0, v0.2.0...) with release notes from `CHANGELOG.md`.

---

## Later (not planned into a sprint yet)

| Key   | Story                                                     | Points |
| ----- | --------------------------------------------------------- | ------ |
| WP-28 | Rate limiting on the API                                  | 3      |
| WP-29 | Content Security Policy                                   | 2      |
| WP-30 | Paging for long ticket lists                              | 3      |
| WP-31 | Invite teammates to a workspace                           | 5      |
| WP-32 | Stop two tabs from overwriting each other (version check) | 3      |
| WP-33 | Recurring tickets                                         | 5      |
| WP-34 | Write planned tickets back to Google Calendar             | 5      |
