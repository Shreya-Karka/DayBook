"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import useSWR from "swr";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { fetcher } from "@/lib/http-client";
import { workspaceApi } from "@/features/workspaces/workspace.api";
import type { WorkspaceDto } from "@/features/workspaces/workspace.types";
import { useDismiss } from "../use-dismiss";
import { useTranslations } from "next-intl";

/** The workspace name in the top bar. Opens a list to switch, or add a new one. */
export function WorkspaceSwitcher({
  current,
  initial,
}: {
  current: WorkspaceDto;
  initial: WorkspaceDto[];
}) {
  const router = useRouter();
  const toast = useToast();
  const t = useTranslations();
  const { data: workspaces = initial, mutate } = useSWR<WorkspaceDto[]>(
    "/api/workspaces",
    fetcher,
    { fallbackData: initial },
  );
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setCreating(false);
  }, []);
  useDismiss(open, ref, close);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      const ws = await workspaceApi.create({ name: name.trim() });
      await mutate([...workspaces, ws], { revalidate: false });
      setName("");
      close();
      router.push(`/app/${ws.id}`);
    } catch (err) {
      toast({
        message: err instanceof Error && err.message ? err.message : t("shell.workspace.addFailed"),
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t("shell.workspace.switch", { name: current.name })}
        className="text-brand-ink flex h-11 max-w-48 items-center sm:h-10 gap-1.5 rounded-xl px-2.5 text-[15px] font-semibold transition hover:bg-white/10"
      >
        <span className="truncate">{current.name}</span>
        <Icon name="chevronDown" size={16} className="shrink-0 opacity-70" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="border-line bg-surface text-ink shadow-card absolute top-12 left-0 z-50 w-72 rounded-2xl border p-2"
          >
            <p className="text-muted px-2 pt-1 pb-2 text-xs font-semibold tracking-wide uppercase">
              {t("shell.workspace.heading")}
            </p>
            <ul className="max-h-72 overflow-y-auto">
              {workspaces.map((ws) => (
                <li key={ws.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close();
                      if (ws.id !== current.id) router.push(`/app/${ws.id}`);
                    }}
                    className={cn(
                      "hover:bg-surface-2 flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition",
                      ws.id === current.id && "bg-surface-2",
                    )}
                  >
                    <span className="bg-brand text-brand-ink grid h-8 min-w-8 place-items-center rounded-lg px-1 text-[11px] font-bold">
                      {ws.key}
                    </span>
                    <span className="flex-1 truncate font-medium">{ws.name}</span>
                    {ws.id === current.id && (
                      <Icon name="check" size={16} className="text-medium" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-line mt-1 border-t pt-2">
              {creating ? (
                <form onSubmit={create} className="flex gap-2 p-1">
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("shell.workspace.namePlaceholder")}
                    maxLength={60}
                    aria-label={t("shell.workspace.nameLabel")}
                    className="border-line bg-surface-2 focus:border-accent focus:ring-accent h-11 min-w-0 sm:h-10 flex-1 rounded-xl border px-3 text-sm outline-none focus:ring-2"
                  />
                  <button
                    type="submit"
                    disabled={saving || !name.trim()}
                    className="bg-accent text-accent-ink h-11 rounded-xl sm:h-10 px-3 text-sm font-semibold disabled:opacity-50"
                  >
                    {t("common.add")}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="text-muted hover:bg-surface-2 hover:text-ink flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium transition"
                >
                  <Icon name="plus" size={16} /> {t("shell.workspace.new")}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
