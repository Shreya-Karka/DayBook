-- DB-161: the language picked in Settings. Empty means follow the browser.
ALTER TABLE "User" ADD COLUMN "locale" TEXT;
