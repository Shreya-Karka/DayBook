import "server-only";
import { PrismaClient } from "@prisma/client";

// One PrismaClient per server process. In development, Next.js reloads
// modules on every edit; keeping the client on globalThis stops each reload
// from opening a new pool of database connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** A client or an open transaction. Repositories accept either. */
export type Db = Pick<
  PrismaClient,
  | "ticket"
  | "note"
  | "ticketEvent"
  | "workspace"
  | "workspaceMember"
  | "user"
  | "account"
  | "checklistItem"
  | "$queryRaw"
>;
