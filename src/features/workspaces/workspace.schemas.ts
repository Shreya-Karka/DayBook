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
