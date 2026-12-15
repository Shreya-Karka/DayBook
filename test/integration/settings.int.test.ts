import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as settingsRoute from "@/app/api/me/settings/route";
import type { UserSettingsDto } from "@/features/settings/settings.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

const get = async () =>
  (await (await settingsRoute.GET(jsonRequest("GET"), params({}))).json()) as UserSettingsDto;
const patch = (body: Record<string, unknown>) =>
  settingsRoute.PATCH(jsonRequest("PATCH", body), params({}));

describe("working hours and time zone (DB-28)", () => {
  it("starts as Monday to Friday, 9 to 5, with no lunch and no chosen zone", async () => {
    session.userId = (await makeUser("Ravi")).id;
    expect(await get()).toEqual({
      workdayStartMin: 540,
      workdayEndMin: 1020,
      workDays: [1, 2, 3, 4, 5],
      lunchStartMin: null,
      lunchEndMin: null,
      timeZone: "UTC",
      timeZoneSetByUser: false,
      locale: null,
      clock: null,
      weekStart: null,
    });
  });

  it("saves a language, and clears it to follow the browser again (DB-161)", async () => {
    session.userId = (await makeUser("Lucia")).id;
    expect((await patch({ locale: "en" })).status).toBe(200);
    expect((await get()).locale).toBe("en");

    expect((await patch({ locale: "xx" })).status).toBe(400);
    expect((await get()).locale).toBe("en");

    await patch({ locale: null });
    expect((await get()).locale).toBeNull();
  });

  it("saves the clock and the first day of the week, or clears them (DB-162)", async () => {
    session.userId = (await makeUser("Noor")).id;
    expect((await patch({ clock: "24", weekStart: 0 })).status).toBe(200);
    expect(await get()).toMatchObject({ clock: "24", weekStart: 0 });

    expect((await patch({ clock: "13" })).status).toBe(400);
    expect((await patch({ weekStart: 3 })).status).toBe(400);
    expect(await get()).toMatchObject({ clock: "24", weekStart: 0 });

    await patch({ clock: null, weekStart: null });
    expect(await get()).toMatchObject({ clock: null, weekStart: null });
  });

  it("follows the browser's zone until the person picks one", async () => {
    session.userId = (await makeUser("Mia")).id;
    await patch({ detectedTimeZone: "America/Chicago" });
    expect((await get()).timeZone).toBe("America/Chicago");

    await patch({ timeZone: "Europe/London" });
    await patch({ detectedTimeZone: "Asia/Tokyo" });
    expect(await get()).toMatchObject({ timeZone: "Europe/London", timeZoneSetByUser: true });
  });

  it("saves days in order, hours and a lunch break", async () => {
    session.userId = (await makeUser("Lee")).id;
    const res = await patch({
      workDays: [5, 1, 3, 1],
      workdayStartMin: 480,
      workdayEndMin: 990,
      lunchStartMin: 720,
      lunchEndMin: 765,
    });
    expect(res.status).toBe(200);
    expect(await get()).toMatchObject({
      workDays: [1, 3, 5],
      workdayStartMin: 480,
      workdayEndMin: 990,
      lunchStartMin: 720,
      lunchEndMin: 765,
    });

    // Removing lunch clears both ends.
    await patch({ lunchStartMin: null, lunchEndMin: null });
    expect(await get()).toMatchObject({ lunchStartMin: null, lunchEndMin: null });
  });

  it("refuses hours that don't make sense, against what is already saved", async () => {
    session.userId = (await makeUser("Noor")).id;
    expect((await patch({ lunchStartMin: 720 })).status).toBe(400);
    expect((await patch({ lunchStartMin: 1000, lunchEndMin: 1100 })).status).toBe(400);
    expect((await patch({ workdayEndMin: 550 })).status).toBe(400);
    expect((await patch({ timeZone: "Mars/Olympus" })).status).toBe(400);
    expect((await patch({ workDays: [] })).status).toBe(400);
    expect((await patch({})).status).toBe(400);
  });

  it("asks you to sign in first", async () => {
    expect((await settingsRoute.GET(jsonRequest("GET"), params({}))).status).toBe(401);
  });
});
