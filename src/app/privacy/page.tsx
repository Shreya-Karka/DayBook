import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage, LegalSection, contactText } from "@/features/legal/components/LegalPage";
import { GOOGLE_USER_DATA_POLICY, PRIVACY_SECTIONS } from "@/features/legal/legal.config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.privacy");
  return { title: `${t("title")} · Daybook`, description: t("description") };
}

/** Public privacy policy (DB-220), linked from Google's sign-in screen. */
export default async function PrivacyPage() {
  const [t, contact] = await Promise.all([getTranslations("legal.privacy"), contactText()]);
  return (
    <LegalPage title={t("title")} intro={t("intro")}>
      {PRIVACY_SECTIONS.map((key) => (
        <LegalSection key={key} title={t(`sections.${key}.title`)}>
          {t(`sections.${key}.text`, { contact })}
          {key === "google" && (
            <>
              {" "}
              <a
                href={GOOGLE_USER_DATA_POLICY}
                className="text-brand-text underline"
                target="_blank"
                rel="noreferrer"
              >
                {t("policyLink")}
              </a>
            </>
          )}
        </LegalSection>
      ))}
    </LegalPage>
  );
}
