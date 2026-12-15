# Daybook: project plan

Owner: Shreya (product owner) · Status: draft for review · Last updated: 2026-12-14

Read `business-case.md` first. This page says **how** we build Daybook:
the order of work, the tools, the architecture and how the team works.

## 1. Order of work

| Step         | What happens                                      | Output                        | Who approves               |
| ------------ | ------------------------------------------------- | ----------------------------- | -------------------------- |
| 1. Discovery | Why Daybook, who it is for                        | Business case                 | Shreya                     |
| 2. Planning  | Tools, architecture, process, epics               | This plan, epics list         | Shreya                     |
| 3. Backlog   | Break epics into stories with acceptance criteria | Jira backlog                  | Shreya                     |
| 4. Design    | Clickable screens for the sprint's stories        | Design page + design note     | Shreya                     |
| 5. Sprints   | Build in small steps: plan, build, review, retro  | Working app, one PR per story | Shreya accepts each sprint |
| 6. Launch    | Deploy, first release v1.0.0                      | Live app on Vercel            | Shreya                     |

We are now between steps 2 and 3. **Next:** Shreya reviews these three pages,
then we write the stories and plan Sprint 1.

What already exists: an early working prototype (sign-in, tickets, scheduling
rules) and clickable designs for the main screens. In Sprint 1 planning we
decide which parts to keep, as stories under the new epics, and review them
properly. Nothing is merged into the release without review.

## 2. Tools and why we use them

| Tool                                             | What it is for                                                                    | Status                                                                                                                     |
| ------------------------------------------------ | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Jira**                                         | Epics, stories, sprints, statuses (To Do, In Progress, In Review, Done)           | In use: project "Daybook" (key DB) on shreyasworkspace-41364903.atlassian.net, epics DB-4 to DB-12, stories DB-14 to DB-43 |
| **Confluence**                                   | All documents: business case, plan, designs, sprint reviews                       | In use: space "Daybook" (key DayBook1). The repo keeps the same docs as the source copy.                                   |
| **GitHub** (private repo `Shreya-Karka/DayBook`) | Code, one branch and pull request per story, code review                          | In use since 2026-12-14 (DB-44)                                                                                            |
| **GitHub Actions**                               | Runs lint, type checks and tests on every pull request                            | Comes with GitHub                                                                                                          |
| **Vercel**                                       | Hosts the app; a test env link for every pull request                             | Shreya to sign up with GitHub                                                                                              |
| **Postgres database** (Neon, free tier)          | Stores users, workspaces and tickets                                              | Shreya to sign up (Setup guide)                                                                                            |
| **Resend**                                       | Sends the one-time sign-in email                                                  | Shreya to sign up (Setup guide)                                                                                            |
| **Google Cloud console**                         | Google sign-in and the Calendar free/busy permission                              | Shreya to create an OAuth client                                                                                           |
| **Design pages** (clickable, made by Claude)     | Screen designs to approve before building                                         | In use                                                                                                                     |
| **Figma**                                        | Design home: file "Daybook" (https://www.figma.com/design/IViE6dQ2Jk5NGJK83SxXVL) | Shreya's seat is View only for now                                                                                         |
| **Slack**                                        | Optional: sprint updates and alerts                                               | Not needed for the first release                                                                                           |

## 3. Technology choices

| Part                | Choice                                              | Why                                                                               |
| ------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------- |
| App framework       | Next.js (React) with TypeScript                     | One codebase for pages and API; first-class on Vercel; types catch mistakes early |
| Database access     | Prisma                                              | Safe, typed queries and versioned database changes (migrations)                   |
| Sign-in             | Auth.js with Google                                 | Proven, no passwords to store, sessions can be revoked                            |
| Styling             | Tailwind CSS with our own design tokens             | Fast to build, consistent colours, light and dark themes                          |
| Data in the browser | SWR                                                 | Shows saved data instantly and refreshes in the background                        |
| Tests               | Vitest (logic), Playwright (clicks through the app) | Fast unit tests plus one real end-to-end check                                    |

## 4. Architecture

```
 Browser (laptop or phone)
   │  pages + API calls (HTTPS)
   ▼
 Next.js app on Vercel
   ├─ Pages: Landing, Sign in, Today, Board, Week/Day
   ├─ API routes ── check sign-in, check input
   │     ▼
   │  Services ── business rules (who may see what, scheduling)
   │     ▼
   │  Repositories ── the only code that talks to the database
   │     ▼
   ├─ Postgres database (Neon)
   └─ Google APIs: sign-in, Calendar free/busy (read only)
```

How one request flows, for example "move a ticket to Done":
browser → API route (are you signed in? is the input valid?) → ticket service
(do you belong to this workspace? record the change in history) → repository
(save) → database. The page updates at once and offers Undo.

**When things fail:**

| If…                             | Then…                                                                     |
| ------------------------------- | ------------------------------------------------------------------------- |
| Google Calendar is slow or down | The app still works; meetings just aren't shown, and a small note says so |
| The database is down            | Pages show a friendly error; nothing is half-saved                        |
| A save fails                    | The screen goes back to how it was and says it didn't save                |
| Traffic grows a lot             | Vercel adds capacity on its own; the database plan can be raised          |

## 5. Environments

Four hosted environments, each with its own Git branch, fixed link and
database (DB-184). Full table, links and steps: `docs/environments.md` and the
Confluence page "Environments".

| Environment | Branch                 | Used for                                    |
| ----------- | ---------------------- | ------------------------------------------- |
| Local       | A developer's computer | Building and testing                        |
| Dev         | `develop`              | Every finished story lands here first       |
| QA          | `qa`                   | Testing (manual test cases, nightly tests)  |
| Staging     | `staging`              | Last check of a release before it goes live |
| Production  | `main`                 | The real app                                |

A change moves Dev → QA → Staging → Production, one pull request at a time.
Each environment uses its own Neon database branch (`dev`, `qa`, `staging`,
`main`), so testing never touches real data. Pull request previews still get
their own link and use the Dev database. Before DB-184 there was one "test
env" (a preview per pull request on the Neon branch `test-env`); that branch
is now `dev`.

Until Google and email sign-in are set up, Dev, QA and Staging have a **Try the demo**
button on the sign-in screen (DB-46). It signs in as one shared demo person
with sample tickets. It needs `DEMO_SIGNIN=true` and only works on a Vercel
preview, so it can never appear in production. Each deploy runs the database
migrations first (`vercel-build`), so tables are always up to date.

Secrets (database password, Google keys) live only in Vercel settings and a
local `.env` file, never in the code.

## 6. How the team works

- **Roles:** Shreya is product owner (approves scope, accepts work). Claude builds, reviews and documents.
- **Workflow:** To Do → In Progress (branch `db-N-short-name`) → In Review (pull request) → Done (merged and accepted).
- **Definition of Ready:** a story has acceptance criteria, an estimate and, for screens, an approved design.
- **Definition of Done:** acceptance criteria met, tests pass, code reviewed, docs and changelog updated, works on phone and in dark mode, accepted by Shreya.
- **Ceremonies:** sprint planning, short written standups, sprint review (demo in the test env), retrospective.
- **Releases:** version numbers like 1.2.0, a `CHANGELOG.md` entry for each release.

## 7. Risks

| Risk                                                    | Plan                                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------------------- |
| GitHub repo, Vercel, database or Google setup not ready | List them as setup stories in Sprint 1, with simple steps for Shreya   |
| Too many features for the first release                 | Keep "Later" epics out until the first release is live                 |
| Google reviews apps that ask for calendar access        | Ask only for free/busy; keep the app in "testing" mode for first users |
| Work done but never reviewed                            | Nothing is Done until Shreya accepts it in the sprint review           |

## 8. Setting up each tool (Daybook home in every tool)

What exists now, and what Shreya needs to create because Claude can't from here.

| Tool       | Status                                                                                                                          | What to do                                                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Jira       | Done: "Daybook" space (key DB) on shreyasworkspace-41364903.atlassian.net, created 2026-12-14. Epics are DB-4 to DB-12.         | Nothing to do.                                                                                                                                                     |
| Confluence | Done: "Daybook" space (key DayBook1) with the business case, plan, epics and design pages                                       | Nothing to do.                                                                                                                                                     |
| Figma      | Design file "Daybook" created in Shreya's team: https://www.figma.com/design/IViE6dQ2Jk5NGJK83SxXVL                             | This is the design home. Shreya's Figma seat is View only, so she may need an Editor seat to change designs. Claude design pages stay as quick clickable previews. |
| GitHub     | Done: private repo Shreya-Karka/DayBook, code pushed 2026-12-14 (DB-44)                                                         | Nothing to do.                                                                                                                                                     |
| Vercel     | Done 2026-12-14: project "daybook" linked to the GitHub repo, production branch `main`; every pull request gets a test env link | Nothing to do. Google and Resend keys come later.                                                                                                                  |
| Neon       | Done 2026-12-14: project "daybook", database "daybook", branches `main` (prod) and `test-env` (test env)                        | Nothing to do.                                                                                                                                                     |

### Jira: create the Daybook project (done on 2026-12-14)

1. Open Jira, choose **Projects**, then **Create project**.
2. Pick **Scrum** under Software development.
3. Name it **Daybook**, and set the key to **DB**.
4. Tell Claude. Claude moves the 9 epics there and tidies the old copies.

### Confluence: switch it on (done on 2026-12-14)

1. Go to admin.atlassian.com, open your site, choose **Products**, then **Add product**.
2. Pick **Confluence**, the Free plan.
3. Tell Claude. Claude makes the "Daybook" space.

### GitHub: create the empty repo (done on 2026-12-14)

1. On github.com, press **+** at the top right, then **New repository**.
2. Name it **DayBook**, choose **Private**.
3. Leave every box unticked (no README, no .gitignore, no license), then **Create repository**.
4. Tell Claude. Claude pushes the code and opens the pull requests.

### Vercel: put the app online (after the code is on GitHub)

1. On vercel.com, sign up with GitHub.
2. Choose **Add New**, then **Project**, and import **DayBook**.
3. Add the values listed in `.env.example` (database links, Google sign-in keys, Resend key, secret). Full steps: Confluence "Setup guide".
4. Press **Deploy**.
