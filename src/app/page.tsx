import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/ui/Logo";
import { auth } from "@/server/auth/auth";
import { DayPreview } from "@/features/marketing/components/DayPreview";

export const metadata: Metadata = {
  title: "Daybook: know what to work on, and when",
  description:
    "Daybook brings your tickets, notes and calendar into one calm day plan. It finds free time, shows what's urgent, and keeps track when work moves.",
};

const steps = [
  {
    title: "Write it down",
    text: "Add a ticket in a few words, like “Review pricing doc 1h urgent”. Notes and follow-ups stay with it.",
  },
  {
    title: "Give it a time",
    text: "Daybook looks at your calendar and suggests a free slot, so urgent work lands where you can do it.",
  },
  {
    title: "Move it without guilt",
    text: "Plans change. Drag work to later and Daybook keeps the history, so nothing gets lost.",
  },
];

/** Public landing page (DB-20). Signed-in visitors see "Open Daybook" instead of "Sign in". */
export default async function HomePage() {
  const session = await auth();
  const signedIn = Boolean(session?.user?.id);
  const primaryHref = signedIn ? "/app" : "/signin";

  return (
    <div className="bg-canvas text-ink min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/" aria-label="Daybook home">
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-4">
          <a href="#how" className="text-muted hover:text-ink hidden rounded-lg px-2 py-2 sm:block">
            How it works
          </a>
          <a
            href="#pricing"
            className="text-muted hover:text-ink hidden rounded-lg px-2 py-2 sm:block"
          >
            Pricing
          </a>
          <Link
            href={primaryHref}
            className="text-brand-text hover:bg-surface-2 rounded-lg px-3 py-2 font-semibold"
          >
            {signedIn ? "Open Daybook" : "Sign in"}
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-10 pb-20 sm:px-10 lg:min-h-[70dvh] lg:grid-cols-[1.1fr_1fr] lg:pt-0">
          <div className="flex flex-col items-start gap-6">
            <span className="bg-accent text-accent-ink rounded-full px-3 py-1 text-xs font-semibold">
              Your work day, planned by time
            </span>
            <h1 className="font-display text-[44px] leading-[1.05] font-bold tracking-tight sm:text-6xl">
              Know what to work on, and when.
            </h1>
            <p className="text-muted max-w-xl text-lg leading-relaxed">
              Daybook brings your tickets, notes and calendar into one calm day plan. It finds free
              time, shows what&apos;s urgent, and keeps track when work moves.
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-6">
              <Link
                href={primaryHref}
                className="bg-brand inline-flex h-12 items-center justify-center rounded-xl px-7 text-[15px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                {signedIn ? "Open Daybook" : "Get started free"}
              </Link>
              <a
                href="#how"
                className="text-brand-text inline-flex h-12 items-center justify-center text-[15px] font-semibold"
              >
                See how it works
              </a>
            </div>
            <p className="text-muted text-xs">
              Free while in beta. Sign in with Google or an email link.
            </p>
          </div>
          <div className="flex justify-center lg:justify-end">
            <DayPreview />
          </div>
        </section>

        <section id="how" className="bg-surface border-line scroll-mt-6 border-y">
          <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10">
            <h2 className="font-display text-3xl font-bold tracking-tight">How it works</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {steps.map((step, i) => (
                <li key={step.title} className="flex flex-col gap-2">
                  <span className="bg-accent text-accent-ink grid size-8 place-items-center rounded-full text-sm font-bold">
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="text-muted leading-relaxed">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-6 px-6 py-16 sm:px-10">
          <div className="bg-surface border-line flex flex-col items-start gap-4 rounded-3xl border p-8 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-2xl font-bold tracking-tight">Free while in beta</h2>
              <p className="text-muted">
                Every feature, no card needed. We&apos;ll tell you well before anything changes.
              </p>
            </div>
            <Link
              href={primaryHref}
              className="bg-brand inline-flex h-12 shrink-0 items-center justify-center rounded-xl px-7 text-[15px] font-semibold text-white transition hover:brightness-110"
            >
              {signedIn ? "Open Daybook" : "Get started free"}
            </Link>
          </div>
        </section>
      </main>

      <footer className="text-muted mx-auto max-w-6xl px-6 pb-10 text-xs sm:px-10">
        © {new Date().getFullYear()} Daybook
      </footer>
    </div>
  );
}
