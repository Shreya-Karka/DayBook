# Sprint 1 review: Foundation

**Goal:** a project that runs, a database, Google sign-in, workspaces, and one
consistent way to write API routes.
**Result:** code complete. 5 of 5 stories, 19 of 19 points.
**Product owner acceptance:** waiting for Shreya.

> Recorded after the fact: this sprint was built before the team switched to
> sprints. The stories and commits describe the code as it exists.

## What was done

| Story | Summary                                | Points |
| ----- | -------------------------------------- | ------ |
| WP-1  | Project scaffold and tooling           | 3      |
| WP-2  | Database schema and migrations         | 5      |
| WP-3  | Google sign-in with revocable sessions | 5      |
| WP-4  | Workspaces and access rules            | 3      |
| WP-5  | API conventions                        | 3      |

## Demo notes

- `npm run typecheck` and `npm run lint` pass on a clean clone.
- `npx prisma migrate deploy` against an empty Postgres 16 database creates every table.
- `GET /api/workspaces` without a session answers 401; `GET /api/health` answers `{"ok":true}`.

## Decisions made

- Next.js full stack on Vercel instead of a separate backend service (ADR 0001).
- Database sessions instead of JWTs, so a session can be revoked (ADR 0003).
- Someone else's workspace answers 404 rather than 403 (ADR 0004).
- Prisma 6 rather than 7: 7 changes how the client is generated and configured; upgrading is a follow-up.

## What moved

Nothing moved out of this sprint.
