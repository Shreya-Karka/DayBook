import { z } from "zod";
import { IMPORT_MAX_BYTES } from "./import.types";

/**
 * POST body for a Jira import. `save: false` only previews; `save: true`
 * creates the tickets. The size is checked again in bytes by the service;
 * this cap stops a huge body before it is read further.
 */
export const jiraImportSchema = z.object({
  csv: z.string().max(IMPORT_MAX_BYTES),
  save: z.boolean().default(false),
});

export type JiraImportInput = z.infer<typeof jiraImportSchema>;
