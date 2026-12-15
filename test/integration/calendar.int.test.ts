import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanUp, makeUser, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as statusRoute from "@/app/api/calendar/status/route";
import * as connectionRoute from "@/app/api/calendar/connection/route";
import * as busyRoute from "@/app/api/calendar/busy/route";
import { GOOGLE_FREEBUSY_SCOPE } from "@/features/calendar/calendar.types";
import type { BusyResponseDto, CalendarConnectionDto } from "@/features/calendar/calendar.types";

// Google is answered here, so the tests need no network and no real account.
const google = vi.hoisted(() => ({
  revoked: [] as string[],
  revokeFails: false,
  freeBusyFails: false,
  busy: [{ start: "2027-01-05T15:00:00Z", end: "2027-01-05T16:00:00Z" }],
}));
vi.mock("@/features/calendar/google-calendar.client", async () => {
  class GoogleAuthRevokedError extends Error {}
  class GoogleUnavailableError extends Error {}
  return {
    GoogleAuthRevokedError,
    GoogleUnavailableError,
    refreshAccessToken: async () => ({ accessToken: "fresh", expiresAt: 4_000_000_000 }),
    queryFreeBusy: async () => {
      if (google.freeBusyFails) throw new GoogleUnavailableError("down");
      return google.busy;
    },
    revokeToken: async (token: string) => {
      if (google.revokeFails) throw new GoogleUnavailableError("down");
      google.revoked.push(token);
    },
  };
});

const SIGN_IN = "openid https://www.googleapis.com/auth/userinfo.email";

beforeEach(() => {
  process.env.AUTH_GOOGLE_ID = "test-id";
  process.env.AUTH_GOOGLE_SECRET = "test-secret";
  google.revoked = [];
  google.revokeFails = false;
  google.freeBusyFails = false;
});
afterEach(async () => {
  session.userId = null;
  delete process.env.AUTH_GOOGLE_ID;
  delete process.env.AUTH_GOOGLE_SECRET;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function personWithGoogle(scope: string, refreshToken: string | null = "refresh-1") {
  const user = await makeUser("Cal");
  const providerAccountId = `g-${user.id}`;
  await prisma.account.create({
    data: {
      userId: user.id,
      type: "oidc",
      provider: "google",
      providerAccountId,
      scope,
      refresh_token: refreshToken,
      access_token: "access-1",
      expires_at: 4_000_000_000,
    },
  });
  session.userId = user.id;
  return { user, providerAccountId };
}

const status = async () =>
  (await (
    await statusRoute.GET(new Request("http://test.local/api"), {})
  ).json()) as CalendarConnectionDto;

const BUSY_URL =
  "http://test.local/api/calendar/busy?from=2027-01-04T06:00:00Z&to=2027-01-18T06:00:00Z";

describe("Google Calendar connection (DB-39)", () => {
  it("is not connected for someone who never used Google", async () => {
    const user = await makeUser("Nia");
    session.userId = user.id;
    expect(await status()).toEqual({ state: "not_connected", canConnect: true });
  });

  it("says Connect can't work when Google sign-in isn't set up", async () => {
    delete process.env.AUTH_GOOGLE_ID;
    const user = await makeUser("Nia");
    session.userId = user.id;
    expect(await status()).toEqual({ state: "not_connected", canConnect: false });
  });

  it("is not connected when Google was only used to sign in", async () => {
    await personWithGoogle(SIGN_IN);
    expect((await status()).state).toBe("not_connected");
  });

  it("is connected once free/busy access was granted, and reads busy times", async () => {
    await personWithGoogle(`${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`);
    expect((await status()).state).toBe("connected");
    const busy = (await (await busyRoute.GET(new Request(BUSY_URL), {})).json()) as BusyResponseDto;
    expect(busy).toEqual({ status: "connected", busy: google.busy });
  });

  it("keeps working and says so when Google is down", async () => {
    await personWithGoogle(`${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`);
    google.freeBusyFails = true;
    const res = await busyRoute.GET(new Request(BUSY_URL), {});
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "unavailable", busy: [] });
  });

  it("asks to connect again when the token is gone", async () => {
    await personWithGoogle(`${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`, null);
    expect((await status()).state).toBe("reconnect_needed");
  });

  it("disconnect revokes at Google, forgets the tokens and keeps the sign-in", async () => {
    const { providerAccountId } = await personWithGoogle(`${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`);
    const res = await connectionRoute.DELETE(new Request("http://test.local/api"), {});
    expect(await res.json()).toEqual({ state: "not_connected", canConnect: true });
    expect(google.revoked).toEqual(["refresh-1"]);

    const account = await prisma.account.findUniqueOrThrow({
      where: { provider_providerAccountId: { provider: "google", providerAccountId } },
    });
    expect(account).toMatchObject({
      scope: SIGN_IN,
      refresh_token: null,
      access_token: null,
      expires_at: null,
    });
    const busy = (await (await busyRoute.GET(new Request(BUSY_URL), {})).json()) as BusyResponseDto;
    expect(busy).toEqual({ status: "not_connected", busy: [] });
  });

  it("still forgets the tokens when Google doesn't answer the revoke", async () => {
    await personWithGoogle(`${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`);
    google.revokeFails = true;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await connectionRoute.DELETE(new Request("http://test.local/api"), {});
    expect((await res.json()).state).toBe("not_connected");
  });

  it("does nothing harmful for someone with no Google account", async () => {
    const user = await makeUser("Nia");
    session.userId = user.id;
    const res = await connectionRoute.DELETE(new Request("http://test.local/api"), {});
    expect((await res.json()).state).toBe("not_connected");
    expect(google.revoked).toEqual([]);
  });

  it("needs a signed-in person", async () => {
    expect((await statusRoute.GET(new Request("http://test.local/api"), {})).status).toBe(401);
    expect((await connectionRoute.DELETE(new Request("http://test.local/api"), {})).status).toBe(
      401,
    );
  });
});
