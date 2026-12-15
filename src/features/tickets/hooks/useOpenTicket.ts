"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import {
  findTicketByKey,
  missingTicketMessage,
  parseTicketParam,
  withTicketParam,
} from "../ticket-link";
import { OPEN_TICKET_EVENT, type OpenTicketDetail } from "@/features/shortcuts/shortcut-events";
import type { WorkspaceTickets } from "./useWorkspaceTickets";

/** Writes the address without a new history entry, so Back leaves the screen as before. */
function writeAddress(key: string | null) {
  const next = withTicketParam(window.location.href, key);
  if (next !== window.location.href) window.history.replaceState(null, "", next);
}

/**
 * Which ticket the side panel shows, kept in the address as `?ticket=KEY`.
 * Opening a ticket puts its key in the address, so copying the address (or
 * the panel's "Copy link") shares it; closing takes it out. A link opened
 * later shows the screen with that ticket's panel open, once the list loads.
 */
export function useOpenTicket(data: Pick<WorkspaceTickets, "tickets" | "isLoading" | "error">) {
  const { tickets, isLoading, error } = data;
  const toast = useToast();
  const t = useTranslations();
  const [openId, setOpenIdState] = useState<string | null>(null);
  // The key from the address on arrival, until the list has loaded to look it up.
  const pendingKey = useRef<string | null | undefined>(undefined);
  // Whether the open ticket has shown up in the list yet (see below).
  const seenInList = useRef(false);
  const ticketsRef = useRef(tickets);
  ticketsRef.current = tickets;

  useEffect(() => {
    pendingKey.current = parseTicketParam(window.location.search);
  }, []);

  useEffect(() => {
    const key = pendingKey.current;
    // Wait for the list. If it failed to load, the screen already says so.
    if (!key || isLoading || error) return;
    pendingKey.current = null;
    const found = findTicketByKey(tickets, key);
    if (found) {
      seenInList.current = false;
      setOpenIdState(found.id);
      if (found.key !== key) writeAddress(found.key);
    } else {
      writeAddress(null);
      toast({ message: missingTicketMessage(key, t), tone: "error" });
    }
  }, [tickets, isLoading, error, toast, t]);

  // When the open ticket leaves the list (deleted, or Undo of a create), close
  // it and clear the address. Only once it has been seen in the list, so a
  // ticket opened the moment it was created isn't closed before it arrives.
  useEffect(() => {
    if (!openId) return;
    const open = tickets.find((t) => t.id === openId);
    if (open) {
      // First sighting: a ticket opened as it was created gets its key now.
      if (!seenInList.current) writeAddress(open.key);
      seenInList.current = true;
    } else if (seenInList.current && !isLoading) {
      setOpenIdState(null);
      writeAddress(null);
    }
  }, [openId, tickets, isLoading]);

  const setOpenId = useCallback((ticketId: string | null) => {
    pendingKey.current = null; // a click wins over a link still loading
    seenInList.current = false;
    setOpenIdState(ticketId);
    // Read the list from the ref: an "Open" in a toast may run after newer renders.
    const key = ticketId ? (ticketsRef.current.find((t) => t.id === ticketId)?.key ?? null) : null;
    writeAddress(key);
  }, []);

  // "Find a ticket" (DB-38) asks the screen that is showing to open a ticket.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const key = (e as CustomEvent<OpenTicketDetail>).detail?.key;
      if (!key) return;
      const found = findTicketByKey(ticketsRef.current, key);
      if (found) setOpenId(found.id);
      else toast({ message: missingTicketMessage(key, t), tone: "error" });
    };
    window.addEventListener(OPEN_TICKET_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_TICKET_EVENT, onOpen);
  }, [setOpenId, toast, t]);

  return [openId, setOpenId] as const;
}
