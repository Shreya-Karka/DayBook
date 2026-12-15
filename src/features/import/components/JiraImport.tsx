"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState, type ChangeEvent } from "react";
import { useSWRConfig } from "swr";
import { Button } from "@/components/ui/Button";
import { apiFetch, ApiError, jsonBody } from "@/lib/http-client";
import { workspaceHref } from "@/features/shell/shell.types";
import {
  IMPORT_MAX_BYTES,
  jiraImportUrl,
  type ImportPreviewDto,
  type ImportResultDto,
} from "../import.types";

/** Rows shown in the preview table; the rest are counted. */
const SHOWN = 20;

type State =
  | { step: "choose" }
  | { step: "reading" }
  | { step: "preview"; csv: string; preview: ImportPreviewDto; saving: boolean }
  | { step: "done"; result: ImportResultDto };

/**
 * Import from Jira in Settings (DB-228). Pick a CSV export, see what will be
 * added and which rows can't be read, then add the new tickets all at once.
 * Nothing is saved until the person presses Add.
 */
export function JiraImport({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations("import");
  const tTickets = useTranslations("tickets");
  const format = useFormatter();
  const { mutate } = useSWRConfig();
  const titleId = useId();
  const [state, setState] = useState<State>({ step: "choose" });
  const [error, setError] = useState<string | null>(null);

  const messageOf = (err: unknown, fallback: string) =>
    err instanceof ApiError && err.message ? err.message : fallback;

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // The same file can be picked again.
    if (!file) return;
    setError(null);
    if (file.size > IMPORT_MAX_BYTES) {
      // Checked here too, so a big file isn't sent at all.
      setError(t("failed"));
      setState({ step: "choose" });
      return;
    }
    setState({ step: "reading" });
    try {
      const csv = await file.text();
      const preview = await apiFetch<ImportPreviewDto>(jiraImportUrl(workspaceId), {
        method: "POST",
        body: jsonBody({ csv, save: false }),
      });
      setState({ step: "preview", csv, preview, saving: false });
    } catch (err) {
      setError(messageOf(err, t("failed")));
      setState({ step: "choose" });
    }
  }

  async function save() {
    if (state.step !== "preview") return;
    setError(null);
    setState({ ...state, saving: true });
    try {
      const result = await apiFetch<ImportResultDto>(jiraImportUrl(workspaceId), {
        method: "POST",
        body: jsonBody({ csv: state.csv, save: true }),
      });
      // Every screen of this workspace shows the new tickets now.
      await mutate(
        (key) => typeof key === "string" && key.startsWith(`/api/workspaces/${workspaceId}/`),
      );
      setState({ step: "done", result });
    } catch (err) {
      setError(messageOf(err, t("saveFailed")));
      setState({ ...state, saving: false });
    }
  }

  const due = (day: string | null) =>
    day
      ? format.dateTime(new Date(`${day}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" })
      : t("noDue");

  const picker = (
    <label className="bg-surface-2 text-ink hover:bg-surface-3 border-line inline-flex min-h-11 cursor-pointer items-center self-start rounded-xl border px-4 text-sm font-medium has-[input:focus-visible]:outline-accent has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 sm:min-h-9">
      {state.step === "preview" ? t("another") : t("choose")}
      <input
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        disabled={state.step === "reading" || (state.step === "preview" && state.saving)}
        onChange={(e) => void choose(e)}
      />
    </label>
  );

  return (
    <section className="border-line bg-surface rounded-2xl border p-5" aria-labelledby={titleId}>
      <h2 id={titleId} className="font-display text-lg font-semibold">
        {t("title")}
      </h2>
      <p className="text-muted text-sm">{t("hint")}</p>
      <p className="text-faint mb-4 text-sm">{t("howTo")}</p>

      <div className="flex flex-col gap-4">
        {state.step !== "done" && picker}

        {state.step === "reading" && (
          <p role="status" className="text-muted text-sm">
            {t("reading")}
          </p>
        )}

        {error && (
          <p role="alert" className="bg-urgent-soft text-urgent rounded-xl px-4 py-3 text-sm">
            {error}
          </p>
        )}

        {state.step === "preview" && (
          <Preview
            preview={state.preview}
            due={due}
            priorityName={(p) => tTickets(`priority.${p}`)}
            statusName={(s) => tTickets(`status.${s}`)}
          />
        )}

        {state.step === "preview" && state.preview.newTickets.length > 0 && (
          <Button
            variant="primary"
            className="self-start"
            disabled={state.saving}
            onClick={() => void save()}
          >
            {state.saving ? t("saving") : t("save", { count: state.preview.newTickets.length })}
          </Button>
        )}

        {state.step === "done" && (
          <div role="status" className="bg-success-soft flex flex-col gap-3 rounded-xl px-4 py-3">
            <p className="text-sm font-semibold">{t("added", { count: state.result.created })}</p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={workspaceHref(workspaceId, "board")}
                className="bg-accent text-accent-ink inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium sm:min-h-9"
              >
                {t("openBoard")}
              </Link>
              <Button size="sm" onClick={() => setState({ step: "choose" })}>
                {t("choose")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Preview({
  preview,
  due,
  priorityName,
  statusName,
}: {
  preview: ImportPreviewDto;
  due: (day: string | null) => string;
  priorityName: (p: ImportPreviewDto["newTickets"][number]["priority"]) => string;
  statusName: (s: ImportPreviewDto["newTickets"][number]["status"]) => string;
}) {
  const t = useTranslations("import");
  const { newTickets, alreadyHere, problems } = preview;
  const shown = newTickets.slice(0, SHOWN);
  const hasLabels = newTickets.some((r) => r.description.includes("Labels: "));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {newTickets.length > 0 ? t("newTickets", { count: newTickets.length }) : t("nothingNew")}
        </h3>
        {shown.length > 0 && (
          <div className="border-line overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="bg-surface-2 text-muted text-xs">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t("columns.key")}</th>
                  <th className="px-3 py-2 font-semibold">{t("columns.title")}</th>
                  <th className="px-3 py-2 font-semibold">{t("columns.priority")}</th>
                  <th className="px-3 py-2 font-semibold">{t("columns.status")}</th>
                  <th className="px-3 py-2 font-semibold">{t("columns.due")}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.key} className="border-line border-t">
                    <td className="text-faint px-3 py-2 font-mono text-xs whitespace-nowrap">
                      {row.key}
                    </td>
                    <td className="max-w-[16rem] truncate px-3 py-2">{row.title}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{priorityName(row.priority)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{statusName(row.status)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{due(row.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {newTickets.length > SHOWN && (
          <p className="text-muted text-sm">{t("more", { count: newTickets.length - SHOWN })}</p>
        )}
        {hasLabels && <p className="text-faint text-xs">{t("labelsNote")}</p>}
      </div>

      {alreadyHere.length > 0 && (
        <p className="text-muted text-sm">{t("alreadyHere", { count: alreadyHere.length })}</p>
      )}

      {problems.length > 0 && (
        <div className="bg-high-soft flex flex-col gap-2 rounded-xl px-4 py-3">
          <h3 className="text-sm font-semibold">
            {t("problemsTitle", { count: problems.length })}
          </h3>
          <ul className="flex flex-col gap-1 text-sm">
            {problems.map((p) => (
              <li key={p.line}>
                <span className="font-semibold">{t("line", { line: p.line })}</span>
                {p.key && <span className="text-muted font-mono text-xs"> {p.key}</span>}
                {": "}
                {t(`problems.${p.reason}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
