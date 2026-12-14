import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Icon } from "@/components/ui/Icon";
import { AuthBadge, AuthShell, AuthText, AuthTitle } from "@/features/auth/components/AuthShell";
import { EMAIL_HINT_COOKIE, parseEmail } from "@/server/auth/email-link";

export const metadata: Metadata = { title: "Check your email" };

/** Auth.js sends people here after it emails the sign-in link. */
export default async function CheckEmailPage() {
  // Only ever show a value that is still a valid address.
  const email = parseEmail((await cookies()).get(EMAIL_HINT_COOKIE)?.value);

  return (
    <AuthShell>
      <AuthBadge>
        <Icon name="mail" />
      </AuthBadge>
      <AuthTitle>Check your email</AuthTitle>
      <AuthText>
        We sent a sign-in link to{" "}
        {email ? <strong className="text-ink font-semibold">{email}</strong> : "your inbox"}. It
        works once and expires in 10 minutes.
      </AuthText>
      <p className="text-muted text-sm leading-relaxed">
        Can&apos;t find it? Look in spam, or{" "}
        <Link
          href="/signin"
          className="text-brand-text font-semibold underline-offset-2 hover:underline"
        >
          try again
        </Link>
        .
      </p>
    </AuthShell>
  );
}
