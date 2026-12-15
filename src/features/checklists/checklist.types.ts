/**
 * Checklist types shared by the browser and the server (DB-200). No Prisma
 * or server-only imports here.
 */

/** The most items one ticket's checklist can hold. */
export const MAX_CHECKLIST_ITEMS = 50;
/** The longest an item's text can be. */
export const MAX_ITEM_LENGTH = 200;

export interface ChecklistItemDto {
  id: string;
  ticketId: string;
  text: string;
  done: boolean;
  position: number;
}
