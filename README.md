# Daybook

Daybook is a work planner that puts ticket tracking (urgency, status, notes,
follow-up tickets) and time planning (Today, board, week and day views, and
suggested free time that avoids your meetings) in one place.

Built with Next.js, TypeScript, PostgreSQL (Prisma), Auth.js and Tailwind CSS.

## Run it on your computer

You need Node 22 (see `.nvmrc`) and a PostgreSQL database (a free Neon
database works).

```bash
npm install                 # install packages (also generates the Prisma client)
cp .env.example .env        # then fill in the values; each one says where to get it
npm run db:migrate          # create the tables in your database
npm run dev                 # open http://localhost:3000
```

The step-by-step guide for every account and key is the Confluence page
"Setup guide" in the Daybook space.

## Everyday commands

| Command              | What it does                                                              |
| -------------------- | ------------------------------------------------------------------------- |
| `npm run dev`        | Start the app with live reload                                            |
| `npm run check`      | Type check, lint and unit tests in one go (run before every pull request) |
| `npm run typecheck`  | TypeScript only                                                           |
| `npm run lint`       | ESLint only                                                               |
| `npm test`           | Unit tests (Vitest)                                                       |
| `npm run test:int`   | Integration tests on a real database (needs `DATABASE_URL`)               |
| `npm run test:e2e`   | Browser tests (Playwright); build first with `npm run build`              |
| `npm run build`      | Production build                                                          |
| `npm run db:migrate` | Apply database changes locally                                            |
| `npm run db:studio`  | Browse the database                                                       |

## Nightly tests

Every night at 2 AM Chicago time (3 AM in summer), GitHub Actions runs every
test on a fresh build: unit tests, integration tests on a throwaway database,
and the Playwright browser tests in `e2e/`. See
`.github/workflows/nightly.yml`. You can also start it by hand: **Actions >
Nightly tests > Run workflow**.

- **A failed run** shows a red cross on the Actions tab, and GitHub emails the
  person who last changed the schedule.
- **Reports:** open the run, scroll to **Artifacts**, download
  `playwright-report-local`, unzip it and open `playwright-report/index.html`.
  A failed test also has a trace in `test-results/`; open it at
  [trace.playwright.dev](https://trace.playwright.dev).
- **Test env:** to also test the test env each night, save its address as the
  repository variable `TEST_ENV_URL`. If Vercel asks visitors to log in to
  previews, also save Vercel's "Protection Bypass for Automation" value as the
  repository secret `VERCEL_AUTOMATION_BYPASS_SECRET`. Until then that job is
  skipped.

## How the code is organised

```
prisma/                  database tables and migrations
src/app/                 pages, and API routes under src/app/api
src/features/<feature>/  one folder per feature:
    *.schemas.ts           input checks (zod)
    *.service.ts           business steps (who may do what, what happens)
    *.repository.ts        database queries, always scoped to the signed-in user
    *.rules.ts             pure logic with unit tests
src/server/              sign-in, database client, shared API route helpers
src/components/ui/       shared buttons, dialogs and other building blocks
docs/                    business case, plan, epics and decisions
```

A request flows route → service → repository. Routes stay thin; services hold
the rules; repositories are the only place that talks to the database.

## How the team works

- Work lives in Jira, project **DB** (Daybook). Documents live in Confluence,
  space **DayBook1**. Designs live in the Figma file "Daybook".
- Each story is built on a branch `db-N-short-name` and merged through a pull
  request that follows `.github/pull_request_template.md`.
- Commits start with the ticket key: `DB-17: add Google sign-in`.
- GitHub Actions (`.github/workflows/ci.yml`) runs the checks on every pull
  request: migrations on an empty database, formatting, type check, lint, unit
  tests and a production build. A red check blocks the merge. Every pull request also gets
  its own link in the **test env** (Vercel preview, with its own test data);
  `main` deploys to production.
- Changes are listed in `CHANGELOG.md`; releases are tagged `vX.Y.Z`.
