import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import { LEGAL_UPDATED, PRIVACY_SECTIONS, TERMS_SECTIONS } from "./legal.config";

describe("legal pages (DB-220)", () => {
  it("has a title and text for every privacy and terms section", () => {
    for (const key of PRIVACY_SECTIONS) {
      expect(en.legal.privacy.sections[key].title).toBeTruthy();
      expect(en.legal.privacy.sections[key].text).toBeTruthy();
    }
    for (const key of TERMS_SECTIONS) {
      expect(en.legal.terms.sections[key].title).toBeTruthy();
      expect(en.legal.terms.sections[key].text).toBeTruthy();
    }
  });

  it("tells people how to ask for deletion", () => {
    expect(en.legal.privacy.sections.delete.text).toContain("{contact}");
  });

  it("says calendar access is busy times only, with no writing", () => {
    const text = en.legal.privacy.sections.calendar.text;
    expect(text).toMatch(/only for permission to see when you're busy/);
    expect(text).toMatch(/never creates or changes calendar events/);
  });

  it("has a real date", () => {
    expect(Number.isNaN(Date.parse(LEGAL_UPDATED))).toBe(false);
  });
});
