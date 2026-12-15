import { apiFetch, jsonBody } from "@/lib/http-client";
import type { TicketDto } from "@/features/tickets/ticket.types";
import type { AddItemInput, UpdateItemInput } from "./checklist.schemas";
import type { ChecklistItemDto } from "./checklist.types";

/** Browser-side client for the checklist endpoints (DB-200). */
export const checklistKeys = {
  list: (ticketId: string) => `/api/tickets/${ticketId}/checklist`,
};

export const checklistApi = {
  add: (ticketId: string, input: AddItemInput) =>
    apiFetch<ChecklistItemDto>(checklistKeys.list(ticketId), {
      method: "POST",
      body: jsonBody(input),
    }),

  update: (itemId: string, input: UpdateItemInput) =>
    apiFetch<ChecklistItemDto>(`/api/checklist-items/${itemId}`, {
      method: "PATCH",
      body: jsonBody(input),
    }),

  remove: (itemId: string) =>
    apiFetch<void>(`/api/checklist-items/${itemId}`, { method: "DELETE" }),

  reorder: (ticketId: string, ids: string[]) =>
    apiFetch<ChecklistItemDto[]>(`${checklistKeys.list(ticketId)}/order`, {
      method: "PUT",
      body: jsonBody({ ids }),
    }),

  toFollowUp: (itemId: string) =>
    apiFetch<TicketDto>(`/api/checklist-items/${itemId}/follow-up`, { method: "POST" }),
};
