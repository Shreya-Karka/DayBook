# Daybook

Daybook is a work planner that combines ticket tracking (urgency, status,
notes, follow-up tickets) with calendar-style time planning (Today, board,
week and day views, and open-time suggestions that avoid your meetings).

Built with Next.js, TypeScript, PostgreSQL (Prisma), Auth.js and Tailwind CSS.
Full setup and deployment guide: coming in WP-25.

## How the team works

- Work is planned in `docs/sprints/backlog.md` as epics and stories (WP-N),
  grouped into sprints. Each sprint ends with a review and a retrospective.
- Every story is built on a branch `wp-N-short-name` and merged through a pull
  request that follows `.github/pull_request_template.md`.
- Commits start with the story key: `WP-6: add ticket service`.
- Big features get a design doc in `docs/design/` first.
- **Preview deploys:** once the repository is connected to Vercel, every pull
  request gets its own preview URL (Vercel posts it on the pull request), so a
  reviewer can click through the change before it is merged. `main` deploys
  to production.
- Changes are listed in `CHANGELOG.md`; releases are tagged `v0.x.y`.
