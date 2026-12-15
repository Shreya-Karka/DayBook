import { signInWithEmail } from "@/server/auth/actions";
import { useTranslations } from "next-intl";

/** "Email me a sign-in link". A plain form, so it works before JavaScript loads. */
export function EmailLinkForm({ next, label }: { next?: string; label?: string }) {
  const t = useTranslations("signIn");
  return (
    <form action={signInWithEmail} className="flex flex-col gap-3">
      {next && <input type="hidden" name="next" value={next} />}
      <label htmlFor="email" className="text-ink text-sm font-semibold">
        {t("email")}
      </label>
      <input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder={t("emailPlaceholder")}
        className="bg-surface border-line text-ink placeholder:text-muted focus-visible:ring-brand h-12 rounded-xl border px-4 text-[15px] outline-none focus-visible:ring-2"
      />
      <button
        type="submit"
        className="bg-brand inline-flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
      >
        {label ?? t("emailMe")}
      </button>
    </form>
  );
}

/** Thin "or" line between the two ways to sign in. */
export function OrDivider() {
  const t = useTranslations("signIn");
  return (
    <div className="text-muted flex items-center gap-3 text-xs font-medium" aria-hidden="true">
      <span className="bg-line h-px flex-1" />
      {t("or")}
      <span className="bg-line h-px flex-1" />
    </div>
  );
}
