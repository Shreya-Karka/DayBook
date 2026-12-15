"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { INSTALL_HINT_KEY, installWay, type InstallWay } from "../pwa.rules";

/** Chrome's install prompt event; not in TypeScript's DOM types yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Remembers on this device that the hint is done with. */
function remember() {
  try {
    window.localStorage.setItem(INSTALL_HINT_KEY, "1");
  } catch {
    // Storage blocked: the hint just closes for this visit.
  }
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * A one-time card on phones that suggests adding Daybook to the home
 * screen (DB-227). On Android it opens the browser's own install prompt;
 * on iPhone, where there is none, it says where the button is. Closing it,
 * or installing, means it never shows again on this device.
 */
export function InstallHint() {
  const t = useTranslations("pwa");
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [way, setWay] = useState<InstallWay>(null);

  useEffect(() => {
    const decide = (canPrompt: boolean) =>
      setWay(
        installWay({
          isPhone: window.matchMedia("(max-width: 639px)").matches,
          standalone:
            window.matchMedia("(display-mode: standalone)").matches ||
            (navigator as Navigator & { standalone?: boolean }).standalone === true,
          dismissed: readDismissed(),
          canPrompt,
          userAgent: navigator.userAgent,
        }),
      );
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
      decide(true);
    };
    const onInstalled = () => {
      remember();
      setWay(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    decide(false);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    remember();
    setWay(null);
  }

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setPrompt(null);
    if (outcome === "accepted") dismiss();
  }

  if (!way) return null;
  return (
    <aside
      aria-label={t("hintLabel")}
      className="bg-glow border-line mb-5 flex items-start gap-3 rounded-3xl border p-4"
    >
      <span className="bg-brand text-brand-ink grid size-10 shrink-0 place-items-center rounded-2xl">
        <Icon name="install" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t("hintTitle")}</p>
        <p className="text-muted mt-0.5 text-sm">
          {way === "ios" ? t("hintIos") : t("hintAndroid")}
        </p>
        {way === "prompt" && (
          <Button size="sm" variant="primary" className="mt-3" onClick={() => void install()}>
            {t("install")}
          </Button>
        )}
      </div>
      <IconButton aria-label={t("dismiss")} size="sm" onClick={dismiss}>
        <Icon name="close" size={16} />
      </IconButton>
    </aside>
  );
}
