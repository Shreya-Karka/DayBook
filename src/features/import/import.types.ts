import type { TicketPriority, TicketStatus } from "@/features/tickets/ticket.types";

/** Largest file the import takes, and most rows in it (DB-228). */
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 500;

/** One Jira issue, read and mapped to Daybook's fields. */
export type ImportRowDto = {
  /** The row's line in the file, counting the header as line 1. */
  line: number;
  key: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  /** YYYY-MM-DD, or null when the issue has no due date. */
  dueDate: string | null;
};

/** Why a row couldn't be read. Each has its own sentence under import.problems. */
export type ImportProblemReason = "noSummary" | "noKey" | "badKey" | "badDueDate" | "duplicateKey";

export type ImportProblemDto = {
  line: number;
  key: string | null;
  reason: ImportProblemReason;
};

/** What an import would do, shown before anything is saved. */
export type ImportPreviewDto = {
  /** Issues that will become new tickets. */
  newTickets: ImportRowDto[];
  /** Jira keys already in this workspace from an earlier import: skipped. */
  alreadyHere: string[];
  /** Rows that couldn't be read: skipped, with the reason. */
  problems: ImportProblemDto[];
};

export type ImportResultDto = {
  created: number;
  alreadyHere: number;
  skipped: number;
};

export const jiraImportUrl = (workspaceId: string) => `/api/workspaces/${workspaceId}/import/jira`;
