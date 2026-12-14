# Daybook: business case

Owner: Shreya (product owner) · Status: draft for review · Last updated: 2026-12-14

> Read this first. It explains what Daybook is, why it is worth building and
> who it is for. Everything else (plan, epics, sprints, designs) follows from it.

## 1. Daybook in one sentence

Daybook puts your work tickets and your calendar in one place, so you can see
**what** needs doing, **how urgent** it is and **when** you will actually do it.

## 2. The problem

People who do project work live in two separate worlds:

| World         | Tools today                      | What it is good at               | What it misses                      |
| ------------- | -------------------------------- | -------------------------------- | ----------------------------------- |
| Work tracking | Jira, Linear, Trello             | Tickets, urgency, status, notes  | No idea when you will do the work   |
| Time          | Google Calendar, Reclaim, Motion | Meetings, free time, time blocks | No real tickets, urgency or history |

So every day people do the joining by hand:

- They look at the ticket list, then the calendar, and guess where the work fits.
- Urgent work slips because nobody gave it a time.
- The same task gets moved again and again, and nobody notices.
- Notes and follow-ups end up in chat, docs or memory.
- Updating a tracker feels like filling in a spreadsheet, so people stop doing it.

## 3. Why Daybook is needed

Daybook joins the two worlds:

1. **One place:** a ticket has urgency, status and notes, _and_ a time on your calendar.
2. **Help choosing when:** it reads your free time and suggests good slots, or plans unplaced work for you.
3. **Honest signals:** it shows work that is overdue, urgent but unplanned, or moved three or more times.
4. **Quick to update:** type one sentence ("Prep interview tomorrow 4pm 90m urgent") instead of filling a form.
5. **Pleasant to use:** cards, colours, drag and drop. It should not feel like a spreadsheet.

## 4. Who it is for

| Persona                           | Who they are                                                                            | What they need from Daybook                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **The busy engineer** (main user) | A developer or analyst with tickets from several places and a calendar full of meetings | See today's plan at a glance, fit work around meetings, stop urgent work slipping |
| **The freelancer or consultant**  | Works for several clients at once                                                       | A separate workspace per client, an honest view of the week's load                |
| **The job seeker or student**     | Has study, applications and interviews to juggle                                        | Simple quick add, reminders of what to do today, a plan for the week              |
| **The team lead** (later)         | Looks after a small team's work                                                         | Shared workspaces, who is overloaded, what keeps getting moved                    |

The first real user is Shreya. The first release is for **individuals**; teams come later.

## 5. Business value

| Value                    | How we will see it                                      |
| ------------------------ | ------------------------------------------------------- |
| Less time spent planning | Planning a day takes under 2 minutes                    |
| Fewer missed deadlines   | Fewer overdue tickets week on week                      |
| Work gets a time         | Most open, urgent tickets have a time slot              |
| Fewer silent slips       | Tickets moved 3+ times get a decision, not another move |
| People keep using it     | A user opens Daybook on most working days               |

**How it could earn money (an idea to decide later, not a decision):** free
for individuals, a paid plan for teams (shared workspaces, reports, more
calendar connections).

## 6. Goals for the first release

- A person can sign in with Google, add work in one sentence and plan their week.
- Their Google Calendar meetings are shown as busy, so suggestions never clash.
- It works well on a laptop and on a phone's browser.
- It is safe: each person only ever sees their own data.
- Anyone can deploy it from GitHub to Vercel without Claude.

## 7. In scope and out of scope (first release)

| In scope                                             | Out of scope for now                     |
| ---------------------------------------------------- | ---------------------------------------- |
| Tickets: urgency, status, notes, follow-ups, history | Teams and sharing                        |
| Today, Board, Week and Day views                     | Native phone apps (iOS, Android)         |
| Time suggestions and "plan it for me"                | Writing events back into Google Calendar |
| Reading busy times from Google Calendar              | Importing from Jira or Linear            |
| Light and dark themes, phone-friendly web            | Payments and plans                       |

## 8. Risks and how we handle them

| Risk                                               | What we do about it                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| Google Calendar access feels scary to users        | Ask only for "free/busy" (not meeting details), and only when they connect |
| It turns into "yet another tracker" nobody updates | One-line quick add, drag and drop, no forms                                |
| Scope grows forever                                | Product owner approves each sprint; later ideas wait in the backlog        |
| Data leaks between users                           | Every database query is scoped to the signed-in user, tested               |

## 9. Open questions for the product owner

- Is the main user "busy engineer" right, or should we lead with another persona?
- Is the money idea in section 5 worth keeping in mind, or is this a personal tool first?
- Anything missing from "in scope" for the first release?
