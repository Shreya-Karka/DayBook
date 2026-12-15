import pkg from "../../../package.json";

/**
 * What /api/health reports (DB-41). Pure, so the rules are unit tested; the
 * route does the database check. It says only whether things are up, never
 * a connection string, host name or error text.
 */
export interface HealthDto {
  ok: boolean;
  app: "up";
  database: "up" | "down";
  version: string;
  /** production, preview or development; "local" off Vercel. */
  environment: string;
  /** The first 7 characters of the deployed commit, when Vercel tells us. */
  commit: string | null;
}

type Env = Record<string, string | undefined>;

export function healthReport(databaseUp: boolean, env: Env = process.env): HealthDto {
  return {
    ok: databaseUp,
    app: "up",
    database: databaseUp ? "up" : "down",
    version: pkg.version,
    environment: env.VERCEL_ENV ?? "local",
    commit: env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  };
}

/** 503 tells uptime monitors and Vercel that this deployment can't serve people. */
export const healthStatus = (report: HealthDto) => (report.ok ? 200 : 503);

/** Resolves false if the check takes longer than `ms`, so a hung database can't hang the page. */
export async function withinTime(check: () => Promise<unknown>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([check().then(() => true), timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
