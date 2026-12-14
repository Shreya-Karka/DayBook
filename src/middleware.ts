import { NextResponse, type NextRequest } from "next/server";

/**
 * Sends signed-out visitors of planner pages to the sign-in page, and remembers
 * where they were going so they land there afterwards.
 *
 * This runs before the page, on Vercel's edge, where the database is not
 * reachable. So it only checks that a session cookie exists. The page itself
 * then checks the session against the database (see src/app/app/layout.tsx).
 * A stale or fake cookie therefore gets past this step but not past the page.
 */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function middleware(req: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) => req.cookies.has(name));
  if (hasSession) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/signin";
  url.search = "";
  url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/app", "/app/:path*"] };
