import { describe, expect, it } from "vitest";
import { isExpiredLinkError, signInErrorKey } from "./auth-errors";
import en from "../../../messages/en.json";

describe("signInErrorKey", () => {
  it("is empty when there is no error", () => {
    expect(signInErrorKey(undefined)).toBeNull();
    expect(signInErrorKey("")).toBeNull();
  });

  it("names the message for a known error", () => {
    expect(signInErrorKey("AccessDenied")).toBe("AccessDenied");
    expect(en.signIn.errors.AccessDenied).toMatch(/cancelled/);
  });

  it("explains a bad email address", () => {
    expect(en.signIn.errors[signInErrorKey("EmailInvalid")!]).toBe(
      "Please enter a valid email address.",
    );
  });

  it("never shows unknown codes back to the user", () => {
    expect(signInErrorKey("<script>alert(1)</script>")).toBe("Default");
  });

  it("has a message for every key", () => {
    for (const code of [
      "OAuthAccountNotLinked",
      "AccessDenied",
      "Configuration",
      "Verification",
      "EmailInvalid",
      "EmailSignin",
      "x",
    ]) {
      expect(en.signIn.errors[signInErrorKey(code)!]).toBeTruthy();
    }
  });
});

describe("isExpiredLinkError", () => {
  it("only matches the verification error", () => {
    expect(isExpiredLinkError("Verification")).toBe(true);
    expect(isExpiredLinkError("AccessDenied")).toBe(false);
  });
});
