import Link from "next/link";
import type { ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Wordmark } from "@/components/ui/Logo";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "../legal.config";

/** Shared layout for /privacy and /terms: public, readable, no sign-in. */
export async function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const [t, tc, format] = await Promise.all([
    getTranslations("legal"),
    getTranslations("common"),
    getFormatter(),
  ]);
  const date = format.dateTime(new Date(`${LEGAL_UPDATED}T12:00:00Z`), { dateStyle: "long" });

  return (
    <div className="bg-canvas text-ink min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
        <Link href="/" aria-label={tc("home")}>
          <Wordmark />
        </Link>
        <Link href="/" className="text-muted hover:text-ink rounded-lg px-2 py-2 text-sm">
          {t("back")}
        </Link>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-6 pt-6 pb-20">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-4xl font-bold tracking-tight">{title}</h1>
          <p className="text-muted text-sm">{t("updated", { date })}</p>
          <p className="text-lg leading-relaxed">{intro}</p>
        </div>
        {children}
        <p className="leading-relaxed">{t("contact", { contact: await contactText() })}</p>
      </main>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
      <p className="text-muted leading-relaxed">{children}</p>
    </section>
  );
}

/** Where to write: the set address, or Google's support email when none is set. */
export async function contactText() {
  if (CONTACT_EMAIL) return CONTACT_EMAIL;
  const t = await getTranslations("legal");
  return t("contactFallback");
}
