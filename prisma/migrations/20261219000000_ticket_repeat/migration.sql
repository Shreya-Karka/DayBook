-- Repeating tickets (DB-199).
ALTER TYPE "TicketEventType" ADD VALUE 'REPEAT_CHANGED';

ALTER TABLE "Ticket" ADD COLUMN "repeat" TEXT;
ALTER TABLE "Ticket" ADD COLUMN "repeatOfId" TEXT;

CREATE UNIQUE INDEX "Ticket_repeatOfId_key" ON "Ticket"("repeatOfId");

ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_repeatOfId_fkey" FOREIGN KEY ("repeatOfId") REFERENCES "Ticket"("id") ON DELETE SET NULL ON UPDATE CASCADE;
