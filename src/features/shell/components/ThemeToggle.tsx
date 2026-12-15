"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

export type ThemeChoice = "system" | "light" | "dark";
export const THEME_STORAGE_KEY = "daybook-theme";

const NEXT: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };
const ICON = { system: "monitor", light: "sun", dark: "moon" } as const;
const LABEL: Record<ThemeChoice, string> = {
  system: "Theme follows your device",
  light: "Light theme",
  dark: "Dark theme",
};

/** Applies a theme by setting data-theme on <html>; "system" removes it. */
function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") delete root.dataset.theme;
  else root.dataset.theme = choice;
}

/**
 * Cycles device -> light -> dark. The choice is kept in this browser only.
 * The root layout applies it before the first paint, so there is no flash.
 */
export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") setChoice(saved);
  }, []);

  const cycle = () => {
    const next = NEXT[choice];
    setChoice(next);
    applyTheme(next);
    if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, next);
  };

  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`${LABEL[choice]}. Change theme`}
      title={LABEL[choice]}
      className="text-brand-ink/80 hover:text-brand-ink grid size-11 place-items-center rounded-xl sm:size-10 transition hover:bg-white/10"
    >
      <Icon name={ICON[choice]} size={20} />
    </button>
  );
}
