import type { ChecklistItem } from "@prisma/client";
import type { ChecklistItemDto } from "./checklist.types";

export function toItemDto(row: ChecklistItem): ChecklistItemDto {
  return {
    id: row.id,
    ticketId: row.ticketId,
    text: row.text,
    done: row.done,
    position: row.position,
  };
}
