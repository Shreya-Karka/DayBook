# Environments (DB-184)

DayBook runs in four hosted environments, the way most companies do. Each one
has its own fixed link, its own Git branch and its own database, so a change is
tried, checked and rehearsed before real people see it.

| Environment | Git branch | Link                                                             | Database (Neon branch) | Used for                                                         |
| ----------- | ---------- | ---------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------- |
| Dev         | `develop`  | https://daybook-git-develop-shreyas-projects-4f4275e2.vercel.app | `dev`                  | Every finished story lands here first                            |
| QA          | `qa`       | https://daybook-git-qa-shreyas-projects-4f4275e2.vercel.app      | `qa`                   | Testing: manual test cases and the nightly browser tests         |
| Staging     | `staging`  | https://daybook-git-staging-shreyas-projects-4f4275e2.vercel.app | `staging`              | Last check of a release, set up as close to production as we can |
| Prod        | `main`     | https://daybook-tau-beryl.vercel.app                             | `main`                 | Real users                                                       |

Pull request previews still work: every pull request gets its own link too,
and it uses the Dev database.

Local development on a laptop (`npm run dev`) uses whatever database `.env`
points to, normally a Neon branch of your own or a local Postgres.

## How a change moves

```
feature branch ──PR──▶ develop ──PR──▶ qa ──PR──▶ staging ──PR──▶ main
  (db-N-name)            Dev            QA         Staging          Prod
```

1. **Build:** a story is built on `db-N-short-name`, branched from `develop`.
2. **Dev:** a pull request into `develop`. The checks must pass. After the
   merge, the Dev link updates in a minute or two.
3. **QA:** promote Dev to QA with a pull request from `develop` into `qa`:
   [open it](https://github.com/Shreya-Karka/DayBook/compare/qa...develop).
   Testers run the test cases on the QA link.
4. **Staging:** promote QA to Staging with a pull request from `qa` into
   `staging`: [open it](https://github.com/Shreya-Karka/DayBook/compare/staging...qa).
   A last look at the release, the way it will run in production.
5. **Prod:** promote Staging to production with a pull request from `staging`
   into `main`: [open it](https://github.com/Shreya-Karka/DayBook/compare/main...staging).
   `main` is protected: it only takes pull requests whose checks pass.

Each promotion is a pull request, so the checks run every time and there is a
record of what went out and when. A bug fix found in QA or Staging goes
through the same path, starting again at Dev.

## Where the settings live

- **Vercel** (project `daybook`): production branch `main`. Every other branch
  is a preview. Environment variables:
  - `DATABASE_URL` and `DIRECT_URL`: the Preview value points to the Neon `dev`
    branch; the `qa` and `staging` Git branches each have their own value
    pointing to their own Neon branch. Production points to Neon `main`.
  - `AUTH_SECRET`: one for Production, one for all previews.
  - `DEMO_SIGNIN=true` for Preview only, so the **Try the demo** button shows
    on Dev, QA and Staging but never in production.
- **Neon** (project `daybook`): branches `main`, `dev`, `qa`, `staging`. `qa`
  and `staging` were made on 15 December 2026 from test data, never from
  production, so no real person's data is in a test database. Each deploy runs
  the database migrations first (`npm run vercel-build`), so every database is
  always up to date with its branch.
- **GitHub Actions:** the checks run on pull requests to every branch and on
  pushes to all four. The nightly browser tests also run against the QA link
  when the repository variable `QA_URL` is set.

## Deploys and the health check (DB-41)

- **Preview links:** Vercel builds every pull request and posts its link on
  the pull request. Each Git branch also keeps one fixed link.
- **Safe database changes:** `npm run vercel-build` runs
  `prisma migrate deploy` before `next build`. It only applies migrations that
  are already committed, in order, and never resets data. If a migration
  fails, the build fails and the old deployment keeps serving people. CI also
  checks that `schema.prisma` and the migrations agree, so a schema change
  without its migration can't be merged.
- **Health check:** `GET /api/health` on any environment answers
  `{ ok, app, database, version, environment, commit }`. It runs `SELECT 1`
  with a 3-second limit. 200 means the app and the database are up; 503 means
  the database didn't answer. It never shows connection details. Point an
  uptime monitor at the production link plus `/api/health`.

## Why it is set up this way

- **One environment per stage** means a half-finished change in Dev can never
  break someone testing in QA, and nothing reaches real users without passing
  QA and Staging.
- **Separate databases** keep test data away from real data, and let each
  stage try database changes before production gets them.
- **Free:** Vercel's Hobby plan gives every branch a fixed link, and Neon's free
  plan allows these four database branches. Nothing here costs money.

## Limits to know

- On Vercel's free plan, Dev, QA and Staging are "previews": Vercel asks
  visitors to log in to Vercel before opening them, unless that protection is
  turned off in Vercel's **Deployment Protection** settings.
- Google and email sign-in are set up (DB-22), but Staging still shows the
  demo sign-in. To make Staging match production, set `DEMO_SIGNIN` to
  `false` for the `staging` Git branch in Vercel.
- The QA browser tests need `QA_URL`. If Vercel's Deployment Protection is on
  for previews, they also need the repository secret
  `VERCEL_AUTOMATION_BYPASS_SECRET`, or the QA job stops at Vercel's login.
