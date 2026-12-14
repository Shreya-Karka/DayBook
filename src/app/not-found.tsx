import Link from "next/link";
import { Wordmark } from "@/components/ui/Logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center gap-5 text-center">
        <Wordmark />
        <h1 className="font-display text-3xl font-bold tracking-tight">
          This page isn&apos;t here
        </h1>
        <p className="text-muted">The link may be old, or the page may belong to someone else.</p>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-xl bg-accent px-5 font-semibold text-accent-ink"
        >
          Back to Daybook
        </Link>
      </div>
    </main>
  );
}
