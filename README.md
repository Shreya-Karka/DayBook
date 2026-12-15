# Daybook

Daybook is a work planner that puts ticket tracking (urgency, status, notes,
follow-up tickets) and time planning (Today, board, week and day views, and
suggested free time that avoids your meetings) in one place.

Built with Next.js, TypeScript, PostgreSQL (Prisma), Auth.js and Tailwind CSS.

**Version 1.1.1** fixes planning a time on a ticket and dragging tickets on a phone. Version 1.1.0 added repeating tickets, checklists and a weekly review. What changed is in `CHANGELOG.md`.

## Who it is for

People whose work comes as tickets but lives on a calendar: developers,
designers, analysts and team leads who track work in a tool like Jira and
then have to find time for it between meetings. Daybook keeps both in one
place, so the question "what should I do now, and when will the rest fit?"
has one answer.

## What it does

- **Tickets:** add work in one line (`Prep interview tomorrow 4pm 90m p1`),
  with urgency, status, due date, estimate, notes, history and follow-ups.
- **Today:** what's planned now and next, your meetings, what needs a time and
  what needs a decision.
- **Board:** To do, Doing and Done columns; drag a card or use the arrow keys.
- **Calendar:** week and day views; drag work onto a time, or change its length.
- **Planning:** the best free times for a ticket, and **Plan it for me**, which
  places all unplanned work into the next 7 days around your working hours,
  lunch and meetings.
- **Google Calendar:** connect it in Settings for read-only busy times. Daybook
  never sees what the meetings are.
- **Warnings:** overdue work, urgent work with no time, days planned past your
  working hours and work that clashes with a meeting.
- **For everyone:** English and Spanish, your region's dates and clock,
  keyboard shortcuts, phone layout and screen reader support.
- **Health check:** `GET /api/health` says whether the app and the database
  are up.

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

## Browser tests on every pull request, and nightly

On every pull request, and every night at 2 AM Chicago time (3 AM in summer),
GitHub Actions runs every test on a fresh build: unit tests, integration tests on a throwaway database,
and the Playwright browser tests in `e2e/`. See
`.github/workflows/nightly.yml`. You can also start it by hand: **Actions >
Nightly tests > Run workflow**.

- **A failed run** shows a red cross on the Actions tab, and GitHub emails the
  person who last changed the schedule.
- **Reports:** open the run, scroll to **Artifacts**, download
  `playwright-report-local`, unzip it and open `playwright-report/index.html`.
  A failed test also has a trace in `test-results/`; open it at
  [trace.playwright.dev](https://trace.playwright.dev).
- **QA:** to also test the QA environment each night, save its address as the
  repository variable `QA_URL` (see `docs/environments.md`). If Vercel asks
  visitors to log in to previews, also save Vercel's "Protection Bypass for
  Automation" value as the repository secret `VERCEL_AUTOMATION_BYPASS_SECRET`.
  Until then that job is skipped.
- **Other browsers and phones (DB-258):** the same run repeats every browser
  test in Firefox, Safari's engine (WebKit), on an iPhone and on an Android
  phone. Locally: `E2E_ALL_BROWSERS=true npm run test:e2e`.
- **Each environment (DB-258):** smoke, security-header and speed checks run
  against Dev, QA and Staging. They read pages and change nothing.

## Run browser tests in your editor

The browser tests are plain Playwright tests, so any editor can run them. You
need the app built once (`npm run build`) and the browser installed once
(`npx playwright install chromium`).

- **VS Code (recommended):** install the official **Playwright Test for VS Code**
  extension from Microsoft. VS Code suggests it when you open this folder. Open
  the **Testing** panel (flask icon): each test has a play button, and you can
  tick **Show browser** to watch it or **Pick locator** to find selectors.
- **IntelliJ IDEA Ultimate or WebStorm:** Playwright support is built in. Open a
  file in `e2e/` and press the green arrow next to a test. Right-click for
  **Debug**. The free Community edition of IntelliJ has no Playwright support,
  so use VS Code or the command line there.
- **Command line:** `npm run test:e2e` runs them all. Add `-- --ui` for
  Playwright's own window, `-- --headed` to see the browser, or
  `-- e2e/public-pages.spec.ts` for one file.

The demo tests need demo sign-in. Run them with
`DEMO_SIGNIN=true VERCEL_ENV=preview E2E_DEMO=true npm run test:e2e` and a local
database (see "Run it on your computer"). To test a deployed site instead, set
`E2E_BASE_URL` to its address. After a run, `npx playwright show-report` opens
the report, and `npx playwright show-trace <trace.zip>` replays a failure.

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
- There are four environments, each with its own branch, link and database:
  Dev (`develop`), QA (`qa`), Staging (`staging`) and Prod (`main`). See
  `docs/environments.md` for the links and how a change moves from one to the
  next.
- Each story is built on a branch `db-N-short-name` from `develop` and merged
  into `develop` through a pull request that follows
  `.github/pull_request_template.md`.
- Commits start with the ticket key: `DB-17: add Google sign-in`.
- GitHub Actions (`.github/workflows/ci.yml`) runs the checks on every pull
  request: migrations on an empty database, formatting, type check, lint, unit
  tests and a production build. A red check blocks the merge. Every pull request also gets
  its own preview link (with the Dev database); `develop`, `qa` and `staging`
  deploy to Dev, QA and Staging, and `main` deploys to production.
- Changes are listed in `CHANGELOG.md`; releases are tagged `vX.Y.Z`.
