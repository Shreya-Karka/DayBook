-- DB-23: a ticket can have a due date, and a deleted ticket is kept for a
-- short time so the delete can be undone.
ALTER TABLE "Ticket" ADD COLUMN "dueDate" DATE;
ALTER TABLE "Ticket" ADD COLUMN "deletedAt" TIMESTAMP(3);

-- History entry for a changed due date (DB-24).
ALTER TYPE "TicketEventType" ADD VALUE 'DUE_DATE_CHANGED';

CREATE INDEX "Ticket_workspaceId_dueDate_idx" ON "Ticket"("workspaceId", "dueDate");
