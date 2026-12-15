import Link from "next/link";
import { Wordmark } from "@/components/ui/Logo";
import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center gap-5 text-center">
        <Wordmark />
        <h1 className="font-display text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted">{t("text")}</p>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-xl bg-accent px-5 font-semibold text-accent-ink"
        >
          {t("back")}
        </Link>
      </div>
    </main>
  );
}
