"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { apiFetch, fetcher } from "@/lib/http-client";
import { connectGoogleCalendar } from "../calendar.actions";
import { calendarStatusKey, type CalendarConnectionDto } from "../calendar.types";

/** Every screen key that shows busy times or plans around them. */
const usesCalendar = (key: unknown) =>
  typeof key === "string" &&
  (key.startsWith("/api/calendar/") || key.startsWith("/api/me/") || key.includes("/suggestions"));

/**
 * The Calendar section in Settings (DB-39). Says in plain words whether
 * Google Calendar is connected and offers Connect or Disconnect. Daybook only
 * ever reads when you're busy, never what the meetings are.
 */
export function CalendarConnection() {
  const t = useTranslations("calendar.connection");
  const toast = useToast();
  const pathname = usePathname();
  const { mutate: mutateAll } = useSWRConfig();
  const { data, error, mutate } = useSWR<CalendarConnectionDto>(calendarStatusKey, fetcher);
  const [busy, setBusy] = useState(false);

  async function disconnect() {
    setBusy(true);
    try {
      const next = await apiFetch<CalendarConnectionDto>("/api/calendar/connection", {
        method: "DELETE",
      });
      await mutate(next, { revalidate: false });
      // Meetings disappear from Today, the calendar and the suggestions now.
      await mutateAll(usesCalendar);
      toast({ message: t("disconnected") });
    } catch {
      toast({ message: t("disconnectFailed") });
    } finally {
      setBusy(false);
    }
  }

  const state = data?.state ?? "not_connected";
  return (
    <section
      className="border-line bg-surface rounded-2xl border p-5"
      aria-labelledby="calendar-connection-title"
    >
      <h2 id="calendar-connection-title" className="font-display text-lg font-semibold">
        {t("title")}
      </h2>
      <p className="text-muted mb-4 text-sm">{t("hint")}</p>

      {error ? (
        <p className="text-sm" role="alert">
          {t("failed")}
        </p>
      ) : !data ? (
        <p className="text-muted text-sm">{t("loading")}</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm" data-testid="calendar-state">
            <span
              aria-hidden
              className={cn(
                "inline-block size-2.5 rounded-full",
                state === "connected"
                  ? "bg-brand"
                  : state === "reconnect_needed"
                    ? "bg-urgent"
                    : "bg-line",
              )}
            />
            {t(`state.${state}`)}
          </p>
          {state === "connected" ? (
            <Button variant="secondary" size="sm" onClick={disconnect} disabled={busy}>
              {busy ? t("disconnecting") : t("disconnect")}
            </Button>
          ) : data.canConnect ? (
            <form action={connectGoogleCalendar}>
              <input type="hidden" name="next" value={pathname} />
              <Button type="submit" variant="primary" size="sm">
                {state === "reconnect_needed" ? t("reconnect") : t("connect")}
              </Button>
            </form>
          ) : (
            <p className="text-muted text-sm">{t("notSetUp")}</p>
          )}
        </div>
      )}
    </section>
  );
}
