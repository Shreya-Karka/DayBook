import "server-only";
import { auth } from "./auth";
import { UnauthorizedError } from "@/server/http/errors";

/** Returns the signed-in user's id, or throws a 401. Call first in every API route. */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) throw new UnauthorizedError();
  return id;
}
