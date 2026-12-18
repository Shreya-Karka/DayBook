import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/ui/Logo";
import { auth } from "@/server/auth/auth";
import { DayPreview } from "@/features/marketing/components/DayPreview";
import { getTranslations } from "next-intl/server";
import { LanguagePicker } from "@/features/auth/components/LanguagePicker";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing");
  return { title: t("title"), description: t("description") };
}

const steps = ["write", "time", "move"] as const;

/** Lime, sage and coral numbers for the three steps (DB-223). */
const STEP_COLOUR = [
  "bg-accent text-accent-ink",
  "bg-sage text-ink",
  "bg-coral text-coral-ink",
] as const;

/** Public landing page (DB-20). Signed-in visitors see "Open Daybook" instead of "Sign in". */
export default async function HomePage() {
  const [session, t, tc, tl] = await Promise.all([
    auth(),
    getTranslations("landing"),
    getTranslations("common"),
    getTranslations("legal"),
  ]);
  const signedIn = Boolean(session?.user?.id);
  const primaryHref = signedIn ? "/app" : "/signin";

  return (
    <div className="bg-canvas text-ink relative min-h-dvh overflow-x-clip">
      {/* Soft colour behind the hero, in the logo's sage and coral (DB-223). */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[760px]">
        <div className="bg-sage absolute -top-40 -left-32 size-[520px] rounded-full opacity-60 blur-3xl" />
        <div className="bg-coral absolute top-24 -right-40 size-[420px] rounded-full opacity-20 blur-3xl" />
        <div className="bg-accent absolute top-[420px] left-1/3 size-[300px] rounded-full opacity-25 blur-3xl" />
      </div>
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/" aria-label={tc("home")}>
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-4">
          <a href="#how" className="text-muted hover:text-ink hidden rounded-lg px-2 py-2 sm:block">
            {t("howItWorks")}
          </a>
          <a
            href="#pricing"
            className="text-muted hover:text-ink hidden rounded-lg px-2 py-2 sm:block"
          >
            {t("pricing")}
          </a>
          <Link
            href={primaryHref}
            className="text-brand-text hover:bg-surface-2 rounded-lg px-3 py-2 font-semibold"
          >
            {signedIn ? t("open") : t("signIn")}
          </Link>
        </nav>
      </header>

      <main>
        <section className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 pt-10 pb-20 sm:px-10 lg:min-h-[70dvh] lg:grid-cols-[1.1fr_1fr] lg:pt-0">
          <div className="flex flex-col items-start gap-6">
            <span className="bg-surface/80 border-line text-ink inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur">
              <span aria-hidden className="bg-coral size-2 rounded-full" />
              {t("badge")}
            </span>
            <h1 className="font-display text-[44px] leading-[1.05] font-bold tracking-tight sm:text-6xl">
              {t("headline")}
            </h1>
            <p className="text-muted max-w-xl text-lg leading-relaxed">{t("description")}</p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-6">
              <Link
                href={primaryHref}
                className="bg-brand inline-flex h-12 items-center justify-center rounded-xl px-7 text-[15px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                {signedIn ? t("open") : t("getStarted")}
              </Link>
              <a
                href="#how"
                className="text-brand-text inline-flex h-12 items-center justify-center text-[15px] font-semibold"
              >
                {t("seeHow")}
              </a>
            </div>
            <p className="text-muted text-xs">{t("beta")}</p>
          </div>
          <div className="flex justify-center lg:justify-end">
            <DayPreview />
          </div>
        </section>

        <section id="how" className="relative scroll-mt-6">
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {t("howItWorks")}
            </h2>
            <ol className="mt-8 grid gap-5 md:grid-cols-3">
              {steps.map((step, i) => (
                <li
                  key={step}
                  className="bg-surface border-line shadow-card flex flex-col gap-3 rounded-3xl border p-6"
                >
                  <span
                    className={`${STEP_COLOUR[i]} grid size-11 place-items-center rounded-2xl text-base font-bold`}
                  >
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-semibold">{t(`steps.${step}.title`)}</h3>
                  <p className="text-muted leading-relaxed">{t(`steps.${step}.text`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-6 px-6 py-16 sm:px-10">
          <div className="bg-brand text-brand-ink relative flex flex-col items-start gap-5 overflow-hidden rounded-3xl p-8 sm:p-10 md:flex-row md:items-center md:justify-between">
            <div
              aria-hidden
              className="bg-accent absolute -right-16 -bottom-24 size-64 rounded-full opacity-20 blur-2xl"
            />
            <div className="relative flex flex-col gap-1.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {t("betaTitle")}
              </h2>
              <p className="text-brand-ink">{t("betaText")}</p>
            </div>
            <Link
              href={primaryHref}
              className="bg-accent text-accent-ink relative inline-flex h-12 shrink-0 items-center justify-center rounded-xl px-7 text-[15px] font-semibold shadow-sm transition hover:brightness-105"
            >
              {signedIn ? t("open") : t("getStarted")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="text-muted mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 pb-10 text-xs sm:px-10">
        <span>{t("footer", { year: new Date().getFullYear() })}</span>
        <span className="flex items-center gap-4">
          <Link href="/privacy" className="hover:text-ink">
            {tl("privacyLink")}
          </Link>
          <Link href="/terms" className="hover:text-ink">
            {tl("termsLink")}
          </Link>
          <LanguagePicker />
        </span>
      </footer>
    </div>
  );
}
