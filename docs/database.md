# Database design

Jira: DB-15 · Confluence: "Database design" (space DayBook1)

Daybook stores everything in one PostgreSQL database (Neon in production).
The tables are defined in `prisma/schema.prisma`, and every change to them is a
numbered migration in `prisma/migrations/`. One command builds the whole
database on an empty server:

```bash
npm run db:deploy   # production and CI: apply every migration in order
npm run db:migrate  # local development: apply, and create a new migration if the schema changed
```

## Tables

| Table               | What it holds                                                         | Notes                                                                   |
| ------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `User`              | One row per person; also their working hours, work days and time zone | Settings live here because each person has exactly one set              |
| `Account`           | A sign-in method linked to a user (Google today)                      | Shape fixed by Auth.js; holds Google tokens for calendar access later   |
| `Session`           | A signed-in browser                                                   | Deleting the row signs that browser out immediately                     |
| `VerificationToken` | One-time email sign-in links                                          | Stored hashed by Auth.js; removed when used or expired                  |
| `Workspace`         | A group of tickets, such as "Work" or "Personal"                      | `key` gives ticket ids like WRK-12                                      |
| `WorkspaceMember`   | Who may use a workspace, and their role                               | Every permission check goes through this table                          |
| `Ticket`            | One piece of work: title, status, urgency, planned time, length       | Always belongs to a workspace                                           |
| `Note`              | Notes added to a ticket over time                                     | Newest first; only the author edits or deletes; `editedAt` when changed |
| `TicketEvent`       | History: who changed what and when                                    | Append-only; powers "moved 3 times"                                     |

## Why it is shaped this way

- **Every ticket belongs to a workspace, and access goes through
  `WorkspaceMember`.** A query for tickets always joins through the member
  table with the signed-in user's id, so one person can never read another
  person's data by guessing an id. It also means teams (epic DB-10) can be added
  later without changing how permissions are checked.
- **Ticket numbers per workspace** (`WRK-12`) are easier to say out loud than
  database ids. `nextNumber` is incremented in the same transaction as the
  insert, so two tickets created at once never get the same number.
- **Times are stored in UTC** and converted to the person's time zone on screen.
  This avoids bugs when daylight saving changes or when someone travels.
- **History is append-only.** Rows in `TicketEvent` are never edited, so the
  record of what happened can be trusted.
- **Sessions live in the database, not in a cookie-only token**, so signing out
  or removing a session takes effect everywhere at once.

## Due dates and deleting (DB-23)

- `Ticket.dueDate` is a plain calendar day (`DATE`, no time or time zone), because
  "due Friday" means the same Friday wherever you are.
- Deleting a ticket sets `Ticket.deletedAt` instead of removing the row, so Undo
  can bring it back. Every read skips rows with `deletedAt` set. Rows deleted more
  than a day ago are removed for good the next time anyone in the workspace deletes a ticket.

## The moved count (DB-24)

`Ticket.rescheduleCount` goes up by one only when planned work is pushed to a
**later day**, judged in the person's own time zone (`User.timeZone`). Moving it
to another time on the same day, or to an earlier day, is still written to
`TicketEvent` as `RESCHEDULED`, but is not counted, because that is planning,
not putting work off.

## Follow-ups (DB-26)

A follow-up is an ordinary ticket with `parentId` set to the ticket it came
from, always in the same workspace. `POST /api/tickets/:id/follow-ups` makes
one; it copies the parent's urgency unless another is given. A deleted parent
or follow-up is hidden from both sides, like every other deleted ticket.

## Indexes

- `Ticket (workspaceId, status)`: the board view.
- `Ticket (workspaceId, scheduledStart)`: the calendar and Today views.
- `Ticket (parentId)`: follow-up tickets.
- `Ticket (workspaceId, dueDate)`: sorting and finding tickets by due date.
- `Note (ticketId, createdAt)` and `TicketEvent (ticketId, createdAt)`: the
  ticket panel.
- `WorkspaceMember (userId)`: "which workspaces can I see".

## Known limits (to revisit)

- Deleting a person who wrote notes or tickets is blocked by the database, on
  purpose, until "delete my account" is designed (it must decide what happens
  to shared work).
- Settings are columns on `User`. If settings grow a lot, they move to their
  own table.

## Keeping people's data apart (DB-19)

- Every read and write of a workspace or ticket checks membership first
  (`assertMember`, or a query filtered by `members: { some: { userId } }`).
- Someone else's workspace or ticket answers **404, not 403**, so nobody can
  even learn that it exists.
- Workspace keys (like `WRK`) only need to be unique **per person**. If a
  made-up key is taken, a letter is added (`WRK` → `WRKA`); a key the person
  typed that they already use is refused with 409.
- One person can own up to 20 workspaces.
- The first workspace ("My work") is created under a per-person database
  lock (`pg_advisory_xact_lock`), so the sign-up event and the first page
  load at the same moment can't create two.
- `test/integration/workspaces.int.test.ts` proves all of this against a real
  Postgres, locally with `npm run test:int` and in CI on every change.

## Working hours and time zone (DB-28)

Settings belong to the person (`User`), not the workspace, so they apply in every workspace.

| Column                             | Meaning                                                                                                                                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workdayStartMin`, `workdayEndMin` | Minutes after local midnight. New people get 540 to 1020 (9 to 5). The day must be at least 30 minutes long.                                                                                                           |
| `workDays`                         | 0 = Sunday ... 6 = Saturday, stored in order. At least one day.                                                                                                                                                        |
| `lunchStartMin`, `lunchEndMin`     | Optional lunch break. Both set or both empty, at least 15 minutes, inside the workday.                                                                                                                                 |
| `timeZone`                         | IANA name, for example `America/Chicago`.                                                                                                                                                                              |
| `timeZoneSetByUser`                | False until the person picks a zone in Settings. Until then the app sends the browser's zone as `detectedTimeZone` and the server uses it. Once true, the browser's zone is ignored, so a trip doesn't move their day. |

The same checks (`checkWorkingHours` in `settings.rules.ts`) run in the form and on the server.
