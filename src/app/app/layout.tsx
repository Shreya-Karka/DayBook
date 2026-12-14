import { redirect } from "next/navigation";
import { auth } from "@/server/auth/auth";

/**
 * Every planner page sits under /app. This layout is the real gate: it checks
 * the session in the database, so a signed-out or expired session never sees
 * planner data. (The middleware only does a quick cookie check.)
 */
export default async function PlannerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");
  return <>{children}</>;
}
