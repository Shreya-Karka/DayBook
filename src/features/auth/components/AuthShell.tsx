import Link from "next/link";
import { Wordmark } from "@/components/ui/Logo";
import { useTranslations } from "next-intl";

/**
 * Frame shared by the sign-in screens: logo at the top, one centred card.
 * Matches the Figma page "Sprint 1 · Sign in". On phones the card loses its
 * border and fills the width, so the form feels native rather than boxed in.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      {/* The landing page's soft sage and coral, so both pages feel the same (DB-223). */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-0">
        <div className="bg-sage absolute -top-32 -left-24 size-[460px] rounded-full opacity-60 blur-3xl" />
        <div className="bg-coral absolute -right-32 -bottom-24 size-[380px] rounded-full opacity-20 blur-3xl" />
      </div>
      <header className="relative flex h-[72px] items-center px-6 sm:px-16">
        <Link href="/" aria-label={t("home")}>
          <Wordmark />
        </Link>
      </header>
      <main className="relative flex flex-1 items-start justify-center px-6 pb-16 sm:items-center sm:pt-0">
        <div className="sm:bg-surface sm:border-line relative flex w-full max-w-[440px] flex-col gap-5 overflow-hidden pt-8 sm:rounded-3xl sm:border sm:p-10 sm:shadow-[var(--shadow)]">
          <div
            aria-hidden
            className="from-accent via-sage to-coral absolute inset-x-0 top-0 hidden h-1.5 bg-gradient-to-r sm:block"
          />
          {children}
        </div>
      </main>
    </div>
  );
}

export function AuthTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="font-display text-[28px] font-bold tracking-tight">{children}</h1>;
}

export function AuthText({ children }: { children: React.ReactNode }) {
  return <p className="text-muted text-[15px] leading-relaxed">{children}</p>;
}

/** Round lime badge with an icon, used on "Check your email" and "Link expired". */
export function AuthBadge({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-accent text-accent-ink grid size-14 place-items-center rounded-full">
      {children}
    </div>
  );
}
