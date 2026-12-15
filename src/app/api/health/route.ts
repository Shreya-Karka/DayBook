import { prisma } from "@/server/db/prisma";
import { healthReport, healthStatus, withinTime } from "@/server/health/health";

/** Never cached: each visit checks again. */
export const dynamic = "force-dynamic";

/**
 * GET /api/health (DB-41): is the app up, and can it reach the database?
 * For uptime monitors, the deploy check and the end-to-end tests. Public and
 * safe: it reports up or down, the version and the environment, nothing else.
 */
export async function GET() {
  const databaseUp = await withinTime(() => prisma.$queryRaw`SELECT 1`, 3_000);
  const report = healthReport(databaseUp);
  return Response.json(report, {
    status: healthStatus(report),
    headers: { "Cache-Control": "no-store" },
  });
}
