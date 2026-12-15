import { randomBytes } from "node:crypto";
import { prisma } from "@/server/db/prisma";
import { insertNewTicket } from "@/features/tickets/ticket.service";
import { ensureDefaultWorkspace } from "@/features/workspaces/workspace.service";
import { isDemoSignInEnabled } from "./sign-in-options";

/**
 * The demo sign-in for the test env (DB-46). Everyone who presses
 * "Try the demo" shares one demo person, with their own workspace and a few
 * sample tickets. It never runs unless isDemoSignInEnabled() says so.
 */

/** `.invalid` is a reserved domain, so this address can never get real mail. */
export const DEMO_EMAIL = "demo@daybook.invalid";
/** Any fixed number: Postgres uses it to let one demo setup run at a time. */
const DEMO_SETUP_LOCK = 4_601_046;
/** A demo session lasts one day. */
export const DEMO_SESSION_MS = 24 * 60 * 60 * 1000;

const SAMPLE_TICKETS = [
  { title: "Try moving this ticket to Doing", priority: "HIGH" as const, durationMinutes: 15 },
  { title: "Open a ticket and add a note", priority: "MEDIUM" as const, durationMinutes: 15 },
  { title: "Add a follow-up to a ticket", priority: "LOW" as const, durationMinutes: 30 },
];

export interface DemoSession {
  sessionToken: string;
  expires: Date;
  workspaceId: string;
}

/**
 * Signs in as the demo person: makes them (and their sample work) the first
 * time, then writes a fresh database session. Returns null, and touches
 * nothing, when the demo is switched off.
 */
export async function startDemoSession(
  env: Record<string, string | undefined> = process.env,
  db: typeof prisma = prisma,
  now: Date = new Date(),
): Promise<DemoSession | null> {
  if (!isDemoSignInEnabled(env)) return null;

  const user = await findOrCreateDemoUser(db);
  const workspace = await ensureDefaultWorkspace(user.id);

  // Two visitors can press "Try the demo" at the same moment. Without the
  // lock both see no tickets and both add the samples, so the demo shows
  // every sample twice. The lock lets one finish before the other looks.
  // Everything here runs on the transaction's own connection.
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DEMO_SETUP_LOCK}::bigint)`;
    if ((await tx.ticket.count({ where: { workspaceId: workspace.id } })) > 0) return;
    for (const t of SAMPLE_TICKETS) await insertNewTicket(tx, user.id, workspace.id, t);
  });

  const session = await db.session.create({
    data: {
      sessionToken: randomBytes(32).toString("hex"),
      userId: user.id,
      expires: new Date(now.getTime() + DEMO_SESSION_MS),
    },
  });
  return {
    sessionToken: session.sessionToken,
    expires: session.expires,
    workspaceId: workspace.id,
  };
}

/** Two first visits at once can both try to add the demo person; one wins. */
async function findOrCreateDemoUser(db: typeof prisma) {
  const create = { email: DEMO_EMAIL, name: "Demo", timeZone: "America/Chicago" };
  try {
    return await db.user.upsert({ where: { email: DEMO_EMAIL }, update: {}, create });
  } catch (error) {
    const existing = await db.user.findUnique({ where: { email: DEMO_EMAIL } });
    if (existing) return existing;
    throw error;
  }
}
