import type { Metadata } from "next";
import { CalendarConnection } from "@/features/calendar/components/CalendarConnection";
import { SettingsForm } from "@/features/settings/components/SettingsForm";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.titles");
  return { title: t("settings") };
}

/** Your working days, hours and time zone. They belong to you, not the workspace. */
export default function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted text-sm">These apply to you in every workspace.</p>
      </div>
      <SettingsForm />
      <CalendarConnection />
    </section>
  );
}
