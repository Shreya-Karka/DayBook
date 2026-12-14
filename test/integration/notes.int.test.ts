import { afterAll, afterEach, describe, expect, it } from "vitest";
import { cleanUp, jsonRequest, makeUser, params, session } from "./helpers";
import { prisma } from "@/server/db/prisma";
import * as ticketsRoute from "@/app/api/workspaces/[workspaceId]/tickets/route";
import * as ticketRoute from "@/app/api/tickets/[ticketId]/route";
import * as notesRoute from "@/app/api/tickets/[ticketId]/notes/route";
import * as noteRoute from "@/app/api/notes/[noteId]/route";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import type { NoteDto, TicketDetailDto, TicketDto } from "@/features/tickets/ticket.types";

afterEach(async () => {
  session.userId = null;
  await cleanUp();
});
afterAll(async () => {
  await prisma.$disconnect();
});

async function setUp() {
  const user = await makeUser("Asha");
  const workspace = await ensureDefaultWorkspace(user.id);
  session.userId = user.id;
  const res = await ticketsRoute.POST(
    jsonRequest("POST", { title: "Plan launch" }),
    params({ workspaceId: workspace.id }),
  );
  const ticket = (await res.json()) as TicketDto;
  return { user, workspace, ticket };
}

const addNote = async (ticketId: string, body: string) =>
  notesRoute.POST(jsonRequest("POST", { body }), params({ ticketId }));
const detail = async (ticketId: string) =>
  (await (
    await ticketRoute.GET(jsonRequest("GET"), params({ ticketId }))
  ).json()) as TicketDetailDto;

describe("notes (DB-25)", () => {
  it("adds, edits and deletes a note, keeping line breaks and marking edits", async () => {
    const { ticket } = await setUp();
    const created = (await (
      await addNote(ticket.id, "  First line\nhttps://example.com  ")
    ).json()) as NoteDto;
    expect(created).toMatchObject({
      body: "First line\nhttps://example.com",
      mine: true,
      editedAt: null,
    });

    const edited = await noteRoute.PATCH(
      jsonRequest("PATCH", { body: "Changed" }),
      params({ noteId: created.id }),
    );
    expect(edited.status).toBe(200);
    const editedNote = (await edited.json()) as NoteDto;
    expect(editedNote.body).toBe("Changed");
    expect(editedNote.editedAt).not.toBeNull();

    const shown = await detail(ticket.id);
    expect(shown.notes).toHaveLength(1);
    expect(shown.noteCount).toBe(1);

    const del = await noteRoute.DELETE(jsonRequest("DELETE"), params({ noteId: created.id }));
    expect(del.status).toBe(204);
    expect((await detail(ticket.id)).notes).toEqual([]);
  });

  it("shows notes newest first", async () => {
    const { ticket } = await setUp();
    await addNote(ticket.id, "older");
    await new Promise((r) => setTimeout(r, 5));
    await addNote(ticket.id, "newer");
    expect((await detail(ticket.id)).notes.map((n) => n.body)).toEqual(["newer", "older"]);
  });

  it("rejects an empty note or extra fields with 400", async () => {
    const { ticket } = await setUp();
    expect((await addNote(ticket.id, "   ")).status).toBe(400);
    const note = (await (await addNote(ticket.id, "ok")).json()) as NoteDto;
    const blank = await noteRoute.PATCH(
      jsonRequest("PATCH", { body: " " }),
      params({ noteId: note.id }),
    );
    expect(blank.status).toBe(400);
    const extra = await noteRoute.PATCH(
      jsonRequest("PATCH", { body: "x", authorId: "someone" }),
      params({ noteId: note.id }),
    );
    expect(extra.status).toBe(400);
  });

  it("lets nobody else read, change or delete a note", async () => {
    const { ticket, workspace } = await setUp();
    const note = (await (await addNote(ticket.id, "private")).json()) as NoteDto;

    // A colleague in the same workspace can read it but not change it.
    const colleague = await makeUser("Ben");
    await prisma.workspaceMember.create({
      data: { workspaceId: workspace.id, userId: colleague.id, role: "MEMBER" },
    });
    session.userId = colleague.id;
    const seen = await detail(ticket.id);
    expect(seen.notes[0]).toMatchObject({ body: "private", mine: false });
    expect(
      (await noteRoute.PATCH(jsonRequest("PATCH", { body: "edit" }), params({ noteId: note.id })))
        .status,
    ).toBe(404);
    expect(
      (await noteRoute.DELETE(jsonRequest("DELETE"), params({ noteId: note.id }))).status,
    ).toBe(404);

    // A stranger gets "not found" everywhere.
    const stranger = await makeUser("Cara");
    session.userId = stranger.id;
    expect((await addNote(ticket.id, "hi")).status).toBe(404);
    expect(
      (await noteRoute.PATCH(jsonRequest("PATCH", { body: "edit" }), params({ noteId: note.id })))
        .status,
    ).toBe(404);
    expect(
      (await noteRoute.DELETE(jsonRequest("DELETE"), params({ noteId: note.id }))).status,
    ).toBe(404);

    const stored = await prisma.note.findUnique({ where: { id: note.id } });
    expect(stored).toMatchObject({ body: "private", editedAt: null });
  });

  it("hides the notes of a deleted ticket", async () => {
    const { ticket } = await setUp();
    const note = (await (await addNote(ticket.id, "gone soon")).json()) as NoteDto;
    await ticketRoute.DELETE(jsonRequest("DELETE"), params({ ticketId: ticket.id }));
    expect(
      (await noteRoute.PATCH(jsonRequest("PATCH", { body: "x" }), params({ noteId: note.id })))
        .status,
    ).toBe(404);
  });
});
