import type { TicketDto } from "./ticket.types";

/**
 * A ticket's own link is the screen's address plus `?ticket=KEY`, like
 * `/app/abc/board?ticket=WRK-12`. The key (not the database id) goes in the
 * address so a person can read it and say it out loud. The link only works
 * for someone signed in who can open that workspace: the server checks that
 * when the screen loads its tickets, so the link itself grants nothing.
 */

export const TICKET_PARAM = "ticket";

/** Workspace prefixes are 2 to 5 letters (see workspace.schemas), then a number. */
const KEY_PATTERN = /^[A-Z]{2,5}-[1-9]\d{0,8}$/;

/** The ticket key in an address's query string, tidied up, or null if it isn't one. */
export function parseTicketParam(search: string): string | null {
  const raw = new URLSearchParams(search).get(TICKET_PARAM);
  if (!raw) return null;
  const key = raw.trim().toUpperCase();
  return KEY_PATTERN.test(key) ? key : null;
}

/**
 * The same address with the ticket set (or removed when key is null). Other
 * query values and the #hash are kept, so a filter in the address survives.
 */
export function withTicketParam(href: string, key: string | null): string {
  const url = new URL(href);
  if (key) url.searchParams.set(TICKET_PARAM, key);
  else url.searchParams.delete(TICKET_PARAM);
  return url.toString();
}

/** The ticket with this key in the list, matched without caring about case. */
export function findTicketByKey<T extends Pick<TicketDto, "key">>(
  tickets: readonly T[],
  key: string,
): T | undefined {
  const wanted = key.toUpperCase();
  return tickets.find((t) => t.key.toUpperCase() === wanted);
}

/** What to say when a link names a ticket that isn't in this workspace's list. */
export function missingTicketMessage(key: string): string {
  return `Couldn't open ${key}. It may have been deleted, finished more than two weeks ago, or be in another workspace.`;
}
