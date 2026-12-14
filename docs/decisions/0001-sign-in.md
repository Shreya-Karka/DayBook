# 0001: How people sign in

Status: accepted (2026-12-14) · Jira: DB-17, DB-18

## Decision

- People sign in with **Google** or with a **one-time email link** (sent with
  Resend). Daybook never stores passwords.
- We use **Auth.js** (next-auth v5) with the Prisma adapter.
- Sessions are stored **in the database**, not only in a signed cookie (JWT).
- Signed-out visitors to `/app` pages are sent to `/signin?next=<where they were>`
  and brought back after signing in. Only `/app...` paths are accepted as
  `next`, so the sign-in page can't be used to redirect people to other sites.

## Why

- **No passwords** removes the riskiest data we could hold: no leaks to
  reuse, no reset flow to attack, nothing to hash correctly.
- **Google first** because most of our users already live in Google Calendar,
  and later (DB-39) we ask Google for calendar access anyway.
- **Email link as well** for people whose company blocks Google sign-in or who
  use another email provider.
- **Database sessions** can be ended from the server: signing out deletes the
  row, so a stolen cookie stops working at once. With JWT-only sessions a
  cookie stays valid until it expires. The cost is one small database read
  per request, which is fine at our size.

## How the check works

1. `src/middleware.ts` runs first, at the edge. It cannot reach the database,
   so it only checks that a session cookie exists, and otherwise redirects
   to sign in.
2. `src/app/app/layout.tsx` checks the session against the database. This is
   the real gate.
3. Every API route calls `requireUserId()` and every query is scoped to that
   user through workspace membership.

## Alternatives we did not pick

| Option                         | Why not                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| Email and password             | Must store and protect passwords; more support (resets)                                   |
| Clerk / Auth0 (hosted sign-in) | Monthly cost per user and user data held by a third party; fine later for teams if needed |
| JWT-only sessions              | Can't end a session from the server                                                       |
