import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every text colour in globals.css meets WCAG AA (4.5:1) on the backgrounds it
 * is used on, in light and dark (DB-222, DB-235). Reads the real stylesheet,
 * so a new colour that fails breaks this test before it reaches a page.
 */
const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const [, name, hex] of body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    if (name && hex) tokens[name] = hex;
  }
  return tokens;
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Contrast of two token colours; a missing token fails the test by name. */
function contrast(tokens: Record<string, string>, a: string, b: string): number {
  const fg = a.startsWith("#") ? a : tokens[a];
  const bg = b.startsWith("#") ? b : tokens[b];
  expect(fg, `--${a}`).toBeDefined();
  expect(bg, `--${b}`).toBeDefined();
  const [x, y] = [luminance(fg!), luminance(bg!)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const TEXT = ["ink", "muted", "faint", "brand-text", "urgent", "high", "medium", "low", "success"];
const BACKGROUNDS = ["canvas", "surface", "surface-2"];
const SOFT = ["urgent", "high", "medium", "low", "success"];
const PAIRS: [string, string][] = [
  ["ink", "surface-3"],
  ["ink", "sage"],
  ["brand-ink", "brand"],
  ["accent-ink", "accent"],
  ["coral-ink", "coral"],
];

const themes = {
  light: block(":root {"),
  dark: block(':root[data-theme="dark"]'),
  "dark (system)": block(':root:not([data-theme="light"])'),
};

describe.each(Object.entries(themes))("%s theme colours", (_name, t) => {
  it.each(TEXT.flatMap((text) => BACKGROUNDS.map((bg) => [text, bg])))(
    "%s text is readable on %s",
    (text, bg) => {
      expect(contrast(t, text, bg)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(SOFT)("%s text is readable on its soft background", (name) => {
    expect(contrast(t, name, `${name}-soft`)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PAIRS)("%s is readable on %s", (text, bg) => {
    expect(contrast(t, text, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("white text is readable on the brand green", () => {
    expect(contrast(t, "#ffffff", "brand")).toBeGreaterThanOrEqual(4.5);
  });
});

it("the system dark theme matches the dark toggle", () => {
  expect(themes["dark (system)"]).toEqual(themes.dark);
});
