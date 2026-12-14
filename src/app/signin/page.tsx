import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";
import { safeNextPath } from "@/server/auth/redirect";
import { AuthShell, AuthText, AuthTitle } from "@/features/auth/components/AuthShell";
import { GoogleButton } from "@/features/auth/components/GoogleButton";
import { signInErrorMessage } from "@/features/auth/auth-errors";

export const metadata: Metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const { next, error } = await searchParams;
  const target = safeNextPath(next);

  // Already signed in: skip this screen.
  const session = await auth();
  if (session?.user?.id) redirect(target);

  const errorMessage = signInErrorMessage(error);

  return (
    <AuthShell>
      <AuthTitle>Sign in to Daybook</AuthTitle>
      <AuthText>No password needed. Continue with your Google account.</AuthText>
      {errorMessage && (
        <p role="alert" className="bg-urgent-soft text-ink rounded-xl px-4 py-3 text-sm">
          {errorMessage}
        </p>
      )}
      <GoogleButton next={target} />
      <p className="text-muted text-xs leading-relaxed">
        By continuing you agree to Daybook&apos;s Terms and Privacy Policy.
      </p>
    </AuthShell>
  );
}
