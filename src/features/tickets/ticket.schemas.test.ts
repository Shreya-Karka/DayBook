import { describe, expect, it } from "vitest";
import { createTicketSchema, updateTicketSchema } from "./ticket.schemas";
import { deriveWorkspaceKey } from "@/features/workspaces/workspace.schemas";

describe("ticket schemas", () => {
  it("trims titles and rejects empty ones", () => {
    expect(createTicketSchema.parse({ title: "  Ship it  " }).title).toBe("Ship it");
    expect(createTicketSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("rejects unknown fields on update, so clients can't set rescheduleCount", () => {
    expect(updateTicketSchema.safeParse({ rescheduleCount: 0 }).success).toBe(false);
    expect(updateTicketSchema.safeParse({}).success).toBe(false);
    expect(updateTicketSchema.safeParse({ status: "DONE" }).success).toBe(true);
  });

  it("requires a time zone offset on dates so the server never guesses", () => {
    expect(updateTicketSchema.safeParse({ scheduledStart: "2026-12-15T09:00:00" }).success).toBe(
      false,
    );
    expect(updateTicketSchema.safeParse({ scheduledStart: "2026-12-15T09:00:00Z" }).success).toBe(
      true,
    );
  });
});

describe("due dates", () => {
  it("accepts a real day and null, and rejects impossible or timed values", () => {
    expect(createTicketSchema.safeParse({ title: "a", dueDate: "2026-12-31" }).success).toBe(true);
    expect(updateTicketSchema.safeParse({ dueDate: null }).success).toBe(true);
    expect(updateTicketSchema.safeParse({ dueDate: "2026-02-30" }).success).toBe(false);
    expect(updateTicketSchema.safeParse({ dueDate: "2026-12-31T00:00:00Z" }).success).toBe(false);
    expect(updateTicketSchema.safeParse({ dueDate: "31/12/2026" }).success).toBe(false);
  });
});

describe("deriveWorkspaceKey", () => {
  it("makes a short prefix from the name", () => {
    expect(deriveWorkspaceKey("Client work")).toBe("CW");
    expect(deriveWorkspaceKey("Marketing")).toBe("MAR");
    expect(deriveWorkspaceKey("42")).toBe("WRK");
  });
});
