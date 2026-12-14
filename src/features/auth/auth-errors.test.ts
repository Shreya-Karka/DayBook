import { describe, expect, it } from "vitest";
import { isExpiredLinkError, signInErrorMessage } from "./auth-errors";

describe("signInErrorMessage", () => {
  it("is empty when there is no error", () => {
    expect(signInErrorMessage(undefined)).toBeNull();
    expect(signInErrorMessage("")).toBeNull();
  });

  it("explains known errors in plain words", () => {
    expect(signInErrorMessage("AccessDenied")).toMatch(/cancelled/);
  });

  it("explains a bad email address", () => {
    expect(signInErrorMessage("EmailInvalid")).toBe("Please enter a valid email address.");
  });

  it("never shows unknown codes back to the user", () => {
    const msg = signInErrorMessage("<script>alert(1)</script>");
    expect(msg).not.toContain("script");
  });
});

describe("isExpiredLinkError", () => {
  it("only matches the verification error", () => {
    expect(isExpiredLinkError("Verification")).toBe(true);
    expect(isExpiredLinkError("AccessDenied")).toBe(false);
  });
});
