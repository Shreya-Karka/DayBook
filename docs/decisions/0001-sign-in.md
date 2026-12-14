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

## Email links (DB-18)

- The link works **once** and stops working after **10 minutes**. Auth.js
  stores only a hash of the token, so a copy of the database can't be used
  to sign in.
- Email sign-in shows only when `AUTH_RESEND_KEY` is set. Without it the
  page offers Google alone, so a missing key never breaks sign-in.
- **Same address, same account.** Google confirms people own their address,
  so a Google sign-in may join an account first made with an email link
  (`allowDangerousEmailAccountLinking` on the Google provider). The other way
  round already works, because the email link proves the address too.
- If the email can't be sent, people see "We couldn't send the email just
  now" instead of a generic error, and Google still works.
- The "Check your email" page shows the address from a short-lived,
  http-only cookie (10 minutes), never from the page address, so it can't be
  used to show someone else's text.

Known limit: anyone can ask for a link to any address. Resend's own limits
cap this today; a per-address rate limit is planned with hosting (DB-43).

## Demo sign-in for the test env (DB-46)

- "Try the demo" signs in as one shared demo person (`demo@daybook.invalid`)
  with their own workspace and three sample tickets. It writes a normal
  database session (one day) and the same cookie Auth.js uses, so the rest of
  the app needs no special case.
- It is on only when `DEMO_SIGNIN=true` **and** `VERCEL_ENV=preview`. Vercel
  sets `VERCEL_ENV` itself, so the button can't appear in production even if
  the setting is copied there by mistake. Tests cover both.
- Every sign-in option is optional now: Google shows only with both Google
  keys, email only with a Resend key. The app builds and runs with none.

## Alternatives we did not pick

| Option                         | Why not                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| Email and password             | Must store and protect passwords; more support (resets)                                   |
| Clerk / Auth0 (hosted sign-in) | Monthly cost per user and user data held by a third party; fine later for teams if needed |
| JWT-only sessions              | Can't end a session from the server                                                       |
