# Retrospective: Sprints 1 and 2

**What went well**

- Splitting code into route, service, repository and pure rules made the
  ticket and scheduling logic easy to unit test without a database.
- Choosing least-privilege calendar access (busy times only) early kept the
  calendar design simple and safe.

**What didn't**

- Work started before there was a backlog, so stories were written afterwards
  and two sprints were merged with no review.
- No end-to-end check yet: the API was tested against a local database by hand.

**What we change in Sprint 3**

- Plan and get scope approved before coding.
- One branch and one pull request per story, reviewed before merge.
- A design doc before the biggest story (WP-17).
- A standup note for each working session.
