import "server-only";
import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { ZodError, type z, type ZodTypeAny } from "zod";
import { AppError, ValidationError, type ErrorValues } from "./errors";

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
      return await toErrorResponse(err);
    }
  };
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Turns a thrown error into JSON, with the message in the person's language.
 * The code stays the same in every language, so the app can act on it.
 */
async function toErrorResponse(err: unknown) {
  const t = await getTranslations("errors");
  if (err instanceof AppError) {
    // The key is type-checked against messages/en.json where the error is
    // thrown; the key check test keeps every language in step with English.
    const message = (t as (key: string, values?: ErrorValues) => string)(
      err.messageKey,
      err.values,
    );
    return NextResponse.json<ErrorBody>(
      { error: { code: err.code, message, details: err.details } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json<ErrorBody>(
      {
        error: {
          code: "invalid_request",
          message: t("invalidFields"),
          details: err.flatten().fieldErrors,
        },
      },
      { status: 400 },
    );
  }
  // Unknown failure: log the detail on the server, never send it to the client.
  console.error("Unhandled API error", err);
  return NextResponse.json<ErrorBody>(
    { error: { code: "internal_error", message: t("internal") } },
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
    throw new ValidationError("badJson");
  }
  return schema.parse(raw);
}

/** Validates the URL's query string against a schema. */
export function parseQuery<S extends ZodTypeAny>(req: Request, schema: S): z.output<S> {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  return schema.parse(params);
}
