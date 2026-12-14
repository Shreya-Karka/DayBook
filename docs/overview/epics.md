# Daybook: epics

Owner: Shreya (product owner) · Status: agreed · Last updated: 2026-12-14

An **epic** is one big piece of value. Each one breaks into stories later, in
sprint planning. These epics come from the business case
(`docs/overview/business-case.md`); each says which goal it serves.

Jira: the epics are in the Daybook project (key DB) on Shreya's Atlassian site
(https://shreyasworkspace-41364903.atlassian.net), as DB-4 to DB-12. Each story
names its epic as its parent. Confluence: space DayBook1, page "Epics".

## First release (6 epics)

| Jira | Epic                  | Goal in one line                                                                               | Serves                    |
| ---- | --------------------- | ---------------------------------------------------------------------------------------------- | ------------------------- |
| DB-4 | Accounts and security | Sign in with Google or an email link, separate workspaces, and nobody sees anyone else's data  | Safe to use               |
| DB-5 | Work tracking         | Tickets with urgency, status, notes, follow-ups and a full history                             | One place for work        |
| DB-6 | Time planning         | Suggest good times, plan unplaced work in one step, track how often work is moved              | Work gets a time          |
| DB-7 | Planner screens       | Today, Board, Week and Day views, the ticket panel and one-line quick add, on laptop and phone | Pleasant, quick to update |
| DB-8 | Google Calendar       | Read busy times so plans never land on a meeting                                               | Plans fit real days       |
| DB-9 | Quality and launch    | Tests, automatic checks, docs, deployment to Vercel and releases                               | Anyone can run it         |

## Later (3 epics, not planned yet)

| Jira  | Epic       | Goal in one line                                      |
| ----- | ---------- | ----------------------------------------------------- |
| DB-10 | Teams      | Invite people to a workspace and see the team's load  |
| DB-11 | Phone apps | iOS and Android apps with notifications               |
| DB-12 | Insights   | A weekly look back: where time went, what kept moving |

## Changes from the earlier draft

The earlier backlog had 5 epics (WP-E1 to WP-E5). After writing the business case:

- "Tickets and scheduling logic" is split into **Work tracking** and **Time planning**, because they are two different promises to the user.
- Teams, Phone apps and Insights are new **later** epics, so those ideas have a home without growing the first release.
- Stories and sprints were planned on 2026-12-14: 30 stories in 4 sprints (DB-14 to DB-43). See Confluence "Backlog and sprint plan".
