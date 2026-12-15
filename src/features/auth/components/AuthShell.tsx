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
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-[72px] items-center px-6 sm:px-16">
        <Link href="/" aria-label={t("home")}>
          <Wordmark />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-6 pb-16 sm:items-center sm:pt-0">
        <div className="sm:bg-surface sm:border-line flex w-full max-w-[440px] flex-col gap-5 pt-8 sm:rounded-3xl sm:border sm:p-10 sm:shadow-[var(--shadow)]">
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
