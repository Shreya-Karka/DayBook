import { describe, expect, it } from "vitest";
import { cachesToClear, installWay, isIos, type InstallContext } from "./pwa.rules";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";

const phone = (over: Partial<InstallContext> = {}): InstallContext => ({
  isPhone: true,
  standalone: false,
  dismissed: false,
  canPrompt: false,
  userAgent: ANDROID,
  ...over,
});

describe("install on phone rules (DB-227)", () => {
  it("uses the browser's own prompt when it offers one", () => {
    expect(installWay(phone({ canPrompt: true }))).toBe("prompt");
  });

  it("explains Share > Add to Home Screen on an iPhone", () => {
    expect(installWay(phone({ userAgent: IPHONE }))).toBe("ios");
    expect(isIos(IPHONE)).toBe(true);
    expect(isIos(ANDROID)).toBe(false);
  });

  it("says nothing on a computer, inside the installed app, or once closed", () => {
    expect(installWay(phone({ isPhone: false, canPrompt: true }))).toBeNull();
    expect(installWay(phone({ standalone: true, canPrompt: true }))).toBeNull();
    expect(installWay(phone({ dismissed: true, userAgent: IPHONE }))).toBeNull();
  });

  it("says nothing on a phone browser that can't install", () => {
    expect(installWay(phone())).toBeNull();
  });

  it("clears only Daybook's caches on sign-out", () => {
    expect(cachesToClear(["daybook-static-v1", "daybook-static-v0", "other-app"])).toEqual([
      "daybook-static-v1",
      "daybook-static-v0",
    ]);
  });
});
