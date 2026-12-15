import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import { buildSignInEmail, isEmailSignInEnabled, parseEmail, sendSignInEmail } from "./email-link";

describe("parseEmail", () => {
  it("cleans and lower-cases a valid address", () => {
    expect(parseEmail("  Shreya@Example.COM ")).toBe("shreya@example.com");
  });
  it.each([null, undefined, 42, "", "not-an-email", "a@b", "x".repeat(250) + "@ex.com"])(
    "rejects %s",
    (value) => {
      expect(parseEmail(value)).toBeNull();
    },
  );
});

describe("isEmailSignInEnabled", () => {
  it("is off without a Resend key", () => {
    expect(isEmailSignInEnabled({})).toBe(false);
    expect(isEmailSignInEnabled({ AUTH_RESEND_KEY: "" })).toBe(false);
  });
  it("is on with a Resend key", () => {
    expect(isEmailSignInEnabled({ AUTH_RESEND_KEY: "re_123" })).toBe(true);
  });
});

const t = createTranslator({ locale: "en", messages: en, namespace: "email" });

describe("buildSignInEmail", () => {
  const url = "https://daybook.app/api/auth/callback/resend?token=abc&email=a%40b.com";

  it("puts the link in both versions and says when it expires", () => {
    const mail = buildSignInEmail(url, t);
    expect(mail.subject).toBe("Your Daybook sign-in link");
    expect(mail.text).toContain(url);
    expect(mail.text).toContain("10 minutes");
    expect(mail.html).toContain("token=abc&amp;email=a%40b.com");
    expect(mail.html).toContain('lang="en"');
  });

  it("escapes anything that could break out of the link", () => {
    const mail = buildSignInEmail('https://x.test/?a="><script>', t);
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&quot;&gt;&lt;script&gt;");
  });
});

describe("sendSignInEmail", () => {
  const params = {
    to: "a@b.com",
    url: "https://x.test/l",
    from: "Daybook <x@y.z>",
    apiKey: "re_secret",
    t,
    lang: "en",
  };

  it("posts to Resend with the key and the email", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    await sendSignInEmail(params, fetchImpl);
    const [endpoint, init] = fetchImpl.mock.calls[0]!;
    expect(endpoint).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_secret");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ to: "a@b.com", from: "Daybook <x@y.z>" });
  });

  it("throws a short error without the key when Resend refuses", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("{}", { status: 403 }));
    const error = await sendSignInEmail(params, fetchImpl).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("403");
    expect((error as Error).message).not.toContain("re_secret");
    expect((error as Error).message).not.toContain("a@b.com");
  });
});
