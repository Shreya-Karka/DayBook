import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage, LegalSection } from "@/features/legal/components/LegalPage";
import { TERMS_SECTIONS } from "@/features/legal/legal.config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.terms");
  return { title: `${t("title")} · Daybook`, description: t("description") };
}

/** Public terms of service (DB-220), linked from Google's sign-in screen. */
export default async function TermsPage() {
  const t = await getTranslations("legal.terms");
  return (
    <LegalPage title={t("title")} intro={t("intro")}>
      {TERMS_SECTIONS.map((key) => (
        <LegalSection key={key} title={t(`sections.${key}.title`)}>
          {t(`sections.${key}.text`)}
        </LegalSection>
      ))}
    </LegalPage>
  );
}
