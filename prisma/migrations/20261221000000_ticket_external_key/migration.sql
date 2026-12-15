-- Import from a Jira CSV (DB-228): remember each imported ticket's Jira key,
-- so importing the same file twice never makes the same ticket twice.
-- Postgres treats every NULL as different, so tickets made in Daybook (no key)
-- never clash.
ALTER TABLE "Ticket" ADD COLUMN "externalKey" TEXT;

CREATE UNIQUE INDEX "Ticket_workspaceId_externalKey_key" ON "Ticket"("workspaceId", "externalKey");
