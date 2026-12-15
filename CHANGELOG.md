# Changelog

All notable changes to Daybook. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/): while the version starts with 0,
a minor bump (0.1 to 0.2) can change behaviour.

## [Unreleased]

## [1.2.0] - 2026-12-15

Release 2: a new look, Insights, installing on a phone, and importing from
Jira.

### Added

- A privacy policy at /privacy and terms of service at /terms (DB-220), open
  to everyone and linked from the home page footer. Google needs both before
  Daybook's Google sign-in can be published.
- Install Daybook on your phone (DB-227): the app can be added to the home
  screen and opens full screen. A one-time tip on phones shows how. When the
  connection drops, pages show a clear "You're offline" message and the app
  shows a banner. The service worker keeps only built files and icons,
  never pages or ticket data, and signing out clears its cache.
- Import from Jira in Settings (DB-228). Pick a Jira CSV export (up to 500
  issues and 2 MB) and see what will be added before anything is saved.
  Summary, description, priority, status and due date come across; labels go
  at the end of the description, since Daybook has no labels yet. Rows that
  can't be read are listed with the reason and left out, the rest are added
  all at once or not at all, and importing the same file again skips issues
  already brought in, matched on the Jira key.
- Insights (DB-226), next to the weekly review: planned hours against the
  part that got done, for the chosen week and the week before, planned time
  split by urgency, and the tickets moved twice or more, so they can be
  split or dropped. Planned hours match the weekly review.

### Changed

- A warmer, more colourful look (DB-222, DB-223, DB-224), taken from the logo:
  a cream background, sage and lime highlights, and coral for urgent work.
  Planned time on the calendar is green and urgent blocks are coral. Today
  opens on a tinted header card, side panels get coloured icons, board
  columns and cards show their colour, and the weekly review's counts sit on
  coloured tiles. The landing and sign-in pages share the same soft colour.
  Every text colour still meets WCAG AA in light and dark, checked by a new
  unit test that reads the stylesheet.
- New Daybook logo (DB-219): a green D holding a lime block of time, with a
  coral clock, on a soft sage square. It is the header mark, the browser tab
  icon and the home-screen icon, and Daybook can now be added to a phone's
  home screen with its own name and icon.

### Fixed

- Today's planned-time bar said "of 8h planned" with the amount missing when
  nothing was planned; it now says "0m of 8h planned" (DB-257).
- The sign-in page's Terms and Privacy Policy words now link to those pages
  (DB-231), and the line shows on every sign-in screen.
- The sample day on the home page shows today's date in the visitor's
  language, not a fixed "Tue 15" (DB-232).
- A 15-minute ticket on the calendar was a thin sliver, too small to tap on
  a phone. Planned blocks are now at least 28px tall (DB-262).
- With Reduce Motion on, the ticket panel no longer slides in on Safari; it
  appears in place (DB-263).

### Tests

- Every browser test now also runs in Firefox, Safari, on an iPhone and on
  an Android phone, every night and on every pull request (DB-258).
- New checks for security headers, signed-out access to the API and page
  speed, run on the fresh build and on each environment (DB-258).
- New integration tests for the Jira import and Insights on a real database
  (DB-258).

## [1.1.1] - 2026-12-15

A hotfix for two scheduling bugs found on v1.1.0.

### Fixed

- You can now set the time a ticket is planned for (DB-217). New ticket and
  the ticket panel both have a "Planned for" date and time, with a button to
  clear it. Before, the only way to pick a time was a suggested slot or a drag
  on the calendar.
- Dragging a ticket to a time now works on a phone (DB-218). Press and hold a
  ticket in the calendar or in the "To plan" list, then slide it to a time;
  the calendar scrolls when your finger nears its top or bottom. The browser's
  own drag and drop only works with a mouse, so phones could not drag at all.

## [1.1.0] - 2026-12-15

The second release (DB-202), at the end of Sprint 6. It adds three things
that make Daybook easier to use every week: repeating tickets, checklists
inside a ticket, and a weekly review.

Still to come: real Google and email sign-in on production needs the owner's
Google and Resend keys (DB-22), and separate QA and Staging databases need two
Neon branches (DB-184).

### Added

- Weekly review (DB-201): a new Review tab looks back on one week at a time,
  in your time zone and with your first day of the week. It lists what you
  finished, what moved to a later day and how often, and what is still open
  or overdue, with planned hours next to meeting hours. "Plan open work"
  runs Plan it for me on the open work, including work missed on an earlier
  day (Undo puts that back at its old time), and "Copy summary" copies a
  plain-text summary for a standup or status update.
- Checklists inside a ticket (DB-200): break a ticket into up to 50 small
  steps. Tick them, rename them, move them up or down with buttons (works
  from the keyboard and on a phone), delete one with Undo, or turn one into
  a follow-up ticket with the same urgency. Rows and board cards show "2/5",
  and marking a ticket Done with steps left says how many are still open.
- Repeating tickets (DB-199): a ticket can repeat every day, every weekday,
  every week on its day, or every month on its date. Marking it Done adds the
  next one, at the same time of day in your time zone. Quick add understands
  "every day", "every weekday", "every Friday", "weekly" and "monthly". A
  repeat mark shows on rows, cards and the ticket panel, and the history
  records when a repeat is set, changed or stopped.

## [1.0.0] - 2026-12-15

The first release (DB-43), at the end of Sprint 5. Daybook brings tickets and
time together: track work with urgency, status, notes and follow-ups, then
plan it into your day around your meetings. It works in English and Spanish,
with a keyboard, on a phone and with a screen reader.

Still to come: real Google and email sign-in on production needs the owner's
Google and Resend keys (DB-22), and separate QA and Staging databases need two
Neon branches (DB-184).

### Added

- App skeleton: root layout, error and not-found pages, `npm run check` (DB-14).
- Sign in with Google; first sign-in creates a personal workspace; signed-out visitors are sent to sign in and brought back (DB-17).
- Sign in with a one-time email link (Resend), valid 10 minutes; "Check your email" and "link expired" screens; email option hides when Resend is not set up (DB-18).
- Workspaces: list and create, keys unique per person, one default workspace even under load; other people's workspaces and tickets answer 404; integration tests on a real database in CI (DB-19).
- Code now lives on GitHub in the private repo Shreya-Karka/DayBook; CI runs on every pull request (DB-44).
- Landing page with the day preview, "How it works" and "Free while in beta"; signed-in visitors see "Open Daybook"; signing out returns to the landing page (DB-20).
- App shell on every signed-in screen: green top bar with logo, workspace switcher (switch or add a workspace), screen tabs, light/dark/device theme toggle and account menu with Sign out; /app opens your first workspace; someone else's workspace answers 404 (DB-29).
- Tickets screen: tickets grouped by To do, Doing and Done; "New ticket" with title, status, urgency, due date and estimate; a side panel where every change saves at once with Undo; delete asks once and can be undone (deleted tickets are kept for a day, then removed for good); new `POST /api/tickets/:id/restore` (DB-23).
- Ticket history in the side panel, newest first, in plain words with who and when; "Moved N×" now counts only moves to a later day in your own time zone (moves within a day are recorded but not counted) (DB-24).
- Notes in the ticket panel: add, edit and delete your own notes; line breaks kept and web addresses shown as safe links; "edited" shown after a change; new `PATCH`/`DELETE /api/notes/:id` (author only; others get 404) (DB-25).
- Follow-up tickets: "Add follow-up" in the ticket panel makes a linked ticket that copies the urgency and can have its own due date; both tickets show the link and open each other; rows show how many follow-ups are done; a deleted ticket's link is hidden (DB-26).
- Test env demo sign-in: "Try the demo" signs in as a shared demo person with sample tickets; only on a Vercel preview with `DEMO_SIGNIN=true`, never in production. Google sign-in now hides when its keys are missing, so the app runs with no sign-in keys at all (DB-46).
- Quick add at the top of Tickets: type one line like "Prep interview tomorrow 4pm 90m p1"; chips show the urgency, day, time and length before you press Enter; a day sets the due date and a time also plans the ticket then; press N to jump to it; words it doesn't understand stay in the title (DB-27).
- Settings screen: pick working days, start and end time, an optional lunch break and your time zone; shows your hours of work a day and a week; new people start Monday to Friday, 9 to 5, in their browser's time zone, which the app follows until you pick one (DB-28).
- Suggested free times in the ticket panel: the three best times for the work, inside your working hours, around lunch, planned tickets and calendar meetings, soon and quiet days first, never after the due date when there is room before it; one click on Plan books it (DB-30).
- Plan it for me on Tickets: one button places your unplanned work into the next 7 days, most urgent and soonest due first, around what is already busy; a preview shows each time and what didn't fit and why, nothing changes until you press Plan, and one Undo takes the whole plan back (DB-31).
- Warnings on Tickets: a "Needs attention" panel lists overdue tickets, urgent tickets with no time, days planned past your working hours and work planned on a day off; rows show red "Planned time passed", "Needs a time" and "Moved often" (3 or more moves) badges; new `GET /api/me/day-loads` gives how full each of the next 7 days is in your time zone (DB-32).
- Today screen, now the home of each workspace: a greeting by your own clock; today's planned tickets and calendar meetings in time order, with Start and Done buttons and "Happening now"; a bar of today's planned hours against your working day; "Needs a time" (urgent and high work with no time, with Plan it for me); "Needs a decision" (overdue work and work moved 3 or more times); and "Your week", 7 bars with the most open day marked. "Today" always means your day in your chosen time zone. The ticket list moved to the Tickets tab (`/app/:id/tickets`). New `GET /api/me/today`. Day loads now count this morning's meetings too (DB-33).
- Board screen: To do, Doing and Done as columns; drag a card, or focus it and press the left or right arrow, to change its status, with Undo; filter by urgency and sort by urgency or due date (DB-34).
- Calendar screen: Week and Day views with working hours shaded and meetings as busy blocks; drag a ticket from "To plan" onto a time, drag a planned ticket to move it, drag its bottom edge to change its length, or use the arrow keys; every change saves at once with Undo, and moving to a later day counts as "moved" (DB-35).
- Ticket panel: every ticket has its own link (`?ticket=KEY`) that opens its panel on any screen, with a "Copy link" button; Esc saves the field you are typing in and closes the panel, a dialog on top closes first, and focus moves into the panel and back to what opened it; a link to a missing ticket says so (DB-36).
- Phone layout: on screens narrower than 640px the screens move to a tab bar at the bottom, every button and link is at least 44px tall, the Calendar starts on one day, and touching and holding a Board card opens a sheet to move it to another column (DB-37).
- Fixed: when two people pressed "Try the demo" at the same moment, the demo could show every sample ticket twice; the samples are now added once (DB-37).
- Keyboard shortcuts on every screen: C (or N) puts the cursor in the add box, / opens Find a ticket (by key, number or words from the title; Enter opens its panel), T, B and W go to Today, the Board and the Calendar week, and ? lists every shortcut, also from the account menu. Shortcuts are off while typing in a box, in a dialog or the ticket panel, and with Ctrl, Cmd or Alt (DB-38).
- Nightly test run on GitHub Actions: every night at 2 AM Chicago time, and by hand, it runs the unit, integration and new Playwright browser tests (landing page, sign-in, private pages stay private, the demo journey with quick add) on a fresh build, keeps the Playwright report and traces for 14 days, and can also test the test env once its address is saved (DB-144).
- Guide for running the browser tests in VS Code, IntelliJ or the command line (DB-145).
- Automatic checks on every pull request with GitHub Actions (DB-16).
- Setup values for Neon, Google and Resend in `.env.example` (DB-22).
- Every word on screen, in messages and in the sign-in email now comes from a language file, with plurals handled per language; a Language choice in Settings is saved per person and follows them to every device; a missing word fails the build (DB-161).
- Dates, times and lengths of time follow your region: day first in the UK, month first in the US (DB-162). Settings adds a 12 or 24-hour clock and the first day of the week, Monday or Sunday, and the Calendar week follows it.
- Daybook in Spanish: every screen, message and the sign-in email (DB-163). A language menu on the sign-in and landing pages lets anyone switch before signing in; a test checks every translation fills in the same values as English.
- Connect Google Calendar in Settings: one button asks Google for read-only free/busy access (never meeting titles or guests); the section shows Connected, Not connected or Connect again; Disconnect revokes the access at Google and forgets the tokens, even if Google doesn't answer; busy times on Today, the calendar and the warnings refresh every 5 minutes; new `GET /api/calendar/status` and `DELETE /api/calendar/connection` (DB-39).
- Meeting clash warning: the Needs attention panel on Tickets lists planned work that now overlaps a Google Calendar meeting in the next two weeks, with when the meeting starts; done work and times already over don't warn; busy times refresh every 5 minutes (DB-40).
- Health check: `GET /api/health` now checks the database too and answers app and database up or down, the version, the environment and the commit, with 503 when the database is down and nothing secret in the answer; docs on preview links and safe database changes on deploy (DB-41).
- Browser test of the main journey: sign in, quick add a ticket, plan it at a suggested free time, move it across the board and finish it, checked again after a reload; the browser tests now run on every pull request, not only nightly (DB-42).
- Fixed: on the Calendar, a block's spoken name now comes from its own words, so it always contains the title and time you see; voice control can find it by what is on screen (DB-42).

### Changed

- The testing environment is now called **test env** everywhere: Vercel preview with its own Neon branch `test-env` (DB-45).
- The prototype backlog (WP-1 to WP-21) is archived in `docs/archive/prototype-plan/`.
  Its code is reused under the new Jira tickets DB-14 to DB-43.

[Unreleased]: https://github.com/Shreya-Karka/DayBook/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/Shreya-Karka/DayBook/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/Shreya-Karka/DayBook/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/Shreya-Karka/DayBook/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Shreya-Karka/DayBook/releases/tag/v1.0.0
