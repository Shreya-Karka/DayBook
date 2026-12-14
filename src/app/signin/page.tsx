import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";
import { safeNextPath } from "@/server/auth/redirect";
import { isEmailSignInEnabled } from "@/server/auth/email-link";
import { isDemoSignInEnabled, isGoogleSignInEnabled } from "@/server/auth/sign-in-options";
import { Icon } from "@/components/ui/Icon";
import { AuthBadge, AuthShell, AuthText, AuthTitle } from "@/features/auth/components/AuthShell";
import { DemoButton } from "@/features/auth/components/DemoButton";
import { GoogleButton } from "@/features/auth/components/GoogleButton";
import { EmailLinkForm, OrDivider } from "@/features/auth/components/EmailLinkForm";
import { isExpiredLinkError, signInErrorMessage } from "@/features/auth/auth-errors";

export const metadata: Metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const { next, error } = await searchParams;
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
        <AuthTitle>That link has expired</AuthTitle>
        <AuthText>
          Sign-in links work once and stop working after 10 minutes. Get a fresh one below.
        </AuthText>
        {emailEnabled && <EmailLinkForm next={target} label="Send a new link" />}
        {emailEnabled && googleEnabled && <OrDivider />}
        {googleEnabled && <GoogleButton next={target} />}
      </AuthShell>
    );
  }

  const errorMessage = signInErrorMessage(error);

  return (
    <AuthShell>
      <AuthTitle>Sign in to Daybook</AuthTitle>
      <AuthText>
        {emailEnabled && googleEnabled
          ? "No password needed. We'll email you a link, or you can use Google."
          : emailEnabled
            ? "No password needed. We'll email you a link."
            : googleEnabled
              ? "No password needed. Continue with your Google account."
              : demoEnabled
                ? "Sign-in with Google and email isn't set up here yet. You can try the demo."
                : "Sign-in isn't set up on this server yet."}
      </AuthText>
      {errorMessage && (
        <p role="alert" className="bg-urgent-soft text-ink rounded-xl px-4 py-3 text-sm">
          {errorMessage}
        </p>
      )}
      {emailEnabled && <EmailLinkForm next={target} />}
      {emailEnabled && googleEnabled && <OrDivider />}
      {googleEnabled && <GoogleButton next={target} />}
      {demoEnabled && (emailEnabled || googleEnabled) && <OrDivider />}
      {demoEnabled && <DemoButton />}
      {(emailEnabled || googleEnabled) && (
        <p className="text-muted text-xs leading-relaxed">
          By continuing you agree to Daybook&apos;s Terms and Privacy Policy.
        </p>
      )}
    </AuthShell>
  );
}
