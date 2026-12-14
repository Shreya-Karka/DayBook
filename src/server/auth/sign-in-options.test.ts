import { describe, expect, it } from "vitest";
import { isDemoSignInEnabled, isGoogleSignInEnabled } from "./sign-in-options";

describe("isDemoSignInEnabled", () => {
  it("is on only for a Vercel preview with DEMO_SIGNIN=true", () => {
    expect(isDemoSignInEnabled({ DEMO_SIGNIN: "true", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("is never on in production, even when the setting is on", () => {
    expect(isDemoSignInEnabled({ DEMO_SIGNIN: "true", VERCEL_ENV: "production" })).toBe(false);
    expect(
      isDemoSignInEnabled({
        DEMO_SIGNIN: "true",
        VERCEL_ENV: "production",
        NODE_ENV: "production",
      }),
    ).toBe(false);
  });

  it.each([
    {},
    { VERCEL_ENV: "preview" },
    { DEMO_SIGNIN: "false", VERCEL_ENV: "preview" },
    { DEMO_SIGNIN: "TRUE", VERCEL_ENV: "preview" },
    { DEMO_SIGNIN: "true" },
    { DEMO_SIGNIN: "true", VERCEL_ENV: "development" },
  ])("is off for %o", (env) => {
    expect(isDemoSignInEnabled(env)).toBe(false);
  });
});

describe("isGoogleSignInEnabled", () => {
  it("needs both Google keys", () => {
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "secret" })).toBe(
      true,
    );
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_ID: "id" })).toBe(false);
    expect(isGoogleSignInEnabled({ AUTH_GOOGLE_SECRET: "secret" })).toBe(false);
    expect(isGoogleSignInEnabled({})).toBe(false);
  });
});
