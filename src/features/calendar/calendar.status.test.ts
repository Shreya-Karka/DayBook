import { describe, expect, it } from "vitest";
import { connectionState, hasFreeBusyScope, withoutFreeBusy } from "./calendar.status";
import { GOOGLE_FREEBUSY_SCOPE } from "./calendar.types";

const SIGN_IN = "openid https://www.googleapis.com/auth/userinfo.email";

describe("calendar connection state (DB-39)", () => {
  it("is not connected without a Google account", () => {
    expect(connectionState(null)).toBe("not_connected");
  });

  it("is not connected when Google was only used to sign in", () => {
    expect(connectionState({ scope: SIGN_IN, refresh_token: "r" })).toBe("not_connected");
  });

  it("is connected with the free/busy scope and a refresh token", () => {
    const scope = `${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`;
    expect(connectionState({ scope, refresh_token: "r" })).toBe("connected");
  });

  it("needs connecting again when the token is gone", () => {
    const scope = `${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`;
    expect(connectionState({ scope, refresh_token: null })).toBe("reconnect_needed");
  });

  it("only matches the exact scope", () => {
    expect(hasFreeBusyScope(`${GOOGLE_FREEBUSY_SCOPE}.extra`)).toBe(false);
    expect(hasFreeBusyScope(null)).toBe(false);
  });
});

describe("removing calendar access from the stored scopes", () => {
  it("keeps the sign-in scopes", () => {
    expect(withoutFreeBusy(`${SIGN_IN} ${GOOGLE_FREEBUSY_SCOPE}`)).toBe(SIGN_IN);
  });

  it("leaves nothing when calendar was the only scope", () => {
    expect(withoutFreeBusy(GOOGLE_FREEBUSY_SCOPE)).toBeNull();
    expect(withoutFreeBusy(null)).toBeNull();
  });
});
