import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";
import { safeNextPath } from "@/server/auth/redirect";
import { isEmailSignInEnabled } from "@/server/auth/email-link";
import { isDemoSignInEnabled, isGoogleSignInEnabled } from "@/server/auth/sign-in-options";
import { Icon } from "@/components/ui/Icon";
import { AuthBadge, AuthShell, AuthText, AuthTitle } from "@/features/auth/components/AuthShell";
import { DemoButton } from "@/features/auth/components/DemoButton";
import { LanguagePicker } from "@/features/auth/components/LanguagePicker";
import { GoogleButton } from "@/features/auth/components/GoogleButton";
import { EmailLinkForm, OrDivider } from "@/features/auth/components/EmailLinkForm";
import { isExpiredLinkError, signInErrorKey } from "@/features/auth/auth-errors";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("signIn") };
}

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const [{ next, error }, t] = await Promise.all([searchParams, getTranslations("signIn")]);
  const target = safeNextPath(next);

  // Already signed in: skip this screen.
  const session = await auth();
  if (session?.user?.id) redirect(target);

  const emailEnabled = isEmailSignInEnabled();
  const googleEnabled = isGoogleSignInEnabled();
  const demoEnabled = isDemoSignInEnabled();

  // An old or reused email link lands here. Give it its own calm screen.
  if (isExpiredLinkError(error)) {
    return (
      <AuthShell>
        <AuthBadge>
          <Icon name="clock" />
        </AuthBadge>
        <AuthTitle>{t("expiredTitle")}</AuthTitle>
        <AuthText>{t("expiredText")}</AuthText>
        {emailEnabled && <EmailLinkForm next={target} label={t("sendNewLink")} />}
        {emailEnabled && googleEnabled && <OrDivider />}
        {googleEnabled && <GoogleButton next={target} />}
      </AuthShell>
    );
  }

  const errorKey = signInErrorKey(error);

  return (
    <AuthShell>
      <AuthTitle>{t("title")}</AuthTitle>
      <AuthText>
        {t(
          emailEnabled && googleEnabled
            ? "intro.both"
            : emailEnabled
              ? "intro.email"
              : googleEnabled
                ? "intro.google"
                : demoEnabled
                  ? "intro.demo"
                  : "intro.none",
        )}
      </AuthText>
      {errorKey && (
        <p role="alert" className="bg-urgent-soft text-ink rounded-xl px-4 py-3 text-sm">
          {t(`errors.${errorKey}`)}
        </p>
      )}
      {emailEnabled && <EmailLinkForm next={target} />}
      {emailEnabled && googleEnabled && <OrDivider />}
      {googleEnabled && <GoogleButton next={target} />}
      {demoEnabled && (emailEnabled || googleEnabled) && <OrDivider />}
      {demoEnabled && <DemoButton />}
      <p className="text-muted text-xs leading-relaxed">
        {t.rich("terms", {
          terms: (chunks) => (
            <Link href="/terms" className="text-brand-text underline underline-offset-2">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/privacy" className="text-brand-text underline underline-offset-2">
              {chunks}
            </Link>
          ),
        })}
      </p>
      <LanguagePicker />
    </AuthShell>
  );
}
