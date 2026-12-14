import { apiFetch, jsonBody } from "@/lib/http-client";
import type { CreateTicketInput, UpdateTicketInput } from "./ticket.schemas";
import type { NoteDto, TicketDto } from "./ticket.types";

/**
 * Browser-side client for the ticket endpoints. Components never build URLs
 * themselves; they call these functions (and use the *Key helpers as SWR
 * cache keys), so an endpoint change happens in one place.
 */

const enc = encodeURIComponent;

export const ticketKeys = {
  active: (workspaceId: string) => `/api/workspaces/${workspaceId}/tickets?scope=active`,
  range: (workspaceId: string, from: Date, to: Date) =>
    `/api/workspaces/${workspaceId}/tickets?scope=range&from=${enc(from.toISOString())}&to=${enc(to.toISOString())}`,
  /** Matches every ticket list of a workspace, for cache updates. */
  anyList: (workspaceId: string) => (key: unknown) =>
    typeof key === "string" && key.startsWith(`/api/workspaces/${workspaceId}/tickets`),
  detail: (ticketId: string) => `/api/tickets/${ticketId}`,
};

export const ticketApi = {
  create: (workspaceId: string, input: CreateTicketInput) =>
    apiFetch<TicketDto>(`/api/workspaces/${workspaceId}/tickets`, {
      method: "POST",
      body: jsonBody(input),
    }),

  update: (ticketId: string, input: UpdateTicketInput) =>
    apiFetch<TicketDto>(`/api/tickets/${ticketId}`, { method: "PATCH", body: jsonBody(input) }),

  remove: (ticketId: string) => apiFetch<void>(`/api/tickets/${ticketId}`, { method: "DELETE" }),

  /** Brings back a ticket deleted in the last day (the Undo after a delete). */
  restore: (ticketId: string) =>
    apiFetch<TicketDto>(`/api/tickets/${ticketId}/restore`, { method: "POST" }),

  addNote: (ticketId: string, body: string) =>
    apiFetch<NoteDto>(`/api/tickets/${ticketId}/notes`, {
      method: "POST",
      body: jsonBody({ body }),
    }),

  updateNote: (noteId: string, body: string) =>
    apiFetch<NoteDto>(`/api/notes/${noteId}`, { method: "PATCH", body: jsonBody({ body }) }),

  removeNote: (noteId: string) => apiFetch<void>(`/api/notes/${noteId}`, { method: "DELETE" }),

  addFollowUp: (ticketId: string, input: Omit<CreateTicketInput, "parentId">) =>
    apiFetch<TicketDto>(`/api/tickets/${ticketId}/follow-ups`, {
      method: "POST",
      body: jsonBody(input),
    }),
};
