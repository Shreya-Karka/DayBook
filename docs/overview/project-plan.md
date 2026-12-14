# Daybook: project plan

Owner: Shreya (product owner) · Status: draft for review · Last updated: 2026-12-14

Read `business-case.md` first. This page says **how** we build Daybook:
the order of work, the tools, the architecture and how the team works.

## 1. Order of work

| Step | What happens | Output | Who approves |
|---|---|---|---|
| 1. Discovery | Why Daybook, who it is for | Business case | Shreya |
| 2. Planning | Tools, architecture, process, epics | This plan, epics list | Shreya |
| 3. Backlog | Break epics into stories with acceptance criteria | Jira backlog | Shreya |
| 4. Design | Clickable screens for the sprint's stories | Design page + design note | Shreya |
| 5. Sprints | Build in small steps: plan, build, review, retro | Working app, one PR per story | Shreya accepts each sprint |
| 6. Launch | Deploy, first release v1.0.0 | Live app on Vercel | Shreya |

We are now between steps 2 and 3. **Next:** Shreya reviews these three pages,
then we write the stories and plan Sprint 1.

What already exists: an early working prototype (sign-in, tickets, scheduling
rules) and clickable designs for the main screens. In Sprint 1 planning we
decide which parts to keep, as stories under the new epics, and review them
properly. Nothing is merged into the release without review.

## 2. Tools and why we use them

| Tool | What it is for | Status |
|---|---|---|
| **Jira** | Epics, stories, sprints, statuses (To Do, In Progress, In Review, Done) | In use: project "My Software Team" (KAN), epics KAN-4 to KAN-12 |
| **Confluence** | All documents: business case, plan, designs, sprint reviews | Not switched on yet on the Atlassian site; docs live in the repo until it is |
| **GitHub** (private repo `work-planner`) | Code, one branch and pull request per story, code review | Shreya to create the empty repo |
| **GitHub Actions** | Runs lint, type checks and tests on every pull request | Comes with GitHub |
| **Vercel** | Hosts the app; a preview link for every pull request | Shreya to sign up with GitHub |
| **Postgres database** (Neon recommended, free tier) | Stores users, workspaces and tickets | To decide and sign up |
| **Google Cloud console** | Google sign-in and the Calendar free/busy permission | Shreya to create an OAuth client |
| **Design pages** (clickable, made by Claude) | Screen designs to approve before building | In use |
| **Figma** | Optional: can be used for designs if Shreya prefers | Can be connected; Claude can read Figma but not draw in it |
| **Slack** | Optional: sprint updates and alerts | Not needed for the first release |

## 3. Technology choices

| Part | Choice | Why |
|---|---|---|
| App framework | Next.js (React) with TypeScript | One codebase for pages and API; first-class on Vercel; types catch mistakes early |
| Database access | Prisma | Safe, typed queries and versioned database changes (migrations) |
| Sign-in | Auth.js with Google | Proven, no passwords to store, sessions can be revoked |
| Styling | Tailwind CSS with our own design tokens | Fast to build, consistent colours, light and dark themes |
| Data in the browser | SWR | Shows saved data instantly and refreshes in the background |
| Tests | Vitest (logic), Playwright (clicks through the app) | Fast unit tests plus one real end-to-end check |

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

| If… | Then… |
|---|---|
| Google Calendar is slow or down | The app still works; meetings just aren't shown, and a small note says so |
| The database is down | Pages show a friendly error; nothing is half-saved |
| A save fails | The screen goes back to how it was and says it didn't save |
| Traffic grows a lot | Vercel adds capacity on its own; the database plan can be raised |

## 5. Environments

| Environment | Where | Used for |
|---|---|---|
| Local | A developer's computer | Building and testing |
| Preview | Vercel, one per pull request | Shreya tries a story before it is merged |
| Production | Vercel, from the `main` branch | The real app |

Secrets (database password, Google keys) live only in Vercel settings and a
local `.env` file, never in the code.

## 6. How the team works

- **Roles:** Shreya is product owner (approves scope, accepts work). Claude builds, reviews and documents.
- **Workflow:** To Do → In Progress (branch `db-N-short-name`) → In Review (pull request) → Done (merged and accepted).
- **Definition of Ready:** a story has acceptance criteria, an estimate and, for screens, an approved design.
- **Definition of Done:** acceptance criteria met, tests pass, code reviewed, docs and changelog updated, works on phone and in dark mode, accepted by Shreya.
- **Ceremonies:** sprint planning, short written standups, sprint review (demo on the preview link), retrospective.
- **Releases:** version numbers like 1.2.0, a `CHANGELOG.md` entry for each release.

## 7. Risks

| Risk | Plan |
|---|---|
| GitHub repo, Vercel, database or Google setup not ready | List them as setup stories in Sprint 1, with simple steps for Shreya |
| Too many features for the first release | Keep "Later" epics out until the first release is live |
| Google reviews apps that ask for calendar access | Ask only for free/busy; keep the app in "testing" mode for first users |
| Work done but never reviewed | Nothing is Done until Shreya accepts it in the sprint review |
