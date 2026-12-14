# Daybook backlog

Daybook is built the way a product team works: the work is split into
**epics** (big themes) and **stories** (small pieces a user or engineer can
see working), and stories are grouped into **sprints**. A sprint here is not a
fixed two weeks. It is one small, working increment of the product, finished
and reviewed before the next one starts.

Every commit names its story key, for example `WP-6: add ticket service`, so
`git log --grep WP-6` shows everything that went into a story.

## How this maps to Jira

| This file       | Jira field           |
| --------------- | -------------------- |
| Epic (WP-E1)    | Issue type: Epic     |
| Story (WP-1)    | Issue type: Story    |
| Epic column     | Parent (epic link)   |
| Sprint          | Sprint               |
| Status          | Status (To Do, In Progress, Done) |
| Priority        | Priority (Highest, High, Medium, Low) |
| Points          | Story point estimate |

The same rows are in `backlog.csv`, which Jira's CSV importer accepts
(Issues > Import issues from CSV). Keys are reassigned by Jira on import, so
the `WP-` keys are kept in the Summary prefix to stay traceable to commits.

**Points** use the usual scale (1, 2, 3, 5, 8): relative effort and risk, not
hours. Anything above 8 gets split.

**Definition of done** for every story: code reviewed against the acceptance
criteria, lint and type check clean, unit tests for any logic, no secrets in
the repo, and the docs updated if behaviour or setup changed.

## Sprint overview

| Sprint | Goal (the increment you can see)                          | Stories       | Points | Status      |
| ------ | --------------------------------------------------------- | ------------- | ------ | ----------- |
| 1      | Foundation: sign in, workspaces, database, API rules      | WP-1 to WP-5  | 19     | Done        |
| 2      | Ticket engine: tickets, history, notes, follow-ups, scheduling logic | WP-6 to WP-12 | 22 | Done |
| 3      | Planner you can use: Today, board, week/day calendar, ticket panel | WP-13 to WP-20 | 34 | In progress |
| 4      | Google Calendar: plan around real meetings                | WP-21, WP-22  | 8      | To do       |
| 5      | Ready to ship: CI, smoke tests, docs, Vercel deploy       | WP-23 to WP-27 | 13    | To do       |

Sprints 1 and 2 were built before this sprint process started. Their stories,
commits and reviews were recorded afterwards from the work that exists, so the
history is honest about what each piece contains.

---

## Sprint 1: Foundation (Done)

**Epic WP-E1: Platform foundation.** Everything later stories stand on: a
typed project, a database, sign-in, and the rule that you only ever see your
own work.

### WP-1 Project scaffold and tooling
Priority: Highest · Points: 3 · Status: Done
Set up Next.js with TypeScript in strict mode, ESLint, Prettier and Vitest, with npm scripts for each.
- [x] `npm run lint`, `npm run typecheck` and `npm test` run from a clean clone.
- [x] Strict TypeScript, including `noUncheckedIndexedAccess`.
- [x] `.env.example` lists every variable the app reads; `.env` is git-ignored.
- [x] Security headers set (no sniffing, no framing, referrer policy).

### WP-2 Database schema and migrations
Priority: Highest · Points: 5 · Status: Done
PostgreSQL via Prisma: users, workspaces, members, tickets, notes, ticket events.
- [x] A first migration creates every table from empty.
- [x] Ticket numbers are unique per workspace (`WRK-12`).
- [x] Deleting a parent ticket keeps its follow-ups (link set to empty).
- [x] Indexes on the columns every list query filters by.

### WP-3 Google sign-in with revocable sessions
Priority: Highest · Points: 5 · Status: Done
Auth.js with Google, sessions stored in the database so they can be revoked.
- [x] Signing in creates a user and a session row.
- [x] Every API route rejects requests with no session with 401.
- [x] Custom sign-in page at `/signin`.

### WP-4 Workspaces and access rules
Priority: Highest · Points: 3 · Status: Done
Tickets live in workspaces; a user sees only workspaces they belong to.
- [x] New users get a "My work" workspace automatically.
- [x] Create a workspace with a short key derived from its name.
- [x] Another user's workspace or ticket answers 404, not 403, so its existence isn't revealed.

### WP-5 API conventions
Priority: High · Points: 3 · Status: Done
One way to write a route: validate input, call the service, map errors to JSON.
- [x] Every route validates its body or query with a schema.
- [x] Errors come back as `{ error: { code, message, details } }` with the right status.
- [x] Unexpected errors log on the server and return a safe 500 message.
- [x] `/api/health` for uptime checks.

---

## Sprint 2: Ticket engine (Done)

**Epic WP-E2: Tickets and scheduling logic.** The work tracking itself, and
the pure logic that later finds you open time.

### WP-6 Ticket create, read, update, delete
Priority: Highest · Points: 5 · Status: Done
Tickets with title, description, status, priority, time block and length.
- [x] Numbers are allocated safely when two tickets are created at once.
- [x] List endpoints: active work, and tickets scheduled in a date range.
- [x] Partial updates; an empty update is rejected.

### WP-7 Ticket history and reschedule tracking
Priority: High · Points: 3 · Status: Done
Every meaningful change is recorded so a ticket tells its own story.
- [x] Status, priority, title, time and length changes create history events.
- [x] Moving an already scheduled ticket counts as a reschedule.
- [x] Finishing a ticket stamps when it was completed; reopening clears it.

### WP-8 Notes on tickets
Priority: High · Points: 2 · Status: Done
- [x] Add a note to a ticket; notes list newest first with their author.

### WP-9 Follow-up tickets
Priority: High · Points: 2 · Status: Done
- [x] Create a follow-up from a ticket; it links back and inherits priority.
- [x] A ticket shows how many of its follow-ups are done.

### WP-10 Scheduling engine
Priority: High · Points: 5 · Status: Done
Pure functions that find open time inside working hours.
- [x] Finds free slots around busy time, snapped to 15 minutes.
- [x] Reports how booked each day is.
- [x] Auto-plans unscheduled tickets, most urgent first, without overlaps.
- [x] Unit tested, including days off and time zones.

### WP-11 Natural-language quick add
Priority: Medium · Points: 3 · Status: Done
- [x] "Prep interview tomorrow 4pm 90m p1" becomes title, day, time, length and priority.
- [x] Words it doesn't recognise stay in the title; nothing typed is lost.

### WP-12 Working hours settings
Priority: Medium · Points: 2 · Status: Done
- [x] Each user sets workday start, end, working days and time zone.
- [x] The workday must be at least 30 minutes; the time zone must be real.

---

## Sprint 3: Planner you can use (In progress)

**Epic WP-E3: Planner experience.** The screens people actually live in.
Goal: open the app, see your day, add work in one line, and drag it where it
belongs.

### WP-13 Design system and themes
Priority: High · Points: 3 · Status: Done
- [x] Colour, type and spacing tokens with light and dark themes.
- [x] Shared buttons, dialogs, toasts with Undo, icons and logo.
- [x] Motion respects the "reduce motion" setting.

### WP-14 Ticket panel with inline editing
Priority: Highest · Points: 5 · Status: In progress
- [ ] Edit title, status, priority, time and length in place, with no Save button.
- [ ] Suggested open slots for the ticket, one tap to take one.
- [ ] Add notes (Enter saves), add follow-ups in one line, read the history.
- [ ] Delete asks once, inside the panel.

### WP-15 Board view
Priority: High · Points: 3 · Status: In progress
- [ ] To do, In progress and Done columns, most urgent first.
- [ ] Drag a card between columns to change status, with Undo.
- [ ] Search and filter by priority; columns swipe on mobile.

### WP-16 Today home screen
Priority: Highest · Points: 5 · Status: In progress
- [ ] Greeting, today's plan in time order with meetings shown as busy.
- [ ] One-tap Start and Done.
- [ ] "Needs a decision": overdue work, urgent work not planned, tickets moved 3 or more times.
- [ ] Week load bars with the most open day marked.
- [ ] Friendly first-run screen with example sentences.

### WP-17 Week and day calendar
Priority: Highest · Points: 8 · Status: To do
- [ ] Time grid with working hours shaded and a line for now.
- [ ] Drag tickets to a time, or back to the unscheduled tray, with Undo.
- [ ] Overlapping blocks sit side by side.
- [ ] "Plan unscheduled" fills open time in one step, undoable.

### WP-18 Quick add bar
Priority: High · Points: 2 · Status: In progress
- [ ] Live chips show how the sentence was read before you press Enter.
- [ ] A day with no time goes into that day's first open slot.

### WP-19 Keyboard shortcuts and mobile navigation
Priority: Medium · Points: 3 · Status: To do
- [ ] N adds work, 1 to 4 switch views, [ and ] move dates, ? lists shortcuts.
- [ ] Bottom navigation and a large add button on phones.

### WP-20 App shell and public pages
Priority: High · Points: 5 · Status: To do
- [ ] Landing page, sign-in page, and redirect to the workspace after sign-in.
- [ ] Top bar with workspace switcher (and create), theme toggle, settings and sign out.
- [ ] Settings dialog for working hours and calendar connection.

---

## Sprint 4: Google Calendar (To do)

**Epic WP-E4: Calendar awareness.** Suggestions should never land on top of
a meeting.

### WP-21 Read busy times from Google Calendar
Priority: High · Points: 5 · Status: In progress
Server side was written in Sprint 2; connecting it to the screens is left.
- [x] Ask only for free/busy access (no event titles), and only when the user connects.
- [x] Refresh expired access; report "reconnect needed" if access was removed.
- [x] The app keeps working when Google is slow or down.
- [ ] Connect, reconnect and status shown in the top bar and settings.

### WP-22 Plan around meetings
Priority: High · Points: 3 · Status: To do
- [ ] Busy blocks appear in Today, week and day views.
- [ ] Slot suggestions, quick add and auto-plan skip busy time.

---

## Sprint 5: Ready to ship (To do)

**Epic WP-E5: Quality and delivery.**

### WP-23 Continuous integration
Priority: High · Points: 3 · Status: To do
- [ ] GitHub Actions runs lint, type check, unit tests, migrations on a real Postgres, and a production build on every push and pull request.

### WP-24 End-to-end smoke test
Priority: Medium · Points: 2 · Status: To do
- [ ] Playwright checks the landing page, sign-in page, the redirect when signed out, 401 from the API and the health check.

### WP-25 Documentation
Priority: High · Points: 5 · Status: To do
- [ ] README: run locally, database setup, Google sign-in setup, deploy to Vercel.
- [ ] Architecture overview, a structure guide that traces one request end to end, and decision records.

### WP-26 Vercel deployment
Priority: High · Points: 2 · Status: To do
- [ ] Migrations run on deploy; environment variables documented; production checklist.

### WP-27 Sprint reviews and release notes
Priority: Low · Points: 1 · Status: To do
- [ ] A review file per sprint and a changelog for the first release.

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
