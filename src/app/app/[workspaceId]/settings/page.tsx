import type { Metadata } from "next";
import { SettingsForm } from "@/features/settings/components/SettingsForm";

export const metadata: Metadata = { title: "Settings" };

/** Your working days, hours and time zone. They belong to you, not the workspace. */
export default function SettingsPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted text-sm">These apply to you in every workspace.</p>
      </div>
      <SettingsForm />
    </section>
  );
}
