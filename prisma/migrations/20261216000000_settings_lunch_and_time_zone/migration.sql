-- DB-28: optional lunch break, a 9 to 5 default day, and a flag that says
-- whether the person chose their time zone (otherwise the browser's is used).
ALTER TABLE "User" ADD COLUMN "lunchStartMin" INTEGER;
ALTER TABLE "User" ADD COLUMN "lunchEndMin" INTEGER;
ALTER TABLE "User" ADD COLUMN "timeZoneSetByUser" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ALTER COLUMN "workdayEndMin" SET DEFAULT 1020;
