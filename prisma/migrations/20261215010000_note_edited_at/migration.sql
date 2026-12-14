-- DB-25: notes can be edited; remember when, so the screen can say "edited".
ALTER TABLE "Note" ADD COLUMN "editedAt" TIMESTAMP(3);
