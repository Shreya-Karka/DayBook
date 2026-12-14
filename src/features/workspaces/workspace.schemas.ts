import { z } from "zod";

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1, "Name the workspace.").max(60),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,5}$/, "Use 2 to 5 letters, like OPS.")
    .optional(),
});
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

/** "Client work" -> "CW", "Job search" -> "JS", "Marketing" -> "MAR". */
export function deriveWorkspaceKey(name: string): string {
  const words = name.toUpperCase().match(/[A-Z]+/g) ?? [];
  if (words.length >= 2)
    return words
      .slice(0, 4)
      .map((w) => w[0])
      .join("");
  const word = words[0] ?? "WRK";
  return word.length >= 2 ? word.slice(0, 3) : "WRK";
}

/** The most workspaces one person can own. Keeps the sidebar usable and stops abuse. */
export const MAX_WORKSPACES_PER_USER = 20;

/**
 * Picks a key the person isn't using yet, so ticket ids like WRK-12 stay
 * clear. "WRK" taken -> "WRKA", then "WRKB", and so on.
 */
export function pickFreeKey(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  const stem = base.slice(0, 4);
  for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const candidate = stem + letter;
    if (!used.has(candidate)) return candidate;
  }
  // 27 clashes cannot happen while MAX_WORKSPACES_PER_USER is 20.
  throw new Error("No free workspace key left.");
}
