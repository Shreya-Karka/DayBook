import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Icon } from "@/components/ui/Icon";
import { AuthBadge, AuthShell, AuthText, AuthTitle } from "@/features/auth/components/AuthShell";
import { EMAIL_HINT_COOKIE, parseEmail } from "@/server/auth/email-link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("checkEmail") };
}

/** Auth.js sends people here after it emails the sign-in link. */
export default async function CheckEmailPage() {
  // Only ever show a value that is still a valid address.
  const email = parseEmail((await cookies()).get(EMAIL_HINT_COOKIE)?.value);
  const t = await getTranslations("signIn");

  return (
    <AuthShell>
      <AuthBadge>
        <Icon name="mail" />
      </AuthBadge>
      <AuthTitle>{t("checkTitle")}</AuthTitle>
      <AuthText>
        {email
          ? t.rich("checkTextTo", {
              email,
              strong: (chunks) => <strong className="text-ink font-semibold">{chunks}</strong>,
            })
          : t("checkTextInbox")}
      </AuthText>
      <p className="text-muted text-sm leading-relaxed">
        {t.rich("cantFind", {
          link: (chunks) => (
            <Link
              href="/signin"
              className="text-brand-text font-semibold underline-offset-2 hover:underline"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
    </AuthShell>
  );
}
