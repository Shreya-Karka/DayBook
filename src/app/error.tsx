"use client";

import { useEffect } from "react";

/** Last-resort screen if a page crashes. Offers a retry instead of a blank page. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight">Something went wrong</h1>
        <p className="text-muted">
          Nothing you saved is lost. Try again, and if it keeps happening, reload the page.
          {error.digest && (
            <span className="mt-2 block text-xs text-faint">Reference: {error.digest}</span>
          )}
        </p>
        <button
          type="button"
          onClick={reset}
          className="h-11 rounded-xl bg-accent px-5 font-semibold text-accent-ink"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
