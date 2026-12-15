import { z } from "zod";
import { MAX_CHECKLIST_ITEMS, MAX_ITEM_LENGTH } from "./checklist.types";

const text = z.string().trim().min(1, "An item can't be empty.").max(MAX_ITEM_LENGTH);

/** Add an item. position and done are only sent by Undo, to put a deleted item back. */
export const addItemSchema = z
  .object({
    text,
    done: z.boolean().optional(),
    position: z.number().int().min(0).max(MAX_CHECKLIST_ITEMS).optional(),
  })
  .strict();
export type AddItemInput = z.infer<typeof addItemSchema>;

export const updateItemSchema = z
  .object({ text, done: z.boolean() })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Send at least one field to change.");
export type UpdateItemInput = z.infer<typeof updateItemSchema>;

/** The new order: every item id of the ticket, once each. */
export const reorderSchema = z
  .object({ ids: z.array(z.string().min(1)).max(MAX_CHECKLIST_ITEMS) })
  .strict();
export type ReorderInput = z.infer<typeof reorderSchema>;
