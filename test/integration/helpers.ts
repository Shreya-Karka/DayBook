import { randomUUID } from "node:crypto";
import { vi } from "vitest";
import { prisma } from "@/server/db/prisma";
import { UnauthorizedError } from "@/server/http/errors";

/** Who the fake session says is signed in. null = signed out. */
export const session: { userId: string | null } = { userId: null };

// Every API route asks requireUserId() who is signed in. Tests answer for it.
vi.mock("@/server/auth/session", () => ({
  requireUserId: async () => {
    if (!session.userId) throw new UnauthorizedError();
    return session.userId;
  },
}));

const created: string[] = [];

/** A fresh person for one test. Removed again by cleanUp(). */
export async function makeUser(name: string) {
  const user = await prisma.user.create({
    data: { name, email: `${name.toLowerCase()}-${randomUUID()}@example.test` },
  });
  created.push(user.id);
  return user;
}

/** Deletes the people made by makeUser and their workspaces. */
export async function cleanUp() {
  if (created.length === 0) return;
  const ids = created.splice(0);
  await prisma.workspace.deleteMany({ where: { members: { some: { userId: { in: ids } } } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

export function jsonRequest(method: string, body?: unknown, query = "") {
  return new Request(`http://test.local/api${query}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const params = <P extends Record<string, string>>(p: P) => ({
  params: Promise.resolve(p),
});
