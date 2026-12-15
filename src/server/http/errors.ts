/**
 * Errors the service layer throws on purpose. The route wrapper in
 * ./route.ts turns each one into an HTTP response, so services never need
 * to know about HTTP status codes being sent.
 *
 * Each error names a message under "errors" in messages/<lang>.json (DB-161).
 * The route wrapper looks it up in the person's language, so services never
 * hold the words themselves.
 */
import type en from "../../../messages/en.json";

export type ErrorValues = Record<string, string | number>;

/** Every message path under "errors", like "notFound.ticket". */
type Paths<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Paths<T[K], `${P}${K}.`>;
}[keyof T & string];

/** A message under "errors". The build fails if code names one that isn't there. */
export type ErrorKey = Paths<(typeof en)["errors"]>;

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    /** Message key under "errors", like "notFound.ticket". */
    public readonly messageKey: ErrorKey,
    public readonly values: ErrorValues = {},
    public readonly details?: unknown,
  ) {
    super(messageKey);
    this.name = new.target.name;
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super(401, "unauthorized", "signIn");
  }
}

/** What was not found. Each has its own sentence under "errors.notFound". */
export type Thing = "workspace" | "ticket" | "note" | "user" | "checklistItem";

/**
 * Also used when the record exists but belongs to someone else: answering
 * 404 instead of 403 does not reveal that another user's ticket exists.
 */
export class NotFoundError extends AppError {
  constructor(what: Thing) {
    super(404, "not_found", `notFound.${what}`);
  }
}

export class ValidationError extends AppError {
  constructor(messageKey: ErrorKey, values?: ErrorValues, details?: unknown) {
    super(400, "invalid_request", messageKey, values, details);
  }
}

export class ConflictError extends AppError {
  constructor(messageKey: ErrorKey, values?: ErrorValues) {
    super(409, "conflict", messageKey, values);
  }
}
