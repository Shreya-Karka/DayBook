import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type z, type ZodTypeAny } from "zod";
import { AppError, ValidationError } from "./errors";

type ErrorBody = { error: { code: string; message: string; details?: unknown } };

/** Context Next.js passes to a dynamic route handler, e.g. { ticketId }. */
export type RouteContext<P extends Record<string, string> = Record<string, string>> = {
  params: Promise<P>;
};

/**
 * Wraps a route handler so every failure becomes a consistent JSON error.
 * Similar to a @ControllerAdvice in Spring: controllers just throw.
 */
export function route<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      return toErrorResponse(err);
    }
  };
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

function toErrorResponse(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json<ErrorBody>(
      { error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json<ErrorBody>(
      {
        error: {
          code: "invalid_request",
          message: "Some fields are not valid.",
          details: err.flatten().fieldErrors,
        },
      },
      { status: 400 },
    );
  }
  // Unknown failure: log the detail on the server, never send it to the client.
  console.error("Unhandled API error", err);
  return NextResponse.json<ErrorBody>(
    { error: { code: "internal_error", message: "Something went wrong. Please try again." } },
    { status: 500 },
  );
}

/** Reads and validates a JSON body. Bad JSON becomes a 400, not a 500. */
export async function parseBody<S extends ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<z.output<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ValidationError("The request body must be valid JSON.");
  }
  return schema.parse(raw);
}

/** Validates the URL's query string against a schema. */
export function parseQuery<S extends ZodTypeAny>(req: Request, schema: S): z.output<S> {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  return schema.parse(params);
}
