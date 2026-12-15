import { signInAsDemo } from "@/server/auth/actions";
import { useTranslations } from "next-intl";

/**
 * "Try the demo" (DB-46). Only shown in the test env, when the server allows
 * it. Signs in as a shared demo person with sample tickets.
 */
export function DemoButton() {
  const t = useTranslations("signIn");
  return (
    <form action={signInAsDemo} className="flex flex-col gap-2">
      <button
        type="submit"
        className="bg-brand inline-flex h-12 w-full items-center justify-center rounded-xl text-[15px] font-semibold text-white transition hover:opacity-90 active:scale-[0.98]"
      >
        {t("demo")}
      </button>
      <p className="text-muted text-center text-xs">{t("demoNote")}</p>
    </form>
  );
}
