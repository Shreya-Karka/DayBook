import { Wordmark } from "@/components/ui/Logo";

/**
 * Temporary home page so the app shows something from day one (DB-14).
 * DB-20 replaces it with the real landing page.
 */
export default function HomePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Wordmark />
        <p className="text-muted">Plan your work by time and urgency. Coming soon.</p>
      </div>
    </main>
  );
}
