import type { TicketPriority, TicketStatus } from "@/features/tickets/ticket.types";
import { parseCsv } from "./csv";
import { IMPORT_MAX_ROWS, type ImportProblemDto, type ImportRowDto } from "./import.types";

/**
 * Reads a Jira CSV export into Daybook tickets (DB-228). Pure: no database,
 * so every rule here has a unit test. The service decides which rows are
 * new; this only reads the file.
 */

/** Why the whole file can't be used. Each has a sentence under errors.import. */
export type FileProblem = "empty" | "notJira" | "tooManyRows" | "badQuotes";

export type ReadResult =
  | { ok: true; rows: ImportRowDto[]; problems: ImportProblemDto[] }
  | { ok: false; problem: FileProblem };

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 10_000;
const JIRA_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;

/**
 * Jira's own priority names, plus the older ones some sites still use.
 * Anything else, like a custom priority, becomes Medium.
 */
const PRIORITIES: Record<string, TicketPriority> = {
  highest: "URGENT",
  blocker: "URGENT",
  critical: "URGENT",
  high: "HIGH",
  major: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
  lowest: "LOW",
  minor: "LOW",
  trivial: "LOW",
};

export function mapPriority(value: string): TicketPriority {
  return PRIORITIES[value.trim().toLowerCase()] ?? "MEDIUM";
}

/**
 * Jira statuses are set per site, but every one belongs to a status category:
 * To Do, In Progress or Done. Use the category when the export has it, and
 * otherwise go by the common status names.
 */
export function mapStatus(status: string, category = ""): TicketStatus {
  const cat = category.trim().toLowerCase();
  if (cat === "done" || cat === "complete") return "DONE";
  if (cat === "in progress") return "IN_PROGRESS";
  if (cat === "to do" || cat === "new") return "TODO";

  const s = status.trim().toLowerCase();
  if (/^(done|closed|resolved|complete|completed|won't do|wont do|cancelled|canceled)$/.test(s)) {
    return "DONE";
  }
  if (/(progress|review|testing|doing|qa)/.test(s)) return "IN_PROGRESS";
  return "TODO";
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Reads a due date as Jira writes it ("15/Dec/26", "15/Dec/26 9:00 AM") or as
 * an ISO day ("2026-12-15"). Returns YYYY-MM-DD, "" for no date, or null when
 * the text isn't a date this can read.
 */
export function readDueDate(value: string): string | null {
  const text = value.trim();
  if (text === "") return "";

  let year: number;
  let month: number;
  let day: number;
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(text);
  const jira = /^(\d{1,2})\/([A-Za-z]{3})\/(\d{2}|\d{4})(?:\s.*)?$/.exec(text);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (jira) {
    day = Number(jira[1]);
    month = MONTHS.indexOf((jira[2] ?? "").toLowerCase()) + 1;
    year = Number(jira[3]);
    if ((jira[3] ?? "").length === 2) year += 2000;
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/** Every column whose header matches one of the names, ignoring case. */
function columns(header: string[], ...names: string[]): number[] {
  const wanted = names.map((n) => n.toLowerCase());
  return header.flatMap((h, i) => (wanted.includes(h.trim().toLowerCase()) ? [i] : []));
}

/**
 * Daybook tickets have no labels yet, so labels are kept at the end of the
 * description, where they can still be searched and read.
 */
function withLabels(description: string, labels: string[]): string {
  const text = description.trim();
  if (labels.length === 0) return text;
  const line = `Labels: ${labels.join(", ")}`;
  return text === "" ? line : `${text}\n\n${line}`;
}

export function readJiraCsv(text: string): ReadResult {
  const table = parseCsv(text);
  if (table === null) return { ok: false, problem: "badQuotes" };
  const [header, ...body] = table;
  if (!header || body.length === 0) return { ok: false, problem: "empty" };

  const [summaryCol] = columns(header, "Summary");
  const [keyCol] = columns(header, "Issue key", "Key");
  if (summaryCol === undefined || keyCol === undefined) return { ok: false, problem: "notJira" };
  if (body.length > IMPORT_MAX_ROWS) return { ok: false, problem: "tooManyRows" };

  const [descriptionCol] = columns(header, "Description");
  const [priorityCol] = columns(header, "Priority");
  const [statusCol] = columns(header, "Status");
  const [categoryCol] = columns(header, "Status Category");
  const [dueCol] = columns(header, "Due date", "Due");
  // Jira writes one "Labels" column per label, so a row can have several.
  const labelCols = columns(header, "Labels");

  const cell = (row: string[], col: number | undefined) =>
    col === undefined ? "" : (row[col] ?? "");

  const rows: ImportRowDto[] = [];
  const problems: ImportProblemDto[] = [];
  const seen = new Set<string>();

  body.forEach((row, i) => {
    const line = i + 2;
    const rawKey = cell(row, keyCol).trim().toUpperCase();
    const key = rawKey === "" ? null : rawKey;
    const title = cell(row, summaryCol).trim();
    const due = readDueDate(cell(row, dueCol));

    let reason: ImportProblemDto["reason"] | null = null;
    if (!key) reason = "noKey";
    else if (!JIRA_KEY.test(key)) reason = "badKey";
    else if (seen.has(key)) reason = "duplicateKey";
    else if (title === "") reason = "noSummary";
    else if (due === null) reason = "badDueDate";
    if (reason || !key || due === null) {
      problems.push({ line, key, reason: reason ?? "noKey" });
      return;
    }

    seen.add(key);
    const labels = labelCols.map((c) => cell(row, c).trim()).filter((l) => l !== "");
    rows.push({
      line,
      key,
      title: title.slice(0, TITLE_MAX),
      description: withLabels(cell(row, descriptionCol), labels).slice(0, DESCRIPTION_MAX),
      priority: mapPriority(cell(row, priorityCol)),
      status: mapStatus(cell(row, statusCol), cell(row, categoryCol)),
      dueDate: due === "" ? null : due,
    });
  });

  return { ok: true, rows, problems };
}
