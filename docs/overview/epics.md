# Daybook: epics

Owner: Shreya (product owner) · Status: draft for review · Last updated: 2026-12-14

An **epic** is one big piece of value. Each one breaks into stories later, in
sprint planning. These epics come from the business case
(`docs/overview/business-case.md`); each says which goal it serves.

Jira: the epics are in the Daybook space (key DB), as DB-1 to DB-9, labelled `daybook`.
They were first made in an older project (KAN-4 to KAN-12), which is no longer on the site.

## First release (6 epics)

| Key | Jira | Epic | Goal in one line | Serves |
|---|---|---|---|---|
| DB-E1 | DB-1 | Accounts and security | Sign in with Google, separate workspaces, and nobody sees anyone else's data | Safe to use |
| DB-E2 | DB-2 | Work tracking | Tickets with urgency, status, notes, follow-ups and a full history | One place for work |
| DB-E3 | DB-3 | Time planning | Suggest good times, plan unplaced work in one step, track how often work is moved | Work gets a time |
| DB-E4 | DB-4 | Planner screens | Today, Board, Week and Day views, the ticket panel and one-line quick add, on laptop and phone | Pleasant, quick to update |
| DB-E5 | DB-5 | Google Calendar | Read busy times so plans never land on a meeting | Plans fit real days |
| DB-E6 | DB-6 | Quality and launch | Tests, automatic checks, docs, deployment to Vercel and releases | Anyone can run it |

## Later (3 epics, not planned yet)

| Key | Jira | Epic | Goal in one line |
|---|---|---|---|
| DB-E7 | DB-7 | Teams | Invite people to a workspace and see the team's load |
| DB-E8 | DB-8 | Phone apps | iOS and Android apps with notifications |
| DB-E9 | DB-9 | Insights | A weekly look back: where time went, what kept moving |

## Changes from the earlier draft

The earlier backlog had 5 epics (WP-E1 to WP-E5). After writing the business case:

- "Tickets and scheduling logic" is split into **Work tracking** and **Time planning**, because they are two different promises to the user.
- Teams, Phone apps and Insights are new **later** epics, so those ideas have a home without growing the first release.
- Stories and sprints are not set yet. They come next, in Sprint 1 planning.
